import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalEngine } from "./inference-engine.ts";

test("local engine rejects hosted endpoints unless explicitly allowlisted", () => {
  assert.throws(() => createLocalEngine("https://api.openai.com"), /not allowlisted/);
  assert.throws(() => createLocalEngine("https://api.anthropic.com"), /not allowlisted/);
  assert.doesNotThrow(() => createLocalEngine("http://127.0.0.1:8081"));
  assert.doesNotThrow(() => createLocalEngine("http://inference.internal:8081", {
    allowedHosts: ["inference.internal"],
  }));
});

test("local engine validates endpoint and runtime limits", () => {
  assert.throws(() => createLocalEngine("file:///tmp/model"), /HTTP\(S\)/);
  assert.throws(() => createLocalEngine("http://user:pass@localhost:8081"), /HTTP\(S\)/);
  assert.throws(() => createLocalEngine("http://localhost:8081", { timeoutMs: 100 }), /timeout/);
});

test("local engine sends bounded completion requests and normalizes responses", async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  let requestedBody: Record<string, unknown> | undefined;
  globalThis.fetch = async (input, init) => {
    requestedUrl = String(input);
    requestedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify({
      choices: [{ text: "Локальный ответ", finish_reason: "stop" }],
      usage: { total_tokens: 17 },
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const engine = createLocalEngine("http://127.0.0.1:8081");
    const result = await engine.generate({
      prompt: "Проверка",
      maxTokens: 128,
      temperature: 0.2,
      stopSequences: ["END"],
    });
    assert.equal(requestedUrl, "http://127.0.0.1:8081/v1/completions");
    assert.equal(requestedBody?.max_tokens, 128);
    assert.deepEqual(requestedBody?.stop, ["END"]);
    assert.deepEqual(result, {
      text: "Локальный ответ",
      tokensUsed: 17,
      finishReason: "stop",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("local engine fails closed for invalid requests and malformed responses", async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    return new Response("not-json", {
      status: 200,
      headers: { "content-type": "text/plain" },
    });
  };
  try {
    const engine = createLocalEngine("http://127.0.0.1:8081");
    assert.equal((await engine.generate({ prompt: " " })).finishReason, "error");
    assert.equal((await engine.generate({ prompt: "x", maxTokens: 9_000 })).finishReason, "error");
    assert.equal(fetchCalls, 0);
    assert.equal((await engine.generate({ prompt: "valid" })).finishReason, "error");
    assert.equal(fetchCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("local chat inference preserves message roles and specialist sampling settings", async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  let requestedBody: Record<string, unknown> | undefined;
  globalThis.fetch = async (input, init) => {
    requestedUrl = String(input);
    requestedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify({
      model: "qwen-local",
      choices: [{ message: { content: "Локальный чат ответил." }, finish_reason: "stop" }],
      usage: { total_tokens: 31 },
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const engine = createLocalEngine("http://127.0.0.1:8081");
    const result = await engine.generateChat({
      model: "qwen-local",
      messages: [
        { role: "system", content: "Системные правила" },
        { role: "user", content: "Привет" },
      ],
      maxTokens: 512,
      temperature: 0.2,
      topP: 0.9,
      frequencyPenalty: 0,
      presencePenalty: 0,
      repeatPenalty: 1.05,
      minP: 0.05,
      apiKey: "local-secret",
    });
    assert.equal(requestedUrl, "http://127.0.0.1:8081/v1/chat/completions");
    assert.deepEqual(requestedBody?.messages, [
      { role: "system", content: "Системные правила" },
      { role: "user", content: "Привет" },
    ]);
    assert.equal(requestedBody?.max_tokens, 512);
    assert.equal(requestedBody?.top_p, 0.9);
    assert.deepEqual(result, { text: "Локальный чат ответил.", tokensUsed: 31, finishReason: "stop" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
