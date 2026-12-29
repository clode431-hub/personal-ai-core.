import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

const source=await readFile(new URL("./enroll.mjs",import.meta.url),"utf8");
test("enrollment requires an explicit typed opt-in",()=>{
  assert.match(source,/accepted!=="YES"/);
  assert.match(source,/enabled:true/);
});
test("enrollment only accepts HTTPS coordinator URLs",()=>{
  assert.match(source,/base\.protocol!=="https:"/);
});
test("enrollment writes a restrictive local consent file",()=>{
  assert.match(source,/mode:0o600/);
  assert.match(source,/acceptedTermsVersion/);
});
test("enrollment warns about current resource-limit enforcement gaps",()=>{
  assert.match(source,/does not yet enforce a strict 5% CPU ceiling/);
});
