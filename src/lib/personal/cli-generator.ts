/**
 * CLI command generator.
 * Creates a small, safe command-line utility starter.
 */
export type CliFile = { path: string; content: string };

export function generateCli(name: string, description = "CLI tool"): CliFile {
  const displayName = name.trim().slice(0, 100) || "CLI tool";
  const displayDescription = description.trim().slice(0, 240) || "CLI tool";
  const slug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "cli";
  const nameLiteral = JSON.stringify(displayName);
  const descriptionLiteral = JSON.stringify(displayDescription);
  const slugLiteral = JSON.stringify(slug);
  return {
    path: `src/cli/${slug}.ts`,
    content: `#!/usr/bin/env node
const name = ${nameLiteral};
const description = ${descriptionLiteral};
const command = process.argv[2] ?? "help";

function printHelp(): void {
  console.log(name);
  console.log(description);
  console.log("");
  console.log("Usage: " + ${slugLiteral} + " <command>");
  console.log("");
  console.log("Commands:");
  console.log("  help    Show this help");
  console.log("  version Show version information");
}

switch (command) {
  case "help":
  case "--help":
  case "-h":
    printHelp();
    break;
  case "version":
  case "--version":
  case "-v":
    console.log(name + " 0.1.0");
    break;
  default:
    console.error("Unknown command: " + command);
    printHelp();
    process.exitCode = 1;
}
`,
  };
}
