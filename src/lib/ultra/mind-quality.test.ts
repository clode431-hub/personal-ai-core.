import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { neuralOk, neuralOkStructural } from "./mind.ts";

describe("generated answer integrity gate", () => {
  it("accepts a normal answer", () => {
    assert.equal(neuralOk("Ответ готов: проверка завершена.", -1.2), true);
  });

  it("rejects non-finite confidence values", () => {
    assert.equal(neuralOk("Ответ выглядит нормально.", Number.NaN), false);
    assert.equal(neuralOk("Ответ выглядит нормально.", Number.POSITIVE_INFINITY), false);
  });

  it("rejects unfinished fenced code blocks", () => {
    assert.equal(neuralOk("Пример кода:\n" + String.fromCharCode(96).repeat(3) + "ts\nconst x = 1;", -1), false);
  });

  it("rejects repeated lines and control characters", () => {
    const repeated = "Это одна и та же длинная строка.\n".repeat(3);
    assert.equal(neuralOk(repeated, -1), false);
    assert.equal(neuralOk("Некорректный\u0001ответ", -1), false);
  });
});

describe("structural model output gate", () => {
  it("rejects empty output and control characters", () => {
    assert.deepEqual(neuralOkStructural("  "), { ok: false, reason: "empty" });
    assert.deepEqual(neuralOkStructural("Ответ\\u001b"), { ok: false, reason: "control_chars" });
  });

  it("rejects unclosed fences and triple repeated lines", () => {
    assert.deepEqual(neuralOkStructural("```js\\nconst x = 1;"), { ok: false, reason: "unclosed_code_fence" });
    assert.deepEqual(neuralOkStructural("Повторяемая строка достаточно длинная.\\nПовторяемая строка достаточно длинная.\\nПовторяемая строка достаточно длинная."), { ok: false, reason: "triple_repeat" });
  });

  it("accepts a structurally sound answer", () => {
    assert.deepEqual(neuralOkStructural("Локальная модель подготовила корректный ответ."), { ok: true });
  });
});
