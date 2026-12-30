import { readdir, stat, unlink } from "node:fs/promises";
import { join } from "node:path";

const LIMIT = 25 * 1024 * 1024; // 25 MiB
const root = ".output/public";

async function walk(dir) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); }
  catch { return; }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else {
      const s = await stat(full);
      if (s.size > LIMIT) {
        console.log("Removing large file:", full, (s.size / 1024 / 1024).toFixed(1) + " MiB");
        await unlink(full);
      }
    }
  }
}

await walk(root);
console.log("Large asset strip complete");
