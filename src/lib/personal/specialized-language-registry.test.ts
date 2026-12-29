import assert from "node:assert/strict";
import { test } from "node:test";
import { detectSpecializedLanguages, getSpecializedLanguage, listSpecializedLanguages } from "./specialized-language-registry.ts";

test("registers shader, schema, configuration, game and CAD languages", () => {
  const ids = listSpecializedLanguages().map((item) => item.id);
  for (const id of ["glsl", "wgsl", "metal", "graphql", "protobuf", "openapi", "nix", "hcl", "cue", "jsonnet", "gdscript", "glsl-openscad"]) {
    assert.ok(ids.includes(id), `missing ${id}`);
  }
});

test("detects specialized languages from filenames and natural language", () => {
  assert.deepEqual(detectSpecializedLanguages("Сделай shader в .wgsl и API schema в .proto").map((item) => item.id), ["wgsl", "protobuf"]);
  assert.deepEqual(detectSpecializedLanguages("Добавь Godot скрипт .gd и flake.nix"), ["nix", "gdscript"].map((id) => getSpecializedLanguage(id)));
});

test("provides validation metadata without claiming execution", () => {
  const item = getSpecializedLanguage("glsl");
  assert.ok(item);
  assert.equal(item.validationTool, "glslangValidator");
  assert.equal(getSpecializedLanguage("missing"), null);
});
