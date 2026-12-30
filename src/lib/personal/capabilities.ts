/**
 * Capability registry for Personal AI Core.
 * Describes what the system can do across platforms, modalities, and tasks.
 * Used by the model and UI to stay consistent and avoid overclaiming.
 */

export type Capability = {
  id: string;
  title: string;
  description: string;
  status: "ready" | "partial" | "needs-key" | "planned";
  platforms: string[];
};

export const CAPABILITIES: readonly Capability[] = [
  { id: "chat", title: "Диалог", description: "Естественный разговор, контекст, память (требует развёрнутой модели)", status: "partial", platforms: ["web", "ios"] },
  { id: "code", title: "Код", description: "Писать, объяснять, рефакторить код (требует развёрнутой модели)", status: "partial", platforms: ["web"] },
  { id: "product", title: "Готовый продукт", description: "Каркас приложения (web / iOS / Android) — генерация готова, сборка требует Docker", status: "partial", platforms: ["web", "ios", "android"] },
  { id: "voice", title: "Голос", description: "Синтез речи через Piper (требует модели в production)", status: "partial", platforms: ["web", "ios"] },
  { id: "memory", title: "Память", description: "Факты, предпочтения, цели на устройстве", status: "ready", platforms: ["web", "ios"] },
  { id: "files", title: "Файлы", description: "Чтение текста, PDF, изображений (OCR)", status: "ready", platforms: ["web"] },
  { id: "email-auth", title: "Регистрация по email", description: "Email + пароль + код через SMTP", status: "needs-key", platforms: ["web"] },
  { id: "sms-auth", title: "SMS-верификация", description: "Код на телефон через внешнего провайдера", status: "needs-key", platforms: ["web"] },
  { id: "self-learn", title: "Самообучение", description: "Сбор диалогов для fine-tuning (требует развёрнутой модели)", status: "partial", platforms: ["web"] },
  { id: "research", title: "Исследование", description: "План поиска и анализа по теме", status: "partial", platforms: ["web"] },
  { id: "game", title: "Игры", description: "Каркас простой игры (Python / web)", status: "ready", platforms: ["web"] },
  { id: "content", title: "Контент", description: "Игры, музыка, видео-сценарии, одностраничные сайты", status: "ready", platforms: ["web"] },
  { id: "music", title: "Музыка", description: "Структура трека и простой генератор мелодии", status: "ready", platforms: ["web"] },
  { id: "video", title: "Видео", description: "Сценарий короткого ролика", status: "ready", platforms: ["web"] },
  { id: "multi-platform", title: "Все платформы", description: "Генерация под iOS, Android, Windows, Web", status: "ready", platforms: ["web", "ios", "android", "windows"] },
  { id: "docs", title: "Документация", description: "README, API-документация, диаграммы архитектуры", status: "ready", platforms: ["web"] },
  { id: "api-client", title: "API-клиент", description: "Типизированные клиенты для REST API (TypeScript, Python)", status: "ready", platforms: ["web"] },
];

export function capabilitySummary(): string {
  return CAPABILITIES
    .map(c => `- ${c.title} (${c.status}): ${c.description}`)
    .join("\n");
}
