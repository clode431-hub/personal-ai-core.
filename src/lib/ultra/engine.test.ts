import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { coreFrom, type UltraMeta } from "./engine.ts";

const meta: UltraMeta = {
  vocab: ["<|system|>", "<|user|>", "<|knowledge|>", "<|assistant|>", "<|end|>", "<|unk|>"],
  merges: [],
  specials: ["<|system|>", "<|user|>", "<|knowledge|>", "<|assistant|>", "<|end|>", "<|unk|>"],
  system: "test",
  checkIds: [0],
  checkSum: 0,
  dim: 4,
  layers: 1,
  heads: 2,
  kvHeads: 1,
  hidden: 8,
  maxLen: 16,
  params: 0,
};

function validBuffer(): ArrayBuffer {
  const kvDim = meta.kvHeads * (meta.dim / meta.heads);
  const perLayer =
    meta.dim +
    meta.dim * meta.dim +
    meta.dim * kvDim * 2 +
    meta.dim * meta.dim +
    meta.dim +
    meta.dim * meta.hidden * 2 +
    meta.hidden * meta.dim;
  const floatCount = meta.vocab.length * meta.dim + meta.layers * perLayer + meta.dim;
  const buffer = new ArrayBuffer(40 + floatCount * 4);
  const view = new DataView(buffer);
  view.setUint32(0, 0x5552544c, true);
  view.setUint32(8, meta.vocab.length, true);
  view.setUint32(12, meta.dim, true);
  view.setUint32(16, meta.layers, true);
  view.setUint32(20, meta.heads, true);
  view.setUint32(24, meta.kvHeads, true);
  view.setUint32(28, meta.hidden, true);
  return buffer;
}

describe("model binary validation", () => {
  it("loads a binary whose header and exact byte length match metadata", () => {
    const core = coreFrom(validBuffer(), meta);
    assert.equal(core.blocks.length, 1);
    assert.equal(core.emb.length, meta.vocab.length * meta.dim);
  });

  it("rejects a truncated header before reading it", () => {
    assert.throws(() => coreFrom(new ArrayBuffer(12), meta), /слишком короткий/);
  });

  it("rejects truncated or appended weight data", () => {
    const buffer = validBuffer();
    assert.throws(() => coreFrom(buffer.slice(0, buffer.byteLength - 4), meta), /Размер файла/);
    assert.throws(() => coreFrom(new ArrayBuffer(buffer.byteLength + 4), meta), /Размер файла/);
  });

  it("rejects architecture metadata that differs from the binary header", () => {
    const buffer = validBuffer();
    const view = new DataView(buffer);
    view.setUint32(28, 16, true);
    assert.throws(() => coreFrom(buffer, meta), /не совпадают/);
  });

  it("rejects invalid attention dimensions", () => {
    const invalid = { ...meta, heads: 3 };
    assert.throws(() => coreFrom(validBuffer(), invalid), /Метаданные/);
  });

  it("rejects an invalid magic header", () => {
    const buffer = validBuffer();
    new DataView(buffer).setUint32(0, 0, true);
    assert.throws(() => coreFrom(buffer, meta), /повреждён/);
  });
});
