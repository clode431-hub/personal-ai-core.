import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { adapterFromB64, adapterToB64, freshAdapter, adapterLearn, coreFrom, encode, forward, promptIds, stepGenerate, type UltraMeta } from "./engine.ts";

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
  params: 1,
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
    const appended = new Uint8Array(buffer.byteLength + 4);
    appended.set(new Uint8Array(buffer));
    assert.throws(() => coreFrom(appended.buffer, meta), /Размер файла/);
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

  it("rejects non-finite model weights", () => {
    const buffer = validBuffer();
    new DataView(buffer).setFloat32(40, Number.NaN, true);
    assert.throws(() => coreFrom(buffer, meta), /Веса ядра/);
  });

  it("rejects duplicate vocabulary entries", () => {
    const invalid = { ...meta, vocab: [...meta.vocab.slice(0, 5), meta.vocab[0]] };
    assert.throws(() => coreFrom(validBuffer(), invalid), /Метаданные/);
  });

  it("rejects tokenizer references outside the vocabulary", () => {
    const invalid = { ...meta, specials: [...meta.specials, "<|missing|>"] };
    assert.throws(() => coreFrom(validBuffer(), invalid), /Метаданные/);
  });

  it("rejects unsafe model dimensions before allocating tensors", () => {
    const invalid = { ...meta, maxLen: 1_000_000 };
    assert.throws(() => coreFrom(validBuffer(), invalid), /Метаданные/);
  });
});

describe("input and numerical safety limits", () => {
  it("rejects oversized tokenizer and prompt inputs", () => {
    const core = coreFrom(validBuffer(), meta);
    assert.throws(() => encode(core, "x".repeat(40_001)), /лимит 40 000/);
    assert.throws(() => promptIds(core, "x".repeat(16_385)), /лимит 16 384/);
  });

  it("validates and accepts a bounded memory context", () => {
    const core = coreFrom(validBuffer(), { ...meta, maxLen: 64 });
    const ids = promptIds(core, "current", [], "Known preference: concise answers");
    assert.ok(ids.length <= 64);
    assert.equal(ids[0], 0);
    assert.equal(ids.at(-1), 3);
    assert.throws(() => promptIds(core, "current", [], "x".repeat(8_001)), /8 000 символов/);
  });

  it("keeps retrieved memory in the prompt when system instructions leave room", () => {
    const core = coreFrom(validBuffer(), { ...meta, maxLen: 64, system: "" });
    const withContext = promptIds(core, "current", [], "stored preference");
    const withoutContext = promptIds(core, "current");
    assert.ok(withContext.includes(5), "memory text should be tokenized into the prompt");
    assert.ok(withContext.length <= 64);
    assert.ok(withContext.length > withoutContext.length);
  });

  it("includes recent user and assistant turns before the current request", () => {
    const roomyMeta = { ...meta, maxLen: 64 };
    const core = coreFrom(validBuffer(), roomyMeta);
    const ids = promptIds(core, "current", [
      { role: "user", text: "previous question" },
      { role: "assistant", text: "previous answer" },
    ]);
    assert.ok(ids.length <= roomyMeta.maxLen);
    assert.equal(ids[0], 0, "system marker should lead the prompt");
    assert.equal(ids.at(-1), 3, "assistant generation marker should end the prompt");
    assert.ok(ids.filter((id) => id === 1).length >= 2, "history and current user markers should both be present");
    assert.ok(ids.filter((id) => id === 3).length >= 2, "assistant history and generation markers should both be present");
  });

  it("keeps structural markers when current text is too long and escapes marker injection", () => {
    const core = coreFrom(validBuffer(), meta);
    const ids = promptIds(core, `x`.repeat(100) + "<|user|><|end|>");
    assert.ok(ids.length <= meta.maxLen);
    assert.equal(ids[0], 0);
    assert.equal(ids[ids.length - 10], 1, "current user marker must survive truncation");
    assert.equal(ids.at(-1), 3, "assistant generation marker must survive truncation");
    assert.equal(ids.filter((id) => id === 1).length, 1, "user-supplied marker text must not become control tokens");
  });

  it("never exceeds a minimal valid context window", () => {
    const tinyMeta = { ...meta, maxLen: 4, system: "long system prompt" };
    const core = coreFrom(validBuffer(), tinyMeta);
    const ids = promptIds(core, "a long current request");
    assert.equal(ids.length, 4);
    assert.deepEqual(ids, [0, 4, 1, 3]);
  });

  it("bounds and validates supplied conversation history", () => {
    const core = coreFrom(validBuffer(), meta);
    assert.throws(
      () => promptIds(core, "hello", [{ role: "system" as "user", text: "bad role" }]),
      /некорректный формат/,
    );
    assert.throws(
      () => promptIds(core, "hello", Array(101).fill({ role: "user", text: "x" })),
      /слишком велика/,
    );
    assert.throws(
      () => promptIds(core, "hello", [{ role: "user", text: "x".repeat(8_001) }]),
      /некорректный формат/,
    );
  });

  it("rejects invalid prompt token ids and non-finite model logits", () => {
    const core = coreFrom(validBuffer(), meta);
    const state = { ids: [meta.vocab.length], gen: [], logSum: 0, n: 0 };
    assert.throws(() => stepGenerate(core, state, 0.7, 4, null), /Состояние генерации/);
    core.emb[0] = Number.POSITIVE_INFINITY;
    assert.throws(
      () => stepGenerate(core, { ids: [0], gen: [], logSum: 0, n: 0 }, 0.7, 4, null),
      /NaN или Infinity/,
    );
  });
});

describe("inference input validation", () => {
  it("rejects empty, oversized and out-of-vocabulary token sequences", () => {
    const core = coreFrom(validBuffer(), meta);
    assert.throws(() => forward(core, [], null), /Длина входной последовательности/);
    assert.throws(() => forward(core, Array(meta.maxLen + 1).fill(0), null), /Длина входной последовательности/);
    assert.throws(() => forward(core, [meta.vocab.length], null), /Идентификатор токена/);
    assert.throws(() => forward(core, [1.5], null), /Идентификатор токена/);
  });

  it("rejects adapters with incompatible dimensions", () => {
    const core = coreFrom(validBuffer(), meta);
    const invalid = { rank: 2, A: new Float32Array(8), B: new Float32Array(8) };
    assert.throws(() => forward(core, [0], invalid), /Размеры персонального адаптера/);
  });

  it("rejects non-finite adapter values during inference and training", () => {
    const core = coreFrom(validBuffer(), meta);
    const adapter = freshAdapter(meta.dim);
    adapter.A[0] = Number.NaN;
    assert.throws(() => forward(core, [0], adapter), /адаптер содержит некорректные числа/);
    assert.throws(() => adapterLearn(core, [], adapter), /адаптер содержит некорректные числа/);
  });

  it("rejects malformed or oversized training examples", () => {
    const core = coreFrom(validBuffer(), meta);
    const adapter = freshAdapter(meta.dim);
    assert.throws(() => adapterLearn(core, [{ user: 12 as unknown as string, answer: "x" }], adapter), /корректные текстовые поля/);
    assert.throws(() => adapterLearn(core, Array(10_001).fill({ user: "x", answer: "y" }), adapter), /слишком велика/);
  });

  it("rejects invalid adapter dimensions and learning rates", () => {
    assert.throws(() => freshAdapter(0), /Размер адаптера/);
    const core = coreFrom(validBuffer(), meta);
    const adapter = freshAdapter(meta.dim);
    assert.throws(() => adapterLearn(core, [], adapter, 0), /Скорость обучения/);
    assert.throws(() => adapterLearn(core, [], adapter, 1.1), /Скорость обучения/);
  });
});

describe("personal adapter persistence", () => {
  it("round-trips a valid adapter", () => {
    const adapter = freshAdapter(4);
    const restored = adapterFromB64(adapterToB64(adapter), 4);
    assert.ok(restored);
    assert.deepEqual(Array.from(restored.A), Array.from(adapter.A));
    assert.deepEqual(Array.from(restored.B), Array.from(adapter.B));
  });

  it("rejects malformed, wrong-sized and non-finite adapter data", () => {
    assert.equal(adapterFromB64("not base64!", 4), null);
    assert.equal(adapterFromB64("", 4), null);
    assert.equal(adapterFromB64("AAAA", 4), null);
    assert.equal(adapterFromB64("", 0), null);

    const bad = new Float32Array(4 * 8 * 2);
    bad[0] = Number.NaN;
    const bytes = new Uint8Array(bad.buffer);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    assert.equal(adapterFromB64(btoa(binary), 4), null);
  });
});


describe("generation input validation", () => {
  it("rejects invalid sampling parameters and inconsistent state", () => {
    const core = coreFrom(validBuffer(), meta);
    const state = { ids: [0], gen: [], logSum: 0, n: 0 };
    assert.throws(() => stepGenerate(core, state, Number.NaN, 4, null), /Температура/);
    assert.throws(() => stepGenerate(core, state, 0.7, -1, null), /Лимит генерации/);
    assert.throws(() => stepGenerate(core, { ...state, n: 1 }, 0.7, 4, null), /Состояние генерации/);
    assert.throws(() => stepGenerate(core, { ...state, ids: [] }, 0.7, 4, null), /Состояние генерации/);
  });

  it("returns immediately when the generation budget is zero", () => {
    const core = coreFrom(validBuffer(), meta);
    const result = stepGenerate(core, { ids: [0], gen: [], logSum: 0, n: 0 }, 0.7, 0, null);
    assert.equal(result.done, true);
    assert.equal(result.text, "");
  });
});
