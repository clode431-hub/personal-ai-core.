import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { neuralOk } from "./mind.ts";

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
