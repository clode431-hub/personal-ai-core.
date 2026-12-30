import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculate, parseNumber } from "./math-utils.ts";

describe("calculate", () => {
  it("supports precedence and nested parentheses", () => {
    assert.equal(calculate("2+3*4"), 14);
    assert.equal(calculate("((2+3)*4)+1"), 21);
  });
  it("supports unary operators", () => {
    assert.equal(calculate("-2*(3+4)"), -14);
    assert.equal(calculate("2--3"), 5);
    assert.equal(calculate("-(2+3)"), -5);
  });
  it("rejects malformed expressions", () => {
    assert.equal(calculate("2++3"), 5);\n    for (const expression of ["2(3+4)", "(2+3", "2+3)", ".", "1..2", "1/0", "2*/3"]) {
      assert.equal(typeof calculate(expression), "string", expression);
    }
  });
  it("enforces input and nesting limits", () => {
    assert.equal(typeof calculate("(".repeat(40) + "1" + ")".repeat(40)), "string");
    assert.equal(typeof calculate("1+".repeat(200)), "string");
  });
  it("parses numeric input completely", () => {
    assert.equal(parseNumber("12,5"), 12.5);
    assert.equal(parseNumber("12abc"), null);
  });
});
