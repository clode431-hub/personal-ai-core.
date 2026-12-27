#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const SECRET_PATTERNS = [
  /(?:api[_-]?key|client[_-]?secret|access[_-]?token|refresh[_-]?token|password)\s*[:=]\s*\S+/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/i,
  /\bsk-[A-Za-z0-9]{20,}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/,
];
const SPLITS = new Set(["train", "validation", "test"]);

export function validateDatasetText(source) {
  const errors = [];
  const records = [];
  const seenIds = new Set();
  const promptSplits = new Map();
  const counts = { train: 0, validation: 0, test: 0 };
  const lines = source.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line || line.startsWith("#")) continue;
    let item;
    try {
      item = JSON.parse(line);
    } catch {
      errors.push(`line ${index + 1}: invalid JSON`);
      continue;
    }
    const label = `line ${index + 1}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`${label}: record must be an object`);
      continue;
    }
    for (const field of ["id", "prompt", "target", "source", "reviewer", "status", "split"]) {
      if (typeof item[field] !== "string" || !item[field].trim()) {
        errors.push(`${label}: ${field} must be a non-empty string`);
      }
    }
    if (typeof item.id === "string" && item.id.trim()) {
      const normalizedId = item.id.trim();
      if (seenIds.has(normalizedId)) errors.push(`${label}: duplicate id ${normalizedId}`);
      seenIds.add(normalizedId);
    }
    if (item.status !== "approved") errors.push(`${label}: only approved records may enter a training dataset`);
    if (!SPLITS.has(item.split)) {
      errors.push(`${label}: split must be train, validation, or test`);
    } else {
      counts[item.split] += 1;
    }
    if (typeof item.prompt === "string" && typeof item.target === "string") {
      const normalized = item.prompt.toLocaleLowerCase("en").replace(/\s+/g, " ").trim();
      const previous = promptSplits.get(normalized);
      if (previous && previous !== item.split) {
        errors.push(`${label}: prompt leakage across ${previous} and ${item.split}`);
      } else {
        promptSplits.set(normalized, item.split);
      }
      const stringValues = Object.values(item).filter((value) => typeof value === "string");
    if (stringValues.some((value) => SECRET_PATTERNS.some((pattern) => pattern.test(value)))) {
        errors.push(`${label}: possible credential or secret detected`);
      }
    }
    records.push(item);
  }

  if (records.length === 0) errors.push("dataset is empty");
  for (const split of SPLITS) {
    if (counts[split] === 0) errors.push(`missing ${split} split`);
  }
  return { ok: errors.length === 0, errors, counts, records: records.length };
}

async function main() {
  const path = process.argv[2];
  if (!path) {
    process.stderr.write("Usage: node scripts/training/validate-dataset.mjs <dataset.jsonl>\n");
    process.exitCode = 2;
    return;
  }
  let source;
  try {
    source = await readFile(path, "utf8");
  } catch (error) {
    process.stderr.write(`Cannot read dataset: ${error.message}\n`);
    process.exitCode = 2;
    return;
  }
  const result = validateDatasetText(source);
  process.stdout.write(JSON.stringify({ ok: result.ok, counts: result.counts, records: result.records, errors: result.errors }, null, 2) + "\n");
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
