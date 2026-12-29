export type ContextMessage = { role: "user" | "assistant"; text: string };

/**
 * Keeps the newest conversation turns within a deterministic character budget.
 * This is a transport safeguard, not an exact tokenizer or model context counter.
 */
export function selectRecentHistory(
  history: readonly ContextMessage[],
  maxChars: number,
): ContextMessage[] {
  if (!Number.isSafeInteger(maxChars) || maxChars < 0) {
    throw new RangeError("maxChars must be a non-negative safe integer");
  }
  const selected: ContextMessage[] = [];
  let remaining = maxChars;

  for (let index = history.length - 1; index >= 0 && remaining > 0; index--) {
    const message = history[index];
    if (message.text.length <= remaining) {
      selected.push({ role: message.role, text: message.text });
      remaining -= message.text.length;
      continue;
    }
    if (selected.length === 0) {
      selected.push({ role: message.role, text: message.text.slice(-remaining) });
    }
    break;
  }

  return selected.reverse();
}

/** Bound optional retrieved memory without changing the current user request. */
export function boundMemoryContext(value: string | undefined, maxChars: number): string | undefined {
  if (value === undefined) return undefined;
  if (!Number.isSafeInteger(maxChars) || maxChars < 0) {
    throw new RangeError("maxChars must be a non-negative safe integer");
  }
  return value.length <= maxChars ? value : value.slice(-maxChars);
}
