import SwiftUI

struct RootView: View {
    @EnvironmentObject private var session: AppSession
    @State private var draft = ""
    @State private var reply = "PERSONAL AI CORE готов. Войди в аккаунт и подключи сервер."
    @State private var showingSettings = false
    @State private var email = ""
    @State private var password = ""
    @State private var isRegistering = false

    var body: some View {
        NavigationStack {
            Group {
                if session.isAuthenticated {
                    chatView
                } else {
                    authView
                }
            }
            .background(Color(red: 0.035, green: 0.025, blue: 0.09).ignoresSafeArea())
            .navigationTitle("PERSONAL AI CORE")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { showingSettings = true } label: { Image(systemName: "gearshape") }
                }
                if session.isAuthenticated {
                    ToolbarItem(placement: .topBarLeading) {
                        Button("Выйти") { session.logout() }
                    }
                }
            }
            .sheet(isPresented: $showingSettings) {
                SettingsView().environmentObject(session)
            }
            .alert("Сообщение", isPresented: Binding(
                get: { session.errorMessage != nil },
                set: { if !$0 { session.errorMessage = nil } }
            )) {
                Button("OK") { session.errorMessage = nil }
            } message: { Text(session.errorMessage ?? "") }
        }
        .preferredColorScheme(.dark)
    }

    private var authView: some View {
        VStack(spacing: 18) {
            Image(systemName: "brain.head.profile").font(.system(size: 54)).foregroundStyle(.purple)
            Text(isRegistering ? "Создать аккаунт" : "Вход")
                .font(.title2.bold())
            TextField("Email", text: $email)
                .textContentType(.emailAddress)
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .textFieldStyle(.roundedBorder)
            SecureField("Пароль (не менее 10 символов)", text: $password)
                .textContentType(isRegistering ? .newPassword : .password)
                .textFieldStyle(.roundedBorder)
            Button {
                Task { await authenticate() }
            } label: {
                HStack {
                    if session.isBusy { ProgressView().tint(.white) }
                    Text(isRegistering ? "Зарегистрироваться" : "Войти")
                }
                .frame(maxWidth: .infinity).padding(.vertical, 12)
                .background(Color.purple, in: RoundedRectangle(cornerRadius: 12))
            }
            .disabled(session.isBusy || email.trimmingCharacters(in: .whitespaces).isEmpty || password.isEmpty)
            Button(isRegistering ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Регистрация") {
                isRegistering.toggle()
            }
            .font(.footnote)
            Text("Сначала укажи адрес backend в настройках.")
                .font(.footnote).foregroundStyle(.secondary)
        }
        .padding(24)
    }

    private var chatView: some View {
        VStack(spacing: 14) {
            Text("Аккаунт: \(session.userEmail ?? "подключён")")
                .font(.caption).foregroundStyle(.secondary)
            ScrollView {
                Text(reply)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding()
                    .background(Color.white.opacity(0.07), in: RoundedRectangle(cornerRadius: 18))
            }
            HStack(alignment: .bottom) {
                TextField("Напиши сообщение…", text: $draft, axis: .vertical)
                    .lineLimit(1...5)
                    .textFieldStyle(.roundedBorder)
                Button { Task { await send() } } label: {
                    Image(systemName: "arrow.up.circle.fill").font(.title)
                }
                .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || session.isBusy)
            }
        }
        .padding()
    }

    @MainActor
    private func authenticate() async {
        session.isBusy = true
        defer { session.isBusy = false }
        do {
            if isRegistering {
                try await session.register(email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                                           password: password)
            } else {
                try await session.login(email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                                        password: password)
            }
            password = ""
            reply = "Подключение выполнено. Напиши сообщение."
        } catch { session.errorMessage = error.localizedDescription }
    }

    @MainActor
    private func send() async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        session.isBusy = true
        defer { session.isBusy = false }
        do {
            reply = try await session.send(message: text)
            draft = ""
        } catch {
            session.errorMessage = error.localizedDescription
        }
    }
}
