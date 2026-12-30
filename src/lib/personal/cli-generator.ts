/**
 * CLI command generator.
 * Creates simple command-line utilities.
 */

export type CliFile = { path: string; content: string };

export function generateCli(name: string, description: string = "CLI tool"): CliFile {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || "cli";
  return {
    path: `src/cli/${slug}.ts`,
    content: `#!/usr/bin/env node
/**
 * ${description}
 */

const args = process.argv.slice(2);
const command = args[0] || "help";

if (command === "help" || command === "--help") {
  console.log("${name}");
  console.log("${description}");
  console.log("\nUsage: ${slug} [command]");
  process.exit(0);
}

console.log("Running:", command);
`,
  };
}
