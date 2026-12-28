import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { runEngineeringCycle } from "./engineering-cycle.ts";
import { safetyBlockRequest } from "./safety-block.ts";

const requestSchema = z.object({
  question: z.string().trim().min(2).max(2_000),
});

export function wantsStatus(text: string): boolean {
  return /(что не готово|что осталось|статус разработчика|что умеешь)/i.test(text);
}

export function wantsEngineeringChat(text: string): boolean {
  const direct = /(разработай|создай проект|компилятор|свою ос|процессор|операционн|виндовс|windows)/i.test(text);
  const action = /(напиши|создай|разработай|собери|реализуй|исправь|добавь|сгенерируй|построй)/i.test(text);
  const target = /(код|скрипт|программ|функц|приложен|сайт|игр|бот|проект|python|питон|c\+\+|java|джава|rust|раст|swift|свифт|typescript|javascript|kotlin|go lang|компилятор|процессор|операционн|android|андроид|ios|iphone)/i.test(text);
  return direct || (action && target) || wantsStatus(text);
}
export const runEngineeringChat = createServerFn({ method: "POST" })
  .validator((input: unknown) => requestSchema.parse(input))
  .middleware([authMiddleware])
  .handler(async ({ data }) => {
    const safetyBlock = safetyBlockRequest(data.question);
    if (safetyBlock) return { text: safetyBlock.message, ok: false, ran: false };
    if (wantsStatus(data.question)) {
      const report = await runEngineeringCycle("статус");
      return report;
    }
    return runEngineeringCycle(data.question);
  });
