import assert from "node:assert/strict";
import { test } from "node:test";
import { readBoundedBody } from "./bounded-response.ts";

test("reads a body within the byte limit", async () => {
  const response = new Response("hello");
  assert.equal(await readBoundedBody(response, 5), "hello");
});

test("rejects declared oversized bodies before reading", async () => {
  const response = new Response("x", { headers: { "content-length": "100" } });
  await assert.rejects(() => readBoundedBody(response, 10), /size limit/);
});

test("rejects streamed bodies that exceed the byte limit", async () => {
  const response = new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("12345"));
      controller.enqueue(new TextEncoder().encode("67890"));
      controller.close();
    },
  }));
  await assert.rejects(() => readBoundedBody(response, 8), /size limit/);
});
