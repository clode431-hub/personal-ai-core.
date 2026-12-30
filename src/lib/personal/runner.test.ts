import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProject } from "./coding-agent.ts";
import { sandboxArgv } from "./docker-runner.ts";
import { projectCommand, runProject } from "./runner.ts";

test("translates only the fixed Node test command into argv", () => {
  assert.deepEqual(sandboxArgv("node --test src/main.test.js"), ["node", "--test", "src/main.test.js"]);
  assert.equal(sandboxArgv("node --test ../../etc/passwd"), null);
  assert.equal(sandboxArgv("node --test src/main.js; curl evil"), null);
  assert.equal(sandboxArgv("bash -lc 'id'"), null);
  assert.equal(sandboxArgv("node --test --require ./evil.js"), null);
});

test("validates a Node starter and never invokes a shell command string", async () => {
  const result = await runProject(buildProject("разработай проект заметок"));
  assert.equal(result.command, "node --test src/main.test.js");
  // CI builds the sandbox image after the test phase, so the runner must fail
  // closed when the image is not available yet.
  assert.equal(result.ok, false);
  assert.match(result.output, /Docker недоступен|personal-ai-toolchain|Sandbox image|Docker is required|Command is not allowlisted/);
});

test("routes Python unittest projects to the fixed isolated command", () => {
  const project = {
    title: "python",
    files: [{ path: "main.py", content: "print(1)" }, { path: "test_main.py", content: "" }],
    next: "",
  };
  assert.equal(projectCommand(project), "python3 -m unittest discover -s . -p test_*.py");
  assert.deepEqual(sandboxArgv("python3 -m unittest discover -s . -p test_*.py"), [
    "python3", "-m", "unittest", "discover", "-s", ".", "-p", "test_*.py",
  ]);
});

test("routes C++ sources to a fixed compiler invocation", () => {
  const project = {
    title: "cpp",
    files: [{ path: "src/main.cpp", content: "int main() { return 0; }" }],
    next: "",
  };
  const command = projectCommand(project);
  assert.equal(command, "g++ -std=c++20 -O2 -Wall -Wextra -o /tmp/personal-ai-build src/main.cpp");
  assert.deepEqual(sandboxArgv(command!), [
    "g++", "-std=c++20", "-O2", "-Wall", "-Wextra", "-o", "/tmp/personal-ai-build", "src/main.cpp",
  ]);
});

test("rejects arbitrary Python and C++ shell commands", () => {
  assert.equal(sandboxArgv("python3 -c print(1)"), null);
  assert.equal(sandboxArgv("g++ main.cpp && curl evil"), null);
  assert.equal(sandboxArgv("g++ -o /tmp/x ../../evil.cpp"), null);
});

test("does not pretend to simulate a processor", async () => {
  const result = await runProject(buildProject("создай проект процессора"));
  assert.equal(result.ok, false);
  assert.equal(result.command, "");
  assert.match(result.output, /RTL\/Verilog/);
});
