import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "./math-utils.ts";

describe("calculate", () => {
  it("supports precedence and nested parentheses", () => {
    assert.equal(calculate("2+3*4"), 14);
    assert.equal(calculate("((2+3)*4)+1"), 21);
  });

  it("supports unary operators", () => {
    assert.equal(calculate("-2*(3+4)"), -14);
    assert.equal(calculate("-(2+3)"), -5);
  });

  it("rejects malformed expressions", () => {
    for (const expression of ["2++3", "2(3+4)", "(2+3", "2+3)", "1/0"]) {
      assert.equal(typeof calculate(expression), "string", expression);
    }
  });

  it("enforces input and nesting limits", () => {
    assert.equal(typeof calculate("(".repeat(60) + "1" + ")".repeat(60)), "string");
    assert.equal(typeof calculate("1+".repeat(300)), "string");
  });

  it("handles basic operations", () => {
    assert.equal(calculate("2+2"), 4);
    assert.equal(calculate("10-3"), 7);
    assert.equal(calculate("3*4"), 12);
    assert.equal(calculate("10/2"), 5);
  });
});
