/**
 * Tests for safe math expression parser.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "./math-utils.ts";

describe("calculate", () => {
  it("handles basic addition", () => {
    assert.equal(calculate("2+2"), 4);
  });

  it("handles subtraction", () => {
    assert.equal(calculate("10-3"), 7);
  });

  it("handles multiplication", () => {
    assert.equal(calculate("3*4"), 12);
  });

  it("handles division", () => {
    assert.equal(calculate("10/2"), 5);
  });

  it("respects operator precedence", () => {
    assert.equal(calculate("2+3*4"), 14);
  });

  it("handles parentheses", () => {
    assert.equal(calculate("(2+3)*4"), 20);
  });

  it("handles nested parentheses", () => {
    assert.equal(calculate("((2+3)*4)+1"), 21);
  });

  it("handles decimals", () => {
    assert.equal(calculate("1.5+2.5"), 4);
  });

  it("rejects invalid characters", () => {
    assert.equal(calculate("2+abc"), "Недопустимые символы");
  });

  it("handles empty input", () => {
    assert.equal(calculate(""), "Пустое выражение");
  });

  it("handles division by zero", () => {
    assert.equal(calculate("1/0"), "Ошибка");
  });
});
