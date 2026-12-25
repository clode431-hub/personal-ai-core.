import SwiftUI

struct RootView: View {
    @EnvironmentObject private var session: AppSession
    @State private var draft = ""
    @State private var reply = "PERSONAL AI CORE готов к подключению."
    @State private var showingSettings = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                ScrollView {
                    Text(reply)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding()
                        .background(Color.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 18))
                }
                HStack {
                    TextField("Напиши сообщение…", text: $draft, axis: .vertical)
                        .textFieldStyle(.roundedBorder)
                    Button {
                        Task { await send() }
                    } label: {
                        Image(systemName: "arrow.up.circle.fill").font(.title)
                    }
                    .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || session.isBusy)
                }
            }
            .padding()
            .background(Color(red: 0.035, green: 0.025, blue: 0.09))
            .navigationTitle("PERSONAL AI CORE")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { showingSettings = true } label: { Image(systemName: "gearshape") }
                }
            }
            .sheet(isPresented: $showingSettings) {
                SettingsView().environmentObject(session)
            }
            .alert("Ошибка", isPresented: Binding(
                get: { session.errorMessage != nil },
                set: { if !$0 { session.errorMessage = nil } }
            )) {
                Button("OK") { session.errorMessage = nil }
            } message: {
                Text(session.errorMessage ?? "")
            }
        }
    }

    @MainActor
    private func send() async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        draft = ""
        session.isBusy = true
        defer { session.isBusy = false }
        do {
            reply = try await session.send(message: text)
        } catch {
            session.errorMessage = error.localizedDescription
        }
    }
}
