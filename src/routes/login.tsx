import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { authClient } from "@/lib/auth/client";

export const Route = createFileRoute("/login")({ component: LoginPage });

function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      if (mode === "signup") {
        try {
          const result = await authClient.signUp.email({
            name: name.trim(),
            email: email.trim(),
            password,
          });
          if (result.error) {
            // Server auth not configured — fall back to local profile
            localStorage.setItem("ultra.profile.v1", JSON.stringify({ name: name.trim(), email: email.trim() }));
            setMessage("Серверная регистрация недоступна. Профиль сохранён локально на этом устройстве.");
            setTimeout(() => router.navigate({ to: "/" }), 800);
          } else {
            setMessage("Аккаунт создан. Проверь почту и перейди по ссылке подтверждения, затем войди.");
            setMode("signin");
          }
        } catch {
          localStorage.setItem("ultra.profile.v1", JSON.stringify({ name: name.trim(), email: email.trim() }));
          setMessage("Сервер недоступен. Профиль сохранён локально.");
          setTimeout(() => router.navigate({ to: "/" }), 800);
        }
      } else {
        const result = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (result.error) {
          setMessage(result.error.message ?? "Не удалось войти. Проверь почту и пароль.");
        } else {
          await router.navigate({ to: "/" });
        }
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Сервер авторизации недоступен.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#0e0e0c] px-5 py-10 text-white">
      <section className="mx-auto mt-8 w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl">
        <a href="/" className="text-sm text-white/60">← PERSONAL AI</a>
        <h1 className="mt-7 text-3xl font-semibold">Аккаунт PERSONAL AI</h1>
        <p className="mt-2 text-sm leading-6 text-white/60">
          Аккаунт синхронизирует вход между устройствами. Почту нужно подтвердить.
        </p>
        <div className="mt-6 grid grid-cols-2 rounded-full bg-white/5 p-1">
          <button type="button" onClick={() => { setMode("signin"); setMessage(""); }}
            className={`rounded-full py-2 text-sm ${mode === "signin" ? "bg-violet-600 text-white" : "text-white/60"}`}>
            Войти
          </button>
          <button type="button" onClick={() => { setMode("signup"); setMessage(""); }}
            className={`rounded-full py-2 text-sm ${mode === "signup" ? "bg-violet-600 text-white" : "text-white/60"}`}>
            Регистрация
          </button>
        </div>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "signup" ? (
            <label className="block text-sm text-white/70">
              Имя
              <input required minLength={2} maxLength={100} autoComplete="name" value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/30 px-4 text-white outline-none focus:border-violet-400" />
            </label>
          ) : null}
          <label className="block text-sm text-white/70">
            Email
            <input required type="email" autoComplete="email" value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/30 px-4 text-white outline-none focus:border-violet-400" />
          </label>
          <label className="block text-sm text-white/70">
            Пароль
            <input required type="password" minLength={10} maxLength={200}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password} onChange={(event) => setPassword(event.target.value)}
              className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/30 px-4 text-white outline-none focus:border-violet-400" />
            {mode === "signup" ? <span className="mt-1 block text-xs text-white/40">Не менее 10 символов.</span> : null}
          </label>
          <button disabled={busy} type="submit"
            className="h-12 w-full rounded-full bg-violet-600 font-medium disabled:opacity-50">
            {busy ? "Подождите…" : mode === "signup" ? "Создать аккаунт" : "Войти"}
          </button>
        </form>
        {message ? <p role="status" className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white/80">{message}</p> : null}
        <p className="mt-6 text-xs leading-5 text-white/40">
          Если серверная база не настроена, профиль сохранится локально на этом устройстве и можно будет продолжить.
        </p>
      </section>
    </main>
  );
}
