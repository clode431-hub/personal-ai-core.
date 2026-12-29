import Darwin
import UIKit
import WebKit
import UniformTypeIdentifiers

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = WebController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

final class WebController: UIViewController, WKNavigationDelegate, WKUIDelegate, UIDocumentPickerDelegate {
    private var webView: WKWebView?
    private var site: LocalSite?
    private var filePickerCompletion: (([URL]?) -> Void)?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.047, green: 0.024, blue: 0.086, alpha: 1)

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        let page = WKWebView(frame: view.bounds, configuration: config)
        page.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        page.navigationDelegate = self
        page.uiDelegate = self
        page.isOpaque = false
        page.backgroundColor = view.backgroundColor
        page.scrollView.contentInsetAdjustmentBehavior = .never
        view.addSubview(page)
        webView = page

        let root = Bundle.main.bundleURL.appendingPathComponent("web", isDirectory: true)
        guard FileManager.default.fileExists(atPath: root.appendingPathComponent("index.html").path) else {
            show("В приложении нет страницы index.html.")
            return
        }
        do {
            let site = LocalSite(root: root)
            self.site = site
            let port = try site.start()
            if let url = URL(string: "http://127.0.0.1:\(port)/") {
                page.load(URLRequest(url: url))
            }
        } catch {
            show("Локальный сервер не открылся: \(error)")
        }
    }


    @available(iOS 18.4, *)
    func webView(
        _ webView: WKWebView,
        runOpenPanelWith parameters: WKOpenPanelParameters,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping ([URL]?) -> Void
    ) {
        filePickerCompletion = completionHandler
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.item], asCopy: true)
        picker.delegate = self
        picker.allowsMultipleSelection = parameters.allowsMultipleSelection
        present(picker, animated: true)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        filePickerCompletion?(urls)
        filePickerCompletion = nil
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        filePickerCompletion?(nil)
        filePickerCompletion = nil
    }

    private func show(_ text: String) {
        let label = UILabel(frame: view.bounds.insetBy(dx: 24, dy: 24))
        label.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        label.textColor = .white
        label.numberOfLines = 0
        label.textAlignment = .center
        label.text = text
        view.addSubview(label)
    }
}

final class LocalSite {
    let root: URL
    private var fd: Int32 = -1

    init(root: URL) {
        self.root = root
    }

    func start() throws -> UInt16 {
        let fd = socket(AF_INET, SOCK_STREAM, 0)
        if fd < 0 { throw SiteError.start }
        self.fd = fd
        var yes: Int32 = 1
        setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &yes, socklen_t(MemoryLayout<Int32>.size))
        var addr = sockaddr_in()
        addr.sin_family = sa_family_t(AF_INET)
        addr.sin_port = 0
        addr.sin_addr.s_addr = inet_addr("127.0.0.1")
        let bound = withUnsafePointer(to: &addr) {
            $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                bind(fd, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
            }
        }
        if bound != 0 || listen(fd, 16) != 0 {
            throw SiteError.start
        }
        var got = sockaddr_in()
        var len = socklen_t(MemoryLayout<sockaddr_in>.size)
        let named = withUnsafeMutablePointer(to: &got) {
            $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                getsockname(fd, $0, &len)
            }
        }
        if named != 0 { throw SiteError.start }
        let port = UInt16(bigEndian: got.sin_port)
        // Capture immutable values only; never transfer LocalSite / self across threads.
        let serverFD = fd
        let documentRoot = root
        Thread.detachNewThread {
            Self.serve(fd: serverFD, root: documentRoot)
        }
        return port
    }

    private static func serve(fd: Int32, root: URL) {
        while true {
            let client = accept(fd, nil, nil)
            if client < 0 { continue }
            var buffer = [UInt8](repeating: 0, count: 2048)
            let n = read(client, &buffer, buffer.count)
            if n > 0 {
                let raw = String(bytes: buffer.prefix(n), encoding: .utf8) ?? ""
                let line = raw.split(separator: "\r\n", maxSplits: 1, omittingEmptySubsequences: false).first ?? ""
                let parts = line.split(separator: " ")
                let path = parts.count >= 2 ? String(parts[1]) : "/"
                Self.reply(client, path: path, root: root)
            }
            close(client)
        }
    }

    private static func reply(_ client: Int32, path: String, root: URL) {
        let relative = (path.split(separator: "?", maxSplits: 1).first.map(String.init) ?? "/")
        var clean = relative.removingPercentEncoding ?? relative
        if clean.contains("..") { clean = "/" }
        if clean == "/" { clean = "/index.html" }
        var file = root.appendingPathComponent(String(clean.dropFirst()))
        var isDir: ObjCBool = false
        if !FileManager.default.fileExists(atPath: file.path, isDirectory: &isDir) || isDir.boolValue {
            if clean.split(separator: ".").count < 2 {
                file = root.appendingPathComponent("index.html")
            } else {
                writeString(client, status: 404, body: "not found", type: "text/plain")
                return
            }
        }
        guard let data = try? Data(contentsOf: file) else {
            writeString(client, status: 404, body: "not found", type: "text/plain")
            return
        }
        let header = "HTTP/1.1 200 OK\r\nContent-Type: \(mime(file.pathExtension))\r\nContent-Length: \(data.count)\r\nConnection: close\r\nCache-Control: no-cache\r\n\r\n"
        _ = header.withCString { write(client, $0, strlen($0)) }
        data.withUnsafeBytes { raw in
            if let base = raw.baseAddress {
                var sent = 0
                while sent < data.count {
                    let chunk = write(client, base.advanced(by: sent), data.count - sent)
                    if chunk <= 0 { break }
                    sent += chunk
                }
            }
        }
    }

    private static func writeString(_ client: Int32, status: Int, body: String, type: String) {
        let payload = Data(body.utf8)
        let header = "HTTP/1.1 \(status) OK\r\nContent-Type: \(type)\r\nContent-Length: \(payload.count)\r\nConnection: close\r\n\r\n"
        _ = header.withCString { write(client, $0, strlen($0)) }
        payload.withUnsafeBytes { raw in
            if let base = raw.baseAddress { _ = write(client, base, payload.count) }
        }
    }

    private static func mime(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "woff2": return "font/woff2"
        case "wasm": return "application/wasm"
        case "bin": return "application/octet-stream"
        default: return "application/octet-stream"
        }
    }
}

enum SiteError: Error { case start }
