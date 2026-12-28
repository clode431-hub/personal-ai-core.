import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { buildOsProject } from "../src/lib/personal/os-kernel.ts";

const root = await mkdtemp(join(tmpdir(), "pac-os-build-"));
try {
  const project = buildOsProject();
  for (const file of project.files) {
    const target = resolve(root, file.path);
    if (!target.startsWith(root + "/")) throw new Error(`Unsafe project path: ${file.path}`);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.content, "utf8");
  }
  process.stdout.write(root);
} catch (error) {
  await rm(root, { recursive: true, force: true });
  throw error;
}
