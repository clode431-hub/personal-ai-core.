import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CARDS } from "./cards.ts";

function card(id: string): string {
  const match = CARDS.find((item) => item.id === id);
  assert.ok(match, `Missing knowledge card: ${id}`);
  return match.body;
}

describe("assistant capability disclosures", () => {
  it("does not claim that unverified base weights were trained from scratch", () => {
    const identity = card("identity");
    assert.match(identity, /базовые веса/);
    assert.match(identity, /отсутствуют/);
    assert.doesNotMatch(identity, /веса обучены с нуля/i);
  });

  it("distinguishes the experimental runtime from a complete foundation model", () => {
    assert.match(card("can"), /полноценная базовая модель не подключена к чату/i);
    assert.match(card("chat-8"), /не доказательство наличия обученных весов/i);
  });

  it("does not promise absolute privacy without a complete audit", () => {
    const privacy = card("local");
    assert.match(privacy, /не является полной гарантией приватности/i);
    assert.match(privacy, /проверить сетевые запросы/i);
  });

  it("describes adapter tuning without claiming foundation-model training", () => {
    const teaching = card("teach");
    assert.match(teaching, /не создаёт базовую модель с нуля/i);
    assert.match(teaching, /тесты до и после обучения/i);
  });

  it("does not claim proprietary trained weights in the short identity card", () => {
    const short = card("chat-18");
    assert.match(short, /базовые веса пока не подтверждены/i);
    assert.doesNotMatch(short, /свои веса/i);
  });
});
