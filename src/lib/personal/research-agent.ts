export type ResearchStep = {
  query: string;
  lookFor: string;
};

export type ResearchPlan = {
  question: string;
  steps: ResearchStep[];
  compare: string;
};

export function wantsResearch(text: string): boolean {
  return /(исследуй|разберись|сравни|источники по|documentation for|research)/i.test(text);
}

export function planResearch(text: string): ResearchPlan {
  const question = text.replace(/^(?:исследуй|разберись)\s+/i, "").trim().slice(0, 240);
  return {
    question,
    steps: [
      { query: question, lookFor: "официальная документация и первичный источник" },
      { query: `${question} спецификация`, lookFor: "цифры, версии, ограничения" },
      { query: `${question} известные проблемы`, lookFor: "противоречия и открытые вопросы" },
    ],
    compare: "Оставить только то, что совпало хотя бы в двух источниках. Расхождение назвать расхождением, не фактом.",
  };
}

export function formatResearch(plan: ResearchPlan): string {
  const steps = plan.steps
    .map((step, index) => `${index + 1}. Искать: ${step.query}\n   Смотреть: ${step.lookFor}`)
    .join("\n");
  return `Вопрос: ${plan.question}\n\n${steps}\n\nСравнение: ${plan.compare}\n\nСтраницы ещё не открыты. Живые ссылки появятся только после поиска через SEARCH_URL.`;
}
