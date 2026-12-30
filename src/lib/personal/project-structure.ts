/**
 * Project structure generator.
 * Creates a clean folder structure for new projects.
 */

export type StructureFile = { path: string; content: string };

export function generateProjectStructure(name: string, type: "web" | "api" | "lib" = "web"): StructureFile[] {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || "project";
  const files: StructureFile[] = [
    { path: "README.md", content: `# ${name}\n\nСоздано Personal AI.\n` },
    { path: ".gitignore", content: "node_modules/\n.dist/\n.env\n*.log\n" },
  ];

  if (type === "web") {
    files.push(
      { path: "package.json", content: `{\n  "name": "${slug}",\n  "private": true,\n  "type": "module",\n  "scripts": { "dev": "vite", "build": "vite build" }\n}\n` },
      { path: "index.html", content: `<!DOCTYPE html>\n<html lang="ru">\n<head><meta charset="UTF-8"><title>${name}</title></head>\n<body><div id="app"></div></body>\n</html>\n` },
    );
  } else if (type === "api") {
    files.push(
      { path: "package.json", content: `{\n  "name": "${slug}",\n  "private": true,\n  "type": "module",\n  "scripts": { "start": "node src/index.js" }\n}\n` },
      { path: "src/index.js", content: `console.log("${name} API started");\n` },
    );
  } else {
    files.push(
      { path: "package.json", content: `{\n  "name": "${slug}",\n  "private": true,\n  "type": "module",\n  "main": "src/index.js"\n}\n` },
      { path: "src/index.js", content: `export function hello() { return "Hello from ${name}"; }\n` },
    );
  }

  return files;
}
