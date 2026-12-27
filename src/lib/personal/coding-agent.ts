export type ProjectFile = { path: string; content: string };

export type Project = {
  title: string;
  files: ProjectFile[];
  next: string;
};

export function wantsProject(text: string): boolean {
  return /(разработай|создай проект|собери проект|напиши проект|свою ос|процессор)/i.test(text);
}

function slug(text: string): string {
  const words = text.toLowerCase().replace(/[^a-zа-я0-9\s]/gi, " ").split(/\s+/).filter(Boolean);
  return (words.slice(0, 3).join("-") || "project").slice(0, 40);
}

function hardware(title: string): ProjectFile[] {
  return [
    {
      path: "rtl/alu.v",
      content: "module alu(input [7:0] a, input [7:0] b, input [1:0] op, output reg [7:0] y);\n  always @* begin\n    case (op)\n      2'b00: y = a + b;\n      2'b01: y = a - b;\n      2'b10: y = a & b;\n      default: y = a | b;\n    endcase\n  end\nendmodule\n",
    },
    {
      path: "sim/alu_tb.v",
      content: "module alu_tb;\n  reg [7:0] a, b; reg [1:0] op; wire [7:0] y;\n  alu dut(a, b, op, y);\n  initial begin\n    a = 8'd3; b = 8'd4; op = 2'b00; #1;\n    if (y !== 8'd7) $fatal(1, \"add failed\");\n    $display(\"alu ok\"); $finish;\n  end\nendmodule\n",
    },
    {
      path: "README.md",
      content: `# ${title}\n\nЭто проект арифметики на Verilog, не готовый чип.\nСимуляция: \`iverilog -g2012 sim/alu_tb.v rtl/alu.v && vvp a.out\`.\nКремний делает фабрика. Здесь только код и проверка.\n",
    },
  ];
}

function software(title: string): ProjectFile[] {
  return [
    {
      path: "src/main.js",
      content: "export function run(input) {\n  return String(input ?? \"\").trim();\n}\n",
    },
    {
      path: "src/main.test.js",
      content: "import assert from \"node:assert/strict\";\nimport test from \"node:test\";\nimport { run } from \"./main.js\";\n\ntest(\"trims input\", () => {\n  assert.equal(run(\"  hi  \"), \"hi\");\n});\n",
    },
    {
      path: "README.md",
      content: `# ${title}\n\nРабочий каркас. Проверка: \`node --test src/main.test.js\`.\nЭто не готовая Windows и не Android. Свою систему наращивают от такого ядра.\n",
    },
  ];
}

export function buildProject(text: string): Project {
  const hardwareLike = /процессор|чип|verilog|fpga|rtl/i.test(text);
  const title = slug(text);
  return {
    title,
    files: hardwareLike ? hardware(title) : software(title),
    next: hardwareLike
      ? "Дальше: регистры, память команд, симуляция. Фабрика не входит."
      : "Дальше: добавить модули, прогнать тесты, собрать. Систему целиком это не выдаёт.",
  };
}

export function formatProject(project: Project): string {
  const files = project.files
    .map((file) => ````${file.path}\n${file.content.trim()}\n````)
    .join("\n\n");
  return `Проект ${project.title}\n\n${files}\n\n${project.next}`;
}
