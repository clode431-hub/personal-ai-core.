/**
 * Multi-language support helper.
 * Provides language detection hints and localized system guidance.
 */

export type Lang = "ru" | "en" | "zh" | "es" | "de" | "fr" | "ja" | "ko" | "ar" | "hi";

const HINTS: Record<Lang, RegExp> = {
  ru: /[а-яё]/i,
  en: /\b(the|and|is|are|you|what|how)\b/i,
  zh: /[\u4e00-\u9fff]/,
  es: /\b(el|la|de|que|y|en)\b/i,
  de: /\b(der|die|das|und|ist|nicht)\b/i,
  fr: /\b(le|la|les|de|et|est)\b/i,
  ja: /[\u3040-\u30ff]/,
  ko: /[\uac00-\ud7af]/,
  ar: /[\u0600-\u06ff]/,
  hi: /[\u0900-\u097f]/,
};

export function detectLanguage(text: string): Lang {
  for (const [lang, pattern] of Object.entries(HINTS) as [Lang, RegExp][]) {
    if (pattern.test(text)) return lang;
  }
  return "en";
}

export function languageName(lang: Lang): string {
  const names: Record<Lang, string> = {
    ru: "русский",
    en: "English",
    zh: "中文",
    es: "español",
    de: "Deutsch",
    fr: "français",
    ja: "日本語",
    ko: "한국어",
    ar: "العربية",
    hi: "हिन्दी",
  };
  return names[lang];
}

export function replyGuidance(lang: Lang): string {
  if (lang === "ru") return "Отвечай на русском. Будь точным и естественным.";
  if (lang === "en") return "Reply in English. Be precise and natural.";
  return `Reply in ${languageName(lang)}. Be precise and natural.`;
}


export function productGuidance(lang: Lang): string {
  if (lang === "ru") return "Генерируй код и комментарии на русском, где это уместно.";
  return "Generate code and comments in English.";
}


export function contentGuidance(lang: Lang): string {
  if (lang === "ru") return "Генерируй контент и комментарии на русском.";
  return "Generate content and comments in English.";
}


export function uiGuidance(lang: Lang): string {
  if (lang === "ru") return "Интерфейс и подсказки на русском.";
  return "Interface and hints in English.";
}


export function voiceGuidance(lang: Lang): string {
  if (lang === "ru") return "Голос ровный, уверенный, на русском.";
  return "Voice is smooth and confident, in English.";
}
