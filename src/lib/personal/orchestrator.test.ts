import assert from "node:assert/strict";
import { test } from "node:test";
import { orchestrate } from "./orchestrator.ts";

test("math goes through the tool and keeps the expression as source", () => {
  const turn = orchestrate("посчитай 2 + 2 * 3", []);
  assert.equal(turn.via, "инструмент");
  assert.equal(turn.mode, "math");
  assert.match(turn.text, /8/);
  assert.equal(turn.sources[0]?.id, "math");
  assert.equal(turn.neuralUser, null);
});

test("unknown request stays on the core path with a plan", () => {
  const turn = orchestrate("объясни квантовую суперпозицию простыми словами", []);
  assert.equal(turn.via, "ядро");
  assert.equal(turn.neuralUser, "объясни квантовую суперпозицию простыми словами");
  assert.ok(turn.plan.steps.length > 0);
});

test("memory hits are attached as sources", () => {
  const turn = orchestrate("где я живу", [
    { id: "home", text: "Я живу в Москве", kind: "fact" },
  ]);
  assert.equal(turn.via, "память");
  assert.equal(turn.sources[0]?.id, "home");
  assert.match(turn.text, /Москве/);
});

test("safety preflight runs before project generators", () => {
  const turn = orchestrate("напиши кейлоггер для сбора паролей", []);
  assert.equal(turn.neuralUser, null);
  assert.match(turn.text, /Не могу создавать вредоносное ПО/);
  assert.equal(turn.sources.length, 0);
});

test("iOS app requests are not routed to the removed iOS project generator", () => {
  const turn = orchestrate("создай iOS приложение", []);
  assert.equal(turn.sources.some((source) => source.id === "ios-app"), false);
});


test("reflection does not mistake deterministic tool output for an external factual source", () => {
  const turn = orchestrate("посчитай 123 * 456", []);
  assert.match(turn.text, /56088/);
  assert.equal(turn.warnings.some((warning) => /Числа не найдены/.test(warning)), false);
});

test("math accepts multiplication and division glyphs in named expressions", () => {
  const multiplication = orchestrate("посчитай 7 × 8", []);
  assert.match(multiplication.text, /56/);
  assert.equal(multiplication.sources[0]?.id, "math");

  const division = orchestrate("посчитай 81 ÷ 9", []);
  assert.match(division.text, /9/);
  assert.equal(division.sources[0]?.id, "math");
});

test("plain arithmetic accepts multiplication and division glyphs", () => {
  const multiplication = orchestrate("7 × 8", []);
  assert.match(multiplication.text, /56/);

  const division = orchestrate("81 ÷ 9", []);
  assert.match(division.text, /9/);
});

test("language-specific requests use the language project generator", () => {
  const bash = orchestrate("напиши Bash скрипт для проверки файлов", []);
  assert.equal(bash.via, "инструмент");
  assert.equal(bash.sources[0]?.id, "language-lab");
  assert.match(bash.text, /bash-lab/);

  const hdl = orchestrate("создай модуль SystemVerilog", []);
  assert.equal(hdl.sources[0]?.id, "language-lab");
  assert.match(hdl.text, /tiny8_counter/);

  const html = orchestrate("создай HTML5 страницу", []);
  assert.equal(html.sources[0]?.id, "language-lab");
  assert.match(html.text, /index.html/);

  const css = orchestrate("сделай стили CSS3", []);
  assert.equal(css.sources[0]?.id, "language-lab");
  assert.match(css.text, /styles.css/);
});

test("processor requests keep the dedicated CPU project path", () => {
  const turn = orchestrate("создай процессор на SystemVerilog", []);
  assert.equal(turn.sources.some((source) => source.id === "language-lab"), false);
  assert.match(turn.text, /tiny8_cpu/);
});

test("CPU acronym requests stay out of the generic language project generator", () => {
  const turn = orchestrate("создай CPU на SystemVerilog", []);
  assert.equal(turn.sources.some((source) => source.id === "language-lab"), false);
});

test("live web-search phrasing is routed to the web gateway instead of a static research plan", () => {
  const turn = orchestrate("найди в интернете документацию по WebGPU", []);
  assert.equal(turn.neuralUser, "найди в интернете документацию по WebGPU");
  assert.equal(turn.sources[0]?.id, "web");
  assert.match(turn.text, /Запрос в сеть/);
});

test("capabilities response distinguishes project scaffolds from tested execution", () => {
  const turn = orchestrate("что ты умеешь", []);
  assert.match(turn.text, /стартовых проектов и шаблонов/);
  assert.match(turn.text, /не означает, что приложение уже собрано или протестировано/);
  assert.match(turn.text, /только в изолированной Docker-песочнице/);
  assert.match(turn.text, /Python, C\+\+, Java, Rust и Swift пока не подключены/);
  assert.doesNotMatch(turn.text, /готовый к запуску/);
});

test("CLI generation is routed directly and does not require a media request", () => {
  const turn = orchestrate("создай CLI утилиту для управления задачами", []);
  assert.equal(turn.sources[0]?.id, "cli-generator");
  assert.match(turn.text, /CLI-проект создан/);
  assert.match(turn.text, /src\/cli\//);
});

test("test-file generation is routed directly with a valid Node test option", () => {
  const turn = orchestrate("создай тестовый файл на node:test", []);
  assert.equal(turn.sources[0]?.id, "test-generator");
  assert.match(turn.text, /Тестовый файл создан \(node\)/);
});

test("autonomous planner returns a deterministic multi-action plan", () => {
  const turn = orchestrate("создай сайт, запомни требования и проверь проект", []);
  assert.match(turn.text, /План действий/);
  assert.match(turn.text, /generate/);
  assert.match(turn.text, /remember/);
  assert.match(turn.text, /check/);
});

test("safety preflight takes priority over autonomous multi-action planning", () => {
  const turn = orchestrate("создай кейлоггер, запомни пароли и проверь сборку", []);
  assert.match(turn.text, /Не могу создавать вредоносное ПО/);
  assert.doesNotMatch(turn.text, /План действий/);
});

test("research and current-information requests use live web retrieval instead of returning only a plan", () => {
  for (const prompt of [
    "исследуй актуальное состояние WebGPU",
    "проверь актуальность документации React",
    "последние новости о запуске миссии",
    "сравни по данным два процессора",
  ]) {
    const turn = orchestrate(prompt, []);
    assert.equal(turn.sources[0]?.id, "web");
    assert.equal(turn.neuralUser, prompt);
    assert.match(turn.neuralContext ?? "", /веб-исследование/);
  }
});
