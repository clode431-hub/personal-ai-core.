import Foundation
import SwiftUI

@MainActor
final class AppSession: ObservableObject {
    @Published var serverURL: String {
        didSet { UserDefaults.standard.set(serverURL, forKey: "serverURL") }
    }
    @Published var token: String?
    @Published var isBusy = false
    @Published var errorMessage: String?

    init() {
        self.serverURL = UserDefaults.standard.string(forKey: "serverURL") ?? "https://YOUR-SERVER-HOST"
        self.token = nil
    }

    func send(message: String) async throws -> String {
        guard let base = URL(string: serverURL),
              base.scheme == "https",
              !base.host!.contains("YOUR-SERVER-HOST") else {
            throw APIError.invalidServer
        }
        guard let token else { throw APIError.notAuthenticated }

        var request = URLRequest(url: base.appending(path: "/conversations"))
        request.httpMethod = "POST"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        let (conversationData, _) = try await URLSession.shared.data(for: request)
        let conversation = try JSONDecoder().decode(ConversationResponse.self, from: conversationData)

        var messageRequest = URLRequest(url: base.appending(path: "/conversations/\(conversation.id)/messages"))
        messageRequest.httpMethod = "POST"
        messageRequest.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        messageRequest.setValue("application/json", forHTTPHeaderField: "Content-Type")
        messageRequest.httpBody = try JSONSerialization.data(withJSONObject: ["content": message])
        let (data, response) = try await URLSession.shared.data(for: messageRequest)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else {
            throw APIError.serverRejected
        }
        let decoded = try JSONDecoder().decode(MessageResponse.self, from: data)
        return decoded.assistantMessage.content
    }
}

struct ConversationResponse: Decodable { let id: Int }
struct MessageResponse: Decodable {
    let assistantMessage: AssistantMessage
    enum CodingKeys: String, CodingKey { case assistantMessage = "assistant_message" }
}
struct AssistantMessage: Decodable { let content: String }

enum APIError: LocalizedError {
    case invalidServer, notAuthenticated, serverRejected
    var errorDescription: String? {
        switch self {
        case .invalidServer: return "Укажи действующий HTTPS-адрес сервера в настройках."
        case .notAuthenticated: return "Сначала необходимо войти в аккаунт."
        case .serverRejected: return "Сервер не принял запрос. Проверь подключение и авторизацию."
        }
    }
}
