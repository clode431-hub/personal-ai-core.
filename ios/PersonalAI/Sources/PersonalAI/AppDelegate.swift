import UIKit
import WebKit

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

final class WebController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private var webView: WKWebView?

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

        loadLocalWebApp()
    }

    private func loadLocalWebApp() {
        guard let webURL = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") else {
            showError("В приложении нет страницы index.html.")
            return
        }

        // Allow reading the entire web folder for assets
        let readAccess = webURL.deletingLastPathComponent()
        webView?.loadFileURL(webURL, allowingReadAccessTo: readAccess)
    }

    private func showError(_ text: String) {
        let label = UILabel(frame: view.bounds.insetBy(dx: 24, dy: 24))
        label.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        label.textColor = .white
        label.numberOfLines = 0
        label.textAlignment = .center
        label.text = text
        view.addSubview(label)
    }

    // Optional: handle file inputs if needed later
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        // For now, cancel; can be extended with UIDocumentPicker if required
        completionHandler(nil)
    }
}
