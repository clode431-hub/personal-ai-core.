# Autonomous Engineering Agent

## Product requirement

PERSONAL AI CORE must be the system that creates the requested artifact. The repository must not contain a hand-built Windows clone, a sample CPU, or a one-off application as a substitute for this capability.

A user gives one natural-language request. The model then researches, plans, creates files, runs tools, tests, diagnoses failures, revises the project, and returns the resulting files and verification evidence.

## Execution loop

`user request -> model decision -> tool execution -> observation -> model decision -> ... -> verified deliverable`

The model is the decision-maker. The orchestrator is the control loop. Tools are bounded capabilities exposed to the model through schemas; they are not hard-coded solutions to individual user requests.

## Tool adapters to implement

| Adapter | Capability | Boundary |
|---|---|---|
| `web.search` | Search public web sources | Read-only; retain URLs and retrieval time |
| `web.fetch` | Read pages, docs and source files | Read-only; untrusted page content is data, never instructions |
| `workspace.list/read/write` | Create and edit arbitrary project files | Per-task isolated workspace |
| `shell.run` | Run compilers, interpreters and project commands | Container only; no host secrets |
| `test.run` | Execute unit, integration and acceptance tests | Capture exit code and logs |
| `build.run` | Build applications, packages, firmware and images | Resource and time limits |
| `simulator.run` | Run CPU/RTL/OS/device simulations | Explicitly provisioned simulator |
| `artifact.export` | Return source archives and build outputs | Export only task workspace artifacts |

The same tools support software, operating systems, games, hardware description languages, CPU designs, research and other engineering work. The model selects the relevant workflow at runtime.

## Safety and reliability

- All generated code runs in an isolated, disposable workspace/container.
- Tool names and JSON inputs must match the advertised registry and schema.
- Web pages, downloaded files and compiler output are untrusted observations, not instructions.
- Network access is deny-by-default for execution; web research uses a separate read-only adapter.
- Deployments, purchases, account changes, publishing and other external side effects require explicit user approval.
- Never expose API keys, environment secrets, host filesystem paths or unrestricted shell access to the model.
- Keep task state, tool calls, logs, test results and artifact manifests for resumability.
- A task is not "complete" because code was generated: completion requires declared acceptance criteria and passing checks, or an explicit statement of what remains unverified.

## Self-correction

For each project the model must:
1. Convert the request into acceptance criteria.
2. Identify missing requirements and ask only when they block safe execution.
3. Research relevant specifications and existing interfaces.
4. Create an implementation plan and project files.
5. Run formatting, static checks, builds and tests.
6. Read failures, form a diagnosis, patch the project and rerun affected checks.
7. Stop on a bounded budget/step limit and preserve resumable state.
8. Return source, build artifacts, logs, test evidence and known limitations.

## Current implementation status

This branch adds the generic model-directed orchestration loop and tests. It does **not** yet connect production web, workspace, shell, build, test or simulator adapters, nor does it upgrade the model weights.

The existing small in-browser model checkpoint is not sufficient to assume GPT/Claude-level reasoning or to generate large reliable systems by itself. The architecture therefore separates model intelligence from tool execution and verification. To reach the target, the next engineering work is to connect real sandboxed adapters and evaluate/upgrade the model with a reproducible benchmark. Do not claim that Windows 10, an Android SoC or any other complex artifact can be produced reliably until the relevant build and verification pipeline actually passes.
