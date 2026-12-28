import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateArithmeticExpression } from "./safe-math.ts";

describe("safe arithmetic parser", () => {
  it("respects operator precedence and parentheses", () => {
    assert.equal(evaluateArithmeticExpression("17 * (19 + 1)"), 340);
    assert.equal(evaluateArithmeticExpression("2 + 3 * 4"), 14);
  });

  it("supports unary signs, decimals and remainder", () => {
    assert.equal(evaluateArithmeticExpression("-2.5 * +4"), -10);
    assert.equal(evaluateArithmeticExpression("10 % 3"), 1);
  });

  it("rejects division by zero and malformed expressions", () => {
    assert.equal(evaluateArithmeticExpression("8 / 0"), null);
    assert.equal(evaluateArithmeticExpression("1 +"), null);
    assert.equal(evaluateArithmeticExpression("(1 + 2"), null);
  });

  it("rejects JavaScript payloads instead of executing them", () => {
    assert.equal(evaluateArithmeticExpression("1 + globalThis.process.exit()"), null);
    assert.equal(evaluateArithmeticExpression("alert(1)"), null);
  });

  it("rejects excessive input", () => {
    assert.equal(evaluateArithmeticExpression("1+".repeat(100)), null);
  });
});
