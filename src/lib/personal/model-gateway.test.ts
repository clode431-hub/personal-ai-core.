import assert from "node:assert/strict";
import { test } from "node:test";
import { parseModelReply } from "./model-contract.ts";

test("parses a valid OpenAI-compatible local model reply", () => {
  assert.deepEqual(
    parseModelReply({
      model: "qwen-local",
      choices: [{ message: { content: "  Готово.  " } }],
    }),
    { text: "Готово.", model: "qwen-local" },
  );
});

test("rejects malformed or empty model replies", () => {
  assert.equal(parseModelReply(null), null);
  assert.equal(parseModelReply({ choices: [] }), null);
  assert.equal(parseModelReply({ choices: [{ message: { content: " " } }] }), null);
});

test("bounds model output and model name", () => {
  const reply = parseModelReply({
    model: "m".repeat(200),
    choices: [{ message: { content: "x".repeat(40_000) } }],
  });
  assert.equal(reply?.text.length, 32_000);
  assert.equal(reply?.model.length, 120);
});
