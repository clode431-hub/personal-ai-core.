import Foundation
import SwiftUI
import Security

@MainActor
final class AppSession: ObservableObject {
    @Published var serverURL: String {
        didSet { UserDefaults.standard.set(serverURL, forKey: "serverURL") }
    }
    @Published private(set) var token: String?
    @Published private(set) var userEmail: String?
    @Published var isBusy = false
    @Published var errorMessage: String?
    private var activeConversationID: Int?

    private let keychainService = "com.personalai.core"
    private let tokenAccount = "access-token"
    private let emailAccount = "user-email"

    init() {
        self.serverURL = UserDefaults.standard.string(forKey: "serverURL") ?? ""
        self.token = Self.readKeychain(service: "com.personalai.core", account: "access-token")
        self.userEmail = Self.readKeychain(service: "com.personalai.core", account: "user-email")
        if let email = self.userEmail {
            self.activeConversationID = UserDefaults.standard.object(forKey: Self.conversationKey(email)) as? Int
        }
    }

    var isAuthenticated: Bool { token != nil }

    func register(email: String, password: String) async throws {
        let body = AuthRequest(email: email, password: password)
        let _: RegisterResponse = try await request("/auth/register", method: "POST", body: body, authenticated: false)
        try await login(email: email, password: password)
    }

    func login(email: String, password: String) async throws {
        let response: LoginResponse = try await request("/auth/login", method: "POST",
                                                        body: AuthRequest(email: email, password: password),
                                                        authenticated: false)
        token = response.accessToken
        userEmail = response.user.email
        Self.writeKeychain(response.accessToken, service: keychainService, account: tokenAccount)
        Self.writeKeychain(response.user.email, service: keychainService, account: emailAccount)
        activeConversationID = UserDefaults.standard.object(forKey: Self.conversationKey(response.user.email)) as? Int
    }

    func logout() {
        token = nil
        if let email = userEmail { UserDefaults.standard.removeObject(forKey: Self.conversationKey(email)) }
        activeConversationID = nil
        userEmail = nil
        Self.deleteKeychain(service: keychainService, account: tokenAccount)
        Self.deleteKeychain(service: keychainService, account: emailAccount)
    }

    func send(message: String) async throws -> String {
        guard let email = userEmail else { throw APIError.notAuthenticated }
        if activeConversationID == nil {
            let created: ConversationResponse = try await request(
                "/conversations", method: "POST",
                body: ConversationCreate(title: String(message.prefix(48))),
                authenticated: true
            )
            activeConversationID = created.id
            UserDefaults.standard.set(created.id, forKey: Self.conversationKey(email))
        }
        guard let conversationID = activeConversationID else { throw APIError.invalidResponse }
        let result: MessageResponse = try await request(
            "/conversations/\(conversationID)/messages", method: "POST",
            body: MessageCreate(content: message), authenticated: true
        )
        return result.assistantMessage.content
    }

    private static func conversationKey(_ email: String) -> String {
        "activeConversation.\(email.lowercased())"
    }

    private func request<T: Decodable, Body: Encodable>(_ path: String, method: String,
                                                        body: Body?, authenticated: Bool) async throws -> T {
        let base = try validatedBaseURL()
        var request = URLRequest(url: base.appending(path: path))
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONEncoder().encode(body)
        }
        if authenticated {
            guard let token else { throw APIError.notAuthenticated }
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw APIError.invalidResponse }
        guard (200...299).contains(http.statusCode) else {
            let detail = (try? JSONDecoder().decode(APIErrorBody.self, from: data).detail)
            throw APIError.server(status: http.statusCode, detail: detail)
        }
        do { return try JSONDecoder().decode(T.self, from: data) }
        catch { throw APIError.invalidResponse }
    }

    private func validatedBaseURL() throws -> URL {
        let trimmed = serverURL.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: trimmed), let scheme = url.scheme?.lowercased(),
              (scheme == "https" || scheme == "http"), url.host != nil,
              !url.host!.contains("YOUR-SERVER-HOST") else { throw APIError.invalidServer }
        if scheme != "https" && !["localhost", "127.0.0.1"].contains(url.host!) {
            throw APIError.httpsRequired
        }
        return url
    }

    private static func writeKeychain(_ value: String, service: String, account: String) {
        guard let data = value.data(using: .utf8) else { return }
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                    kSecAttrService as String: service,
                                    kSecAttrAccount as String: account]
        SecItemDelete(query as CFDictionary)
        var item = query
        item[kSecValueData as String] = data
        item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
    }

    private static func readKeychain(service: String, account: String) -> String? {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                    kSecAttrService as String: service,
                                    kSecAttrAccount as String: account,
                                    kSecReturnData as String: true,
                                    kSecMatchLimit as String: kSecMatchLimitOne]
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private static func deleteKeychain(service: String, account: String) {
        SecItemDelete([kSecClass as String: kSecClassGenericPassword,
                       kSecAttrService as String: service,
                       kSecAttrAccount as String: account] as CFDictionary)
    }
}

private struct AuthRequest: Encodable { let email: String; let password: String }
private struct RegisterResponse: Decodable { let id: Int; let email: String; let role: String }
private struct LoginResponse: Decodable {
    let accessToken: String
    let user: LoginUser
    enum CodingKeys: String, CodingKey { case accessToken = "access_token"; case user }
}
private struct LoginUser: Decodable { let id: Int; let email: String; let role: String }
private struct ConversationCreate: Encodable { let title: String }
private struct MessageCreate: Encodable { let content: String }
private struct ConversationResponse: Decodable { let id: Int; let title: String? }
private struct MessageResponse: Decodable {
    let assistantMessage: AssistantMessage
    enum CodingKeys: String, CodingKey { case assistantMessage = "assistant_message" }
}
private struct AssistantMessage: Decodable { let content: String }
private struct APIErrorBody: Decodable { let detail: String? }

enum APIError: LocalizedError {
    case invalidServer, httpsRequired, notAuthenticated, invalidResponse
    case server(status: Int, detail: String?)
    var errorDescription: String? {
        switch self {
        case .invalidServer: return "Укажи адрес backend-сервера в настройках."
        case .httpsRequired: return "Для удалённого сервера требуется HTTPS."
        case .notAuthenticated: return "Войди в аккаунт."
        case .invalidResponse: return "Сервер вернул некорректный ответ."
        case let .server(status, detail):
            return detail ?? "Ошибка сервера (HTTP \(status))."
        }
    }
}
