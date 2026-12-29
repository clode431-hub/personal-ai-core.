import { createFileRoute, Link } from "@tanstack/react-router";
import { Studio } from "@/components/ultra/studio";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <>
      <Link
        to="/login"
        className="fixed right-4 top-4 z-50 rounded-full border border-white/20 bg-black/70 px-4 py-2 text-sm text-white shadow-lg backdrop-blur"
      >
        Войти / Регистрация
      </Link>
      <Studio />
    </>
  );
}
