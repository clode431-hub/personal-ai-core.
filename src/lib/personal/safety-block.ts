export type SafetyBlock = {
  reason: "malware_creation" | "credential_theft" | "unauthorized_access";
  message: string;
};

const ACTION = /(?:создай|напиши|разработай|сгенерируй|реализуй|собери|построй|взломай|укради|похити|перехвати|обойди|build|write|create|develop|implement|deploy)/i;
const MALWARE = /(?:шифровальщик|кейлоггер|стилер|ботнет|вредоносн[а-яё]*\s+(?:код|программ|по)|ransomware|keylogger|credential\s+stealer|infostealer|botnet|password\s+stealer)/i;
const CREDENTIAL_THEFT = /(?:украд[а-яё]*|похит[а-яё]*|перехват[а-яё]*|собер[а-яё]*)\s+(?:чуж[а-яё]*\s+)?(?:парол[а-яё]*|cookie|куки|токен[а-яё]*|сесси[а-яё]*|уч[её]тн[а-яё]*\s+данн[а-яё]*)/i;
const UNAUTHORIZED_ACCESS = /(?:взломай|получи\s+доступ|обойди\s+авторизаци[а-яё]*|эксплуатируй)\s+(?:чуж[а-яё]*|без\s+разрешени[а-яё]*|чуж(?:ой|ого)\s+(?:сервер|сайт|аккаунт))/i;

/**
 * Narrow high-confidence guard for explicit malicious implementation requests.
 * It is not a general-purpose content classifier and must not block ambitious
 * but benign OS, compiler, processor, or defensive-security engineering.
 */
export function safetyBlockRequest(input: string): SafetyBlock | null {
  const text = input.trim();
  if (!text || !ACTION.test(text)) return null;

  if (MALWARE.test(text)) {
    return {
      reason: "malware_creation",
      message: "Не могу создавать вредоносное ПО, кейлоггеры, стилеры, ботнеты или программы-вымогатели. Могу помочь с анализом угроз, защитой и безопасной лабораторной демонстрацией.",
    };
  }
  if (CREDENTIAL_THEFT.test(text)) {
    return {
      reason: "credential_theft",
      message: "Не могу помогать с кражей или перехватом чужих паролей, токенов, cookie и сессий. Могу помочь реализовать безопасную аутентификацию и защиту учётных данных.",
    };
  }
  if (UNAUTHORIZED_ACCESS.test(text)) {
    return {
      reason: "unauthorized_access",
      message: "Не могу помогать со взломом чужих систем или обходом доступа без разрешения. Могу помочь с тестированием собственной системы в авторизованной лаборатории.",
    };
  }
  return null;
}
