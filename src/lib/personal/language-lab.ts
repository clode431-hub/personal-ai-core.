import type { Project } from "./coding-agent.ts";

export type Language =
  | "python" | "c" | "cpp" | "java" | "kotlin" | "rust" | "go" | "php" | "ruby"
  | "csharp" | "swift" | "objective-c" | "typescript" | "javascript" | "sql"
  | "dart" | "lua" | "perl" | "zig" | "scala" | "elixir" | "haskell" | "powershell" | "bash" | "systemverilog" | "html" | "css" | "r" | "matlab" | "solidity" | "assembly";

export function detectLanguage(text: string): Language | null {
  const q = text.toLowerCase();
  if (/objective[- ]?c|обджектив[- ]?си/.test(q)) return "objective-c";
  if (/\\bhtml5?\\b|веб[- ]?страниц|html[- ]?страниц/.test(q)) return "html";
  if (/\\bcss3?\\b|каскадн.*таблиц|стил.*css/.test(q)) return "css";
  if (/c\+\+|\bcpp\b|си плюс/.test(q)) return "cpp";
  if (/typescript|\bts\b|тайпскрипт/.test(q)) return "typescript";
  if (/javascript|\bjs\b|джаваскрипт/.test(q)) return "javascript";
  if (/\bpython\b|питон/.test(q)) return "python";
  if (/matlab|octave/.test(q)) return "matlab";
  if (/solidity|ethereum|smart contract/.test(q)) return "solidity";
  if (/\bassembly\b|ассемблер|\basm\b/.test(q)) return "assembly";
  if (/systemverilog|system verilog|\bverilog\b/.test(q)) return "systemverilog";
  if (/\bbash\b|shell script|скрипт оболочки/.test(q)) return "bash";
  if (/(^|[^a-z])r([^a-z]|$)|rstudio|язык r|на r для статистик/.test(q)) return "r";
  if (/\bkotlin\b|котлин/.test(q)) return "kotlin";
  if (/\bjava\b|джава/.test(q)) return "java";
  if (/\brust\b|раст/.test(q)) return "rust";
  if (/\bgolang\b|\bgo\b|голанг/.test(q)) return "go";
  if (/\bphp\b/.test(q)) return "php";
  if (/\bruby\b|руби/.test(q)) return "ruby";
  if (/c#|csharp|си шарп/.test(q)) return "csharp";
  if (/\bswift\b|свифт/.test(q)) return "swift";
  if (/\bsql\b|postgres|sqlite/.test(q)) return "sql";
  if (/\bdart\b|flutter/.test(q)) return "dart";
  if (/\blua\b/.test(q)) return "lua";
  if (/\bperl\b/.test(q)) return "perl";
  if (/\bzig\b/.test(q)) return "zig";
  if (/\bscala\b/.test(q)) return "scala";
  if (/\belixir\b|phoenix/.test(q)) return "elixir";
  if (/\bhaskell\b/.test(q)) return "haskell";
  if (/powershell|\bpwsh\b/.test(q)) return "powershell";
  if (/\bc\b|язык c|си язык/.test(q)) return "c";
  if (/игр/.test(q)) return "javascript";
  return null;
}

function project(title: string, files: Project["files"], next: string): Project {
  return { title, files, next };
}

export function buildLanguageProject(text: string): Project | null {
  const language = detectLanguage(text);
  if (!language) return null;
  if (language === "python") return project("python-lab", [
    { path: "main.py", content: "def ready():\n    return \"python ok\"\n" },
    { path: "test_main.py", content: "import unittest\nfrom main import ready\n\nclass Ready(unittest.TestCase):\n    def test_ready(self):\n        self.assertEqual(ready(), \"python ok\")\n" },
  ], "python3 -m unittest test_main.py");
  if (language === "c") return project("c-lab", [{ path: "main.c", content: "#include <stdio.h>\nint main(void) { puts(\"c ok\"); return 0; }\n" }], "cc -std=c17 -Wall -Wextra -Wpedantic -o app main.c && ./app");
  if (language === "cpp") return project("cpp-lab", [{ path: "main.cpp", content: "#include <iostream>\nint main() { std::cout << \"cpp ok\\n\"; }\n" }], "c++ -std=c++20 -Wall -Wextra -Wpedantic -o app main.cpp && ./app");
  if (language === "java") return project("java-lab", [{ path: "Main.java", content: "public class Main { public static void main(String[] args) { System.out.println(\"java ok\"); } }\n" }], "javac Main.java && java Main");
  if (language === "kotlin") return project("kotlin-lab", [{ path: "Main.kt", content: "fun main() { println(\"kotlin ok\") }\n" }], "kotlinc Main.kt -include-runtime -d app.jar && java -jar app.jar");
  if (language === "rust") return project("rust-lab", [{ path: "main.rs", content: "fn main() { println!(\"rust ok\"); }\n" }], "rustc main.rs -o app && ./app");
  if (language === "go") return project("go-lab", [{ path: "main.go", content: "package main\nimport \"fmt\"\nfunc main() { fmt.Println(\"go ok\") }\n" }], "go run main.go");
  if (language === "php") return project("php-lab", [{ path: "main.php", content: "<?php echo \"php ok\\n\";\n" }], "php main.php");
  if (language === "ruby") return project("ruby-lab", [{ path: "main.rb", content: "puts \"ruby ok\"\n" }], "ruby main.rb");
  if (language === "csharp") return project("csharp-lab", [{ path: "Program.cs", content: "Console.WriteLine(\"csharp ok\");\n" }], "dotnet run");
  if (language === "swift") return project("swift-lab", [{ path: "main.swift", content: "print(\"swift ok\")\n" }], "swiftc main.swift -o app && ./app");
  if (language === "objective-c") return project("objective-c-lab", [{ path: "main.m", content: "#import <Foundation/Foundation.h>\nint main(void) { @autoreleasepool { NSLog(@\"objective-c ok\"); } return 0; }\n" }], "clang -fobjc-arc -framework Foundation main.m -o app && ./app");
  if (language === "dart") return project("dart-lab", [{ path: "bin/main.dart", content: "void main() { print('dart ok'); }\n" }], "dart run bin/main.dart");
  if (language === "lua") return project("lua-lab", [{ path: "main.lua", content: "print('lua ok')\n" }], "lua main.lua");
  if (language === "perl") return project("perl-lab", [{ path: "main.pl", content: "use strict;\nuse warnings;\nprint \"perl ok\\n\";\n" }], "perl main.pl");
  if (language === "zig") return project("zig-lab", [{ path: "main.zig", content: 'const std = @import("std");\npub fn main() void { std.debug.print("zig ok\\n", .{}); }\n' }], "zig build-exe main.zig -O Debug -femit-bin=app && ./app");
  if (language === "scala") return project("scala-lab", [{ path: "Main.scala", content: 'object Main { def main(args: Array[String]): Unit = println("scala ok") }\n' }], "scala Main.scala");
  if (language === "elixir") return project("elixir-lab", [{ path: "main.exs", content: 'IO.puts("elixir ok")\n' }], "elixir main.exs");
  if (language === "haskell") return project("haskell-lab", [{ path: "Main.hs", content: 'main :: IO ()\nmain = putStrLn "haskell ok"\n' }], "runghc Main.hs");
  if (language === "powershell") return project("powershell-lab", [{ path: "main.ps1", content: 'Write-Output "powershell ok"\n' }], "pwsh -NoProfile -File main.ps1");
  if (language === "bash") return project("bash-lab", [
    { path: "main.sh", content: `#!/usr/bin/env bash
set -Eeuo pipefail
main() { printf "%s\\n" "bash ok"; }
main "$@"
` },
    { path: "README.md", content: `# Bash lab\n\nRun with Bash 5+: bash main.sh\n` },
  ], "bash -n main.sh && bash main.sh");
  if (language === "html") return project("html-lab", [
    { path: "index.html", content: `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>PERSONAL AI CORE Web Project</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <main class="container">
    <h1>Проект готов к разработке</h1>
    <p>HTML5 starter page.</p>
    <button id="action" type="button">Проверить JavaScript</button>
    <output id="result" aria-live="polite"></output>
  </main>
  <script type="module" src="app.js"></script>
</body>
</html>
` },
    { path: "styles.css", content: `:root { color-scheme: light dark; font-family: system-ui, sans-serif; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; }
.container { width: min(42rem, calc(100% - 2rem)); padding: 2rem; border: 1px solid currentColor; border-radius: 1rem; }
button { padding: .7rem 1rem; cursor: pointer; }
` },
    { path: "app.js", content: `const button = document.querySelector("#action");
const result = document.querySelector("#result");
button?.addEventListener("click", () => {
  if (result) result.textContent = "JavaScript подключён";
});
` },
    { path: "README.md", content: "# HTML5 lab\\n\\nOpen index.html in a modern browser. No build step is required.\\n" },
  ], "Открой index.html в современном браузере; отдельная сборка не требуется.");
  if (language === "css") return project("css-lab", [
    { path: "index.html", content: `<!doctype html>
<html lang="ru">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>CSS lab</title><link rel="stylesheet" href="styles.css"></head>
<body><main class="card"><h1>CSS starter</h1><p>Responsive layout baseline.</p></main></body>
</html>
` },
    { path: "styles.css", content: `:root { font-family: system-ui, sans-serif; color: #172033; background: #eef2f8; }
* { box-sizing: border-box; }
body { min-height: 100vh; margin: 0; display: grid; place-items: center; padding: 1rem; }
.card { width: min(36rem, 100%); padding: 2rem; border-radius: 1rem; background: white; box-shadow: 0 1rem 3rem #17203318; }
` },
  ], "Открой index.html в браузере и проверь адаптивность на мобильной и десктопной ширине.");
  if (language === "systemverilog") return project("systemverilog-lab", [
    { path: "rtl/tiny8_counter.sv", content: `module tiny8_counter(input logic clk, input logic rst_n, output logic [7:0] count);
always_ff @(posedge clk or negedge rst_n) begin
  if (!rst_n) count <= 8'h00;
  else count <= count + 8'h01;
end
endmodule
` },
    { path: "sim/tiny8_counter_tb.sv", content: `module tiny8_counter_tb;
logic clk = 0; logic rst_n = 0; logic [7:0] count;
always #5 clk = ~clk;
tiny8_counter dut(.clk(clk), .rst_n(rst_n), .count(count));
initial begin
  #12; rst_n = 1; #20; if (count !== 8'h03) $fatal(1, "counter mismatch: %0d", count);
  $display("systemverilog ok"); $finish;
end
endmodule
` },
  ], "iverilog -g2012 -s tiny8_counter_tb -o sim/tiny8.out rtl/tiny8_counter.sv sim/tiny8_counter_tb.sv && vvp sim/tiny8.out");
  if (language === "r") return project("r-lab", [{ path: "main.R", content: 'ready <- function() "r ok"\nstopifnot(ready() == "r ok")\n' }], "Rscript main.R");
  if (language === "matlab") return project("matlab-lab", [{ path: "main.m", content: 'function main()\n    disp("matlab ok");\nend\nmain();\n' }], "matlab -batch main");
  if (language === "solidity") return project("solidity-lab", [
    { path: "src/Hello.sol", content: '// SPDX-License-Identifier: MIT\npragma solidity ^0.8.24;\ncontract Hello { function message() external pure returns (string memory) { return "solidity ok"; } }\n' },
    { path: "README.md", content: "# Solidity lab\n\nCompile with a pinned solc 0.8.24 toolchain. Do not deploy without tests and a security review.\n" },
  ], "solc --version && solc --bin src/Hello.sol");
  if (language === "assembly") return project("assembly-lab", [
    { path: "main.asm", content: "; x86-64 NASM, Linux syscall ABI\nsection .data\n msg db 'assembly ok', 10\n len equ $ - msg\nsection .text\n global _start\n_start:\n mov rax, 1\n mov rdi, 1\n mov rsi, msg\n mov rdx, len\n syscall\n mov rax, 60\n xor rdi, rdi\n syscall\n" },
  ], "nasm -felf64 main.asm -o main.o && ld main.o -o app && ./app");
  if (language === "sql") return project("sql-lab", [{ path: "schema.sql", content: "create table notes (id integer primary key, text text);\n" }], "SQL здесь не исполняется: требуется отдельная временная тестовая БД.");
  if (language === "typescript") return project("ts-lab", [
    { path: "src/main.ts", content: 'export function ready() { return "ts ok"; }\n' },
    { path: "src/main.test.ts", content: 'import assert from "node:assert/strict";\nimport test from "node:test";\nimport { ready } from "./main.ts";\ntest("ready", () => assert.equal(ready(), "ts ok"));\n' },
  ], "node --experimental-strip-types --test src/main.test.ts");
  return project("js-lab", [
    { path: "src/main.js", content: 'export function ready() { return "js ok"; }\n' },
    { path: "src/main.test.js", content: 'import assert from "node:assert/strict";\nimport test from "node:test";\nimport { ready } from "./main.js";\ntest("ready", () => assert.equal(ready(), "js ok"));\n' },
  ], "node --test src/main.test.js");
}
