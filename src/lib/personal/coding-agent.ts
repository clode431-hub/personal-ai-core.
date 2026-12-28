export type ProjectFile = { path: string; content: string };

export type Project = {
  title: string;
  files: ProjectFile[];
  next: string;
};

export function wantsProject(text: string): boolean {
  return /(разработай|создай проект|собери проект|напиши проект|свою ос|процессор|операционн(?:ую|ая) систем|ядро linux|драйвер)/i.test(text);
}

function slug(text: string): string {
  const words = text.toLowerCase().replace(/[^a-zа-я0-9\s]/gi, " ").split(/\s+/).filter(Boolean);
  return (words.slice(0, 3).join("-") || "project").slice(0, 40);
}

function cpuProject(title: string): ProjectFile[] {
  return [
    {
      path: "rtl/tiny8_cpu.sv",
      content: `// Educational 8-bit multi-cycle CPU. Not a production processor.
module tiny8_cpu (
  input logic clk, input logic reset,
  output logic halted, output logic [7:0] debug_acc
);
  logic [7:0] pc, acc, instr;
  logic [7:0] rom [0:15];
  logic [1:0] state;
  logic [7:0] operand;
  localparam logic [1:0] FETCH = 2'd0, DECODE = 2'd1, EXECUTE = 2'd2, STOP = 2'd3;
  localparam logic [3:0] LDI=4'h1, ADD=4'h2, SUB=4'h3, JMP=4'h4, JZ=4'h5, HLT=4'hf;

  initial begin
    rom[0] = 8'h15; // LDI 5
    rom[1] = 8'h23; // ADD 3
    rom[2] = 8'hf0; // HLT
    for (int i=3; i<16; i++) rom[i] = 8'hf0;
  end

  assign debug_acc = acc;
  assign halted = (state == STOP);

  always_ff @(posedge clk) begin
    if (reset) begin pc <= 0; acc <= 0; instr <= 0; operand <= 0; state <= FETCH; end
    else case (state)
      FETCH: begin instr <= rom[pc[3:0]]; pc <= pc + 1'b1; state <= DECODE; end
      DECODE: begin operand <= {4'b0, instr[3:0]}; state <= EXECUTE; end
      EXECUTE: begin
        case (instr[7:4])
          LDI: acc <= operand;
          ADD: acc <= acc + operand;
          SUB: acc <= acc - operand;
          JMP: pc <= operand;
          JZ: if (acc == 0) pc <= operand;
          HLT: state <= STOP;
          default: acc <= acc;
        endcase
        if (instr[7:4] != HLT) state <= FETCH;
      end
      default: state <= STOP;
    endcase
  end
endmodule
`,
    },
    {
      path: "sim/tiny8_cpu_tb.sv",
      content: `module tiny8_cpu_tb;
  logic clk=0, reset=1;
  logic halted;
  logic [7:0] debug_acc;
  tiny8_cpu dut(.clk(clk), .reset(reset), .halted(halted), .debug_acc(debug_acc));
  always #5 clk = ~clk;
  initial begin
    repeat (2) @(posedge clk);
    reset = 0;
    repeat (20) @(posedge clk);
    if (!halted) $fatal(1, "CPU did not halt");
    if (debug_acc !== 8'd8) $fatal(1, "Expected ACC=8, got %0d", debug_acc);
    $display("PASS: tiny8 CPU ACC=%0d", debug_acc);
    $finish;
  end
endmodule
`,
    },
    {
      path: "README.md",
      content: [
        "# " + title,
        "",
        "Educational 8-bit multi-cycle CPU implemented in SystemVerilog.",
        "",
        "## Instruction set",
        "",
        "- LDI n: load immediate into accumulator",
        "- ADD n: add immediate",
        "- SUB n: subtract immediate",
        "- JMP n: absolute jump",
        "- JZ n: jump if accumulator is zero",
        "- HLT: halt",
        "",
        "## Simulate",
        "",
        "iverilog -g2012 -s tiny8_cpu_tb -o sim/tiny8.out rtl/tiny8_cpu.sv sim/tiny8_cpu_tb.sv",
        "vvp sim/tiny8.out",
        "",
        "This is a small educational CPU design, not an ARM-compatible or Android-ready chip. It requires simulation and synthesis validation before any FPGA deployment. Physical silicon fabrication is a separate manufacturing process.",
      ].join("\n"),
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
      content: "# " + title + "\n\nРабочий стартовый каркас. Проверка: node --test src/main.test.js.\n",
    },
  ];
}

export function buildProject(text: string): Project {
  const hardwareLike = /процессор|чип|verilog|fpga|rtl|systemverilog/i.test(text);
  const title = slug(text);
  return {
    title,
    files: hardwareLike ? cpuProject(title) : software(title),
    next: hardwareLike
      ? "Сформирован учебный 8-битный CPU с RTL и тестбенчем. Следующие этапы: расширить ISA, добавить регистровый файл и RAM, проверить синтезируемость, выполнить симуляцию и FPGA timing analysis."
      : "Создан стартовый программный каркас с тестом. Следующие этапы: уточнить требования, реализовать модули, запустить тесты и сборку.",
  };
}

export function formatProject(project: Project): string {
  const files = project.files
    .map((file) => "```" + file.path + "\n" + file.content.trim() + "\n```")
    .join("\n\n");
  return `Проект ${project.title}\n\n${files}\n\n${project.next}`;
}
