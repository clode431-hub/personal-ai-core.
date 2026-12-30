/**
 * Routing examples for Personal AI Core.
 * Demonstrates intent-based routing patterns.
 */

import { routeRequest, getAvailableRoutes, type RouteResult } from "./capability-router.ts";

export type RoutingExample = {
  input: string;
  expectedCapability: string | null;
  description: string;
};

export const ROUTING_EXAMPLES: RoutingExample[] = [
  { input: "посчитай 2+2", expectedCapability: "math", description: "Математическое вычисление" },
  { input: "вычисли 10*5", expectedCapability: "math", description: "Умножение" },
  { input: "запомни это", expectedCapability: "knowledge", description: "Сохранение в базу знаний" },
  { input: "что ты знаешь о Redis", expectedCapability: "knowledge", description: "Запрос к базе знаний" },
  { input: "скомпилируй код", expectedCapability: "compiler", description: "Компиляция" },
  { input: "байткод для выражения", expectedCapability: "bytecode", description: "Генерация байткода" },
  { input: "сохрани в кэш", expectedCapability: "cache", description: "Кэширование" },
  { input: "привет", expectedCapability: null, description: "Нет совпадения" },
];

export function runExamples(): { example: RoutingExample; result: RouteResult; passed: boolean }[] {
  return ROUTING_EXAMPLES.map(example => {
    const result = routeRequest(example.input);
    const passed = result.capability?.id === example.expectedCapability || 
                   (example.expectedCapability === null && result.capability === null);
    return { example, result, passed };
  });
}

export function getExamplesSummary(): string {
  const results = runExamples();
  const passed = results.filter(r => r.passed).length;
  return passed + "/" + results.length + " examples passed";
}

export { getAvailableRoutes };
