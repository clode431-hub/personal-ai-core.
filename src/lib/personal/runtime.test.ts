import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findConflicts, remember, searchMessages, solve, verifyMath } from "./runtime.ts";
import { retrieveMemories } from "../ultra/mind.ts";

describe("personal runtime", () => {
  it("verifies arithmetic instead of inventing it", () => {
    const turn = solve("Посчитай 17 * 19", []);
    assert.match(turn.text, /323/);
    assert.equal(turn.neuralUser, null);
    assert.equal(turn.via, "проверка");
    assert.equal(verifyMath("Посчитай 17 * 19", turn.text), true);
  });

  it("runs two checked steps when the question asks for them", () => {
    const turn = solve("Посчитай 2 + 2, затем посчитай 3 * 3", []);
    assert.match(turn.text, /4/);
    assert.match(turn.text, /9/);
    assert.equal(turn.neuralUser, null);
  });

  it("reads a stored fact and does not touch weights", () => {
    const saved = remember([], "Моего кота зовут Барсик", "fact");
    assert.match(saved.note, /Веса модели не изменились/);
    const turn = solve("как зовут моего кота", saved.items);
    assert.match(turn.text, /Барсик/);
    assert.equal(turn.via, "память");
  });

  it("ranks relevant memory notes and returns more than one useful fact", () => {
    const notes = [
      { id: "a", kind: "fact" as const, text: "Моего кота зовут Барсик" },
      { id: "b", kind: "preference" as const, text: "Предпочитаю короткие технические ответы" },
      { id: "c", kind: "note" as const, text: "В проекте используется TypeScript" },
    ];
    const hits = retrieveMemories("как зовут моего кота", notes);
    assert.equal(hits[0]?.memory.id, "a");
    assert.ok(hits[0].score > 0);
    assert.throws(() => retrieveMemories("кот", notes, 0), /Лимит поиска памяти/);
  });

  it("keeps conflicting memories instead of silently merging them", () => {
    const notes = findConflicts([
      { id: "a", text: "Меня зовут Анна" },
      { id: "b", text: "Меня зовут не Анна" },
    ]);
    assert.equal(notes.length, 1);
  });


  it("detects two different values for a single-valued identity claim", () => {
    const notes = findConflicts([
      { id: "a", text: "Меня зовут Анна" },
      { id: "b", text: "Меня зовут Мария" },
    ]);
    assert.equal(notes.length, 1);
    assert.equal(notes[0]?.claim, "name");
  });

  it("routes unsupported coding tasks to neural inference instead of stopping at a canned reply", () => {
    const turn = solve("напиши компилятор rust для квантового компьютера", []);
    assert.equal(turn.neuralUser, "напиши компилятор rust для квантового компьютера");
    assert.match(turn.text, /нет в моей библиотеке/);
  });

  it("routes a matching code example as context instead of treating it as completed work", () => {
    const turn = solve("напиши функцию которая переворачивает строку на js", []);
    assert.equal(turn.neuralUser, "напиши функцию которая переворачивает строку на js");
    assert.match(turn.text, /нет в моей библиотеке/);
  });

  it("caps retrieved neural memory context at 8,000 characters", () => {
    const turn = solve("Продолжи проект PERSONAL AI на TypeScript", [
      { id: "large", kind: "project", text: "Проект PERSONAL AI TypeScript " + "важная заметка ".repeat(1_000) },
    ]);
    assert.ok((turn.neuralContext?.length ?? 0) <= 8_000);
  });

  it("attaches relevant stored memory to a neural task", () => {
    const turn = solve("Помоги продолжить проект PERSONAL AI на TypeScript", [
      { id: "p1", kind: "project", text: "Проект PERSONAL AI написан на TypeScript и использует локальную память" },
    ]);
    assert.equal(turn.neuralUser, "Помоги продолжить проект PERSONAL AI на TypeScript");
    assert.match(turn.neuralContext ?? "", /PERSONAL AI/);
  });

  it("does not dump an unbounded memory list", () => {
    const archive = Array.from({ length: 50 }, (_, index) => ({
      id: String(index),
      text: `Запись номер ${index}`,
    }));
    const turn = solve("что ты помнишь", archive);
    assert.equal(turn.via, "память");
    assert.ok(turn.text.length <= 8_000);
    assert.match(turn.text, /Ещё 10 записей/);
  });

  it("does not store duplicate memory entries", () => {
    const first = remember([], "Предпочитаю точные ответы", "preference");
    const duplicate = remember(first.items, "  ПРЕДПОЧИТАЮ точные ответы  ", "preference");
    assert.equal(duplicate.items.length, 1);
    assert.match(duplicate.note, /Дубликат не добавлен/);
  });

  it("rejects oversized memory entries without changing existing data", () => {
    const existing = remember([], "Сохранённый факт", "fact");
    const rejected = remember(existing.items, "x".repeat(20_001));
    assert.equal(rejected.items, existing.items);
    assert.match(rejected.note, /20 000 символов/);
  });

  it("retrieves a relevant memory from a bounded large archive", () => {
    const archive = Array.from({ length: 5_100 }, (_, index) => ({
      id: String(index),
      text: `Общая заметка номер ${index}`,
    }));
    archive[archive.length - 1] = { id: "target", text: "Проект PERSONAL AI использует TypeScript" };
    const hits = retrieveMemories("на каком языке проект PERSONAL AI", archive);
    assert.equal(hits[0]?.memory.id, "target");
  });

  it("ranks archive messages by multi-term relevance, independent of word order", () => {
    const hits = searchMessages(
      [
        {
          id: "c1",
          title: "Случайное",
          messages: [
            { role: "user", text: "Один факт о теннисе" },
            { role: "assistant", text: "Проект PERSONAL AI использует TypeScript и локальную память" },
          ],
        },
        {
          id: "c2",
          title: "Точное совпадение",
          messages: [{ role: "user", text: "PERSONAL AI локальная память проекта" }],
        },
      ],
      "PERSONAL AI локальная память",
    );
    assert.equal(hits[0]?.chatId, "c2");
    assert.equal(hits.length, 2);
  });

  it("finds an earlier line in a chat", () => {
    const hits = searchMessages(
      [{ id: "c1", title: "Новый", messages: [{ role: "user", text: "Посчитай 17 * 19" }] }],
      "17 * 19",
    );
    assert.equal(hits[0]?.chatId, "c1");
  });
});
