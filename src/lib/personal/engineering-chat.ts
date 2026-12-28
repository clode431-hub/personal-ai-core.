import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { runEngineeringCycle } from "./engineering-cycle.ts";

const requestSchema = z.object({
  question: z.string().trim().min(2).max(2_000),
});

export function wantsEngineeringChat(text: string): boolean {
  return /(разработай|создай проект|компилятор|свою ос|процессор|операционн|виндовс|windows|python|питон|c\+\+|java|джава|rust|раст|swift|свифт|игр)/i.test(text);
}

export const runEngineeringChat = createServerFn({ method: "POST" })
  .validator((input: unknown) => requestSchema.parse(input))
  .middleware([authMiddleware])
  .handler(async ({ data }) => runEngineeringCycle(data.question));
