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

  it("rejects low-confidence short answers", () => {
    assert.equal(neuralOk("Готово", -4.8), false);
  });

  it("accepts valid JSON and numeric-only answers", () => {
    assert.equal(neuralOkStructural(JSON.stringify({ a: 1, b: 2, c: 3, d: 4, e: 5 })).ok, true);
    assert.equal(neuralOkStructural("42").ok, true);
    assert.equal(neuralOkStructural("3.14159265358979").ok, true);
    assert.equal(neuralOkStructural("12345678901234567").ok, true);
  });

  it("accepts Unicode prose and indented code in fences", () => {
    assert.equal(neuralOkStructural("你好世界，今天天气怎么样？").ok, true);
    const code = "```\n    let x = 1;\n    let y = 2;\n    return x + y;\n```";
    assert.equal(neuralOkStructural(code).ok, true);
  });

  it("rejects malformed JSON, control characters and unclosed fences", () => {
    assert.deepEqual(neuralOkStructural("  "), { ok: false, reason: "empty" });
    assert.deepEqual(neuralOkStructural("Ответ\u001b"), { ok: false, reason: "control_chars" });
    assert.deepEqual(neuralOkStructural('{"a":1,}'), { ok: false, reason: "malformed_json" });
    assert.deepEqual(neuralOkStructural("```js\nconst x = 1;"), { ok: false, reason: "unclosed_code_fence" });
  });

  it("rejects triple repeated lines", () => {
    const repeated = "Повторяемая строка достаточно длинная.\n".repeat(3);
    assert.deepEqual(neuralOkStructural(repeated), { ok: false, reason: "triple_repeat" });
    assert.equal(neuralOk(repeated, -1), false);
  });
});
