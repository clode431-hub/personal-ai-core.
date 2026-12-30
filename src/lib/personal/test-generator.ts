/**
 * Test file generator.
 * Creates basic test files for common frameworks.
 */

export type TestFile = { path: string; content: string };

export function generateTest(name: string, framework: "vitest" | "jest" | "node" = "vitest"): TestFile {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || "test";
  const testFn = framework === "node" ? "node:test" : framework;
  return {
    path: `src/${slug}.test.ts`,
    content: `import { describe, it, expect } from "${testFn}";

describe("${name}", () => {
  it("works", () => {
    expect(true).toBe(true);
  });
});
`,
  };
}
