/**
 * Autonomous planner.
 * Decides what actions to take based on the request.
 */

export type PlanStep = {
  action: "generate" | "search" | "remember" | "check" | "respond";
  target: string;
  reason: string;
};

export type Plan = {
  steps: PlanStep[];
  goal: string;
};

export function plan(request: string): Plan {
  const steps: PlanStep[] = [];
  const lower = request.toLowerCase();

  if (/создай|сделай|напиши|generate|create|build/i.test(lower)) {
    if (/web|сайт|html/i.test(lower)) {
      steps.push({ action: "generate", target: "web", reason: "Запрос на веб-продукт" });
    } else if (/ios|android|windows|приложение/i.test(lower)) {
      steps.push({ action: "generate", target: "app", reason: "Запрос на приложение" });
    } else if (/игра|game/i.test(lower)) {
      steps.push({ action: "generate", target: "game", reason: "Запрос на игру" });
    } else if (/музык|music/i.test(lower)) {
      steps.push({ action: "generate", target: "music", reason: "Запрос на музыку" });
    } else if (/видео|video/i.test(lower)) {
      steps.push({ action: "generate", target: "video", reason: "Запрос на видео" });
    } else {
      steps.push({ action: "generate", target: "code", reason: "Общий запрос на создание" });
    }
  }

  if (/запомни|remember/i.test(lower)) {
    steps.push({ action: "remember", target: request, reason: "Запрос на запоминание" });
  }

  if (/вспомни|найди|search|что ты знаешь/i.test(lower)) {
    steps.push({ action: "search", target: request, reason: "Запрос на поиск" });
  }

  if (/проверь|check|валидируй/i.test(lower)) {
    steps.push({ action: "check", target: "project", reason: "Запрос на проверку" });
  }

  if (steps.length === 0) {
    steps.push({ action: "respond", target: "chat", reason: "Обычный диалог" });
  }

  return { steps, goal: request.slice(0, 100) };
}
