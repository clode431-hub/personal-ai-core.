/**
 * Test file generator.
 * Creates valid starter tests for Vitest, Jest, or Node's built-in runner.
 */
export type TestFile = { path: string; content: string };

export function generateTest(name: string, framework: "vitest" | "jest" | "node" = "vitest"): TestFile {
  const displayName = name.trim().slice(0, 100) || "generated module";
  const slug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "test";
  const title = JSON.stringify(displayName);
  if (framework === "node") {
    return {
      path: `src/${slug}.test.ts`,
      content: `import test from "node:test";
import assert from "node:assert/strict";

test(${title}, () => {
  assert.equal(1 + 1, 2);
});
`,
    };
  }
  const testPackage = framework === "jest" ? "@jest/globals" : "vitest";
  return {
    path: `src/${slug}.test.ts`,
    content: `import { describe, it, expect } from ${JSON.stringify(testPackage)};

describe(${title}, () => {
  it("works", () => {
    expect(1 + 1).toBe(2);
  });
});
`,
  };
}
