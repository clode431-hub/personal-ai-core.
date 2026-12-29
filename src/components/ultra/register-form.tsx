import { useState } from "react";
import { registerUser, loginUser } from "@/lib/personal/user-auth";

type Profile = { name: string; email: string };

export function RegisterForm({
  onDone,
}: {
  onDone: (profile: Profile) => void;
}) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setNote("");
    try {
      if (mode === "register") {
        if (name.trim().length < 2) {
          setNote("Имя должно содержать хотя бы два символа.");
          return;
        }
        const result = await registerUser({ data: { email: email.trim(), password, name: name.trim() } });
        setNote(result.message);
        if (result.ok) {
          onDone({ name: name.trim(), email: email.trim() });
        }
      } else {
        const result = await loginUser({ data: { email: email.trim(), password } });
        setNote(result.message);
        if (result.ok && result.user) {
          onDone({ name: result.user.name, email: result.user.email });
        }
      }
    } catch {
      setNote("Ошибка сети. Попробуй ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm px-4">
      <h2 className="text-xl font-semibold">{mode === "register" ? "Регистрация" : "Вход"}</h2>
      <p className="mt-1 text-sm text-mist">Email + пароль. Подтверждение почты — позже, когда настроишь SMTP.</p>

      {mode === "register" && (
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Имя"
          className="mt-4 h-12 w-full rounded-2xl border border-ivory/10 bg-panel px-4 outline-none"
        />
      )}
      <input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        type="email"
        placeholder="Email"
        className="mt-3 h-12 w-full rounded-2xl border border-ivory/10 bg-panel px-4 outline-none"
      />
      <input
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        type="password"
        placeholder="Пароль (от 8 символов)"
        className="mt-3 h-12 w-full rounded-2xl border border-ivory/10 bg-panel px-4 outline-none"
      />

      <button
        type="button"
        disabled={busy || password.length < 8 || !email.includes("@")}
        onClick={submit}
        className="violet-btn mt-5 h-12 w-full rounded-full text-sm font-medium disabled:opacity-40"
      >
        {busy ? "..." : mode === "register" ? "Зарегистрироваться" : "Войти"}
      </button>

      <button
        type="button"
        onClick={() => setMode(mode === "register" ? "login" : "register")}
        className="mt-3 w-full text-sm text-gold"
      >
        {mode === "register" ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Зарегистрироваться"}
      </button>

      <button
        type="button"
        onClick={() => onDone({ name: name.trim() || "Гость", email: "" })}
        className="mt-4 w-full text-xs text-mist"
      >
        Продолжить без аккаунта
      </button>

      {note && <p className="mt-3 text-center text-sm text-gold">{note}</p>}
    </div>
  );
}
