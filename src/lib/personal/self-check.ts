/**
 * Self-check utility.
 * Provides basic validation for generated code and projects.
 */

export type CheckResult = { ok: boolean; issues: string[] };

export function checkProject(files: { path: string; content: string }[]): CheckResult {
  const issues: string[] = [];
  const hasPackage = files.some(f => f.path === "package.json");
  const hasReadme = files.some(f => f.path === "README.md");
  const hasSrc = files.some(f => f.path.startsWith("src/"));

  if (!hasPackage && files.some(f => f.path.endsWith(".ts") || f.path.endsWith(".js"))) {
    issues.push("Нет package.json для Node-проекта");
  }
  if (!hasReadme) {
    issues.push("Нет README.md");
  }
  if (!hasSrc && files.length > 2) {
    issues.push("Нет папки src/ для исходников");
  }

  return { ok: issues.length === 0, issues };
}
