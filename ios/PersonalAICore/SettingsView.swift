import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    @State private var draftURL = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("Backend API") {
                    TextField("https://your-domain.example", text: $draftURL)
                        .textInputAutocapitalization(.never)
                        .keyboardType(.URL)
                        .autocorrectionDisabled()
                    Text("Вставь публичный HTTPS-адрес сервера без / в конце. Пока backend не размещён в интернете, приложение не сможет подключиться.")
                        .font(.footnote).foregroundStyle(.secondary)
                    Button("Сохранить адрес") {
                        session.serverURL = draftURL.trimmingCharacters(in: .whitespacesAndNewlines)
                        dismiss()
                    }
                    .disabled(draftURL.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
                Section("Статус") {
                    LabeledContent("Аккаунт", value: session.userEmail ?? "Не выполнен вход")
                    LabeledContent("Адрес", value: session.serverURL.isEmpty ? "Не задан" : session.serverURL)
                }
            }
            .navigationTitle("Настройки")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Готово") { dismiss() }
                }
            }
            .onAppear { draftURL = session.serverURL }
        }
    }
}
