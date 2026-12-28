export type ModelRole = "chat" | "code" | "research" | "hardware";

export type Route = {
  role: ModelRole;
  env: string;
  reason: string;
};

export function routeTask(text: string): Route {
  if (/процессор|verilog|fpga|rtl|чип/i.test(text)) {
    return { role: "hardware", env: "LLAMA_SERVER_URL", reason: "проект железа" };
  }
  if (/исследуй|источник|документац/i.test(text)) {
    return { role: "research", env: "LLAMA_SERVER_URL", reason: "разбор источников" };
  }
  if (/код|проект|тест|исправь|собери/i.test(text)) {
    return { role: "code", env: "LLAMA_SERVER_URL", reason: "правка и проверка кода" };
  }
  return { role: "chat", env: "LLAMA_SERVER_URL", reason: "обычный диалог" };
}

export function formatRoute(route: Route, configured: boolean): string {
  const state = configured
    ? `Роль ${route.role} идёт в ${route.env}.`
    : `Роль ${route.role} выбрана, но ${route.env} не задан. Отдельную модель не выдумываю.`;
  return `${state} Причина: ${route.reason}.`;
}
