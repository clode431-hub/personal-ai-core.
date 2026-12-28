import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateDatasetText } from "./validate-dataset.mjs";

const row = (id, split, extra = {}) => JSON.stringify({
  id, prompt: `prompt ${id}`, target: `answer ${id}`,
  source: "human-reviewed", reviewer: "owner", status: "approved", split,
  ...extra,
});
const valid = [
  row("a", "train"),
  row("b", "validation"),
  row("c", "test"),
].join("\n");

describe("training dataset validation", () => {
  it("accepts approved, separated records", () => {
    const result = validateDatasetText(valid);
    assert.equal(result.ok, true);
    assert.deepEqual(result.counts, { train: 1, validation: 1, test: 1 });
  });

  it("rejects unapproved examples", () => {
    const result = validateDatasetText([row("a", "train", { status: "candidate" }), row("b", "validation"), row("c", "test")].join("\n"));
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((error) => error.includes("only approved")));
  });

  it("rejects duplicate ids and cross-split prompt leakage", () => {
    const result = validateDatasetText([
      row("same", "train", { prompt: "same prompt" }),
      row(" same ", "test", { prompt: " SAME   PROMPT " }),
      row("c", "validation"),
    ].join("\n"));
    assert.ok(result.errors.some((error) => error.includes("duplicate id")));
    assert.ok(result.errors.some((error) => error.includes("prompt leakage")));
  });

  it("rejects credential-like content in metadata fields too", () => {
    const result = validateDatasetText([
      row("a", "train", { source: "api_key=supersecretvalue" }),
      row("b", "validation"),
      row("c", "test"),
    ].join("\n"));
    assert.ok(result.errors.some((error) => error.includes("secret detected")));
  });

  it("rejects malformed JSON and missing splits", () => {
    const result = validateDatasetText("{broken\n" + row("a", "train"));
    assert.ok(result.errors.some((error) => error.includes("invalid JSON")));
    assert.ok(result.errors.some((error) => error.includes("missing validation")));
    assert.ok(result.errors.some((error) => error.includes("missing test")));
  });
});
