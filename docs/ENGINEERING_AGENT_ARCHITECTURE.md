# PERSONAL AI CORE — Engineering Agent Target Architecture

## Product contract
The user describes an outcome in natural language. The system turns it into a reproducible engineering workflow: clarify blocking constraints, research current specifications, create a workspace, generate source files, run suitable tools, repair failures, and report verified artifacts. A generated answer or file listing is not proof of a working product.

The system has two separate planes:
- Intelligence plane: dialogue, task classification, planning, retrieval, memory, source-grounded research and design review.
- Execution plane: isolated workspaces, language/toolchain adapters, build/test/simulation, artifact packaging, logs and provenance.

The iPhone client is a control surface. Heavy compilation, OS builds, RTL simulation and model training belong on a server/worker.

## Required capabilities
1. Conversation: multilingual dialogue, context-aware follow-up, explicit uncertainty and user-controlled memory.
2. Internet research: query planning, SearXNG-compatible search, page retrieval, source extraction, dates, citation mapping and conflict detection.
3. Software engineering: requirements, architecture, repository inspection, code generation, tests, static analysis, builds, dependency checks, repair loop and artifacts.
4. Operating-system engineering: bootable educational kernel first; then memory management, interrupts, scheduler, virtual memory, drivers, filesystem, userspace, networking and graphics. Windows 10 compatibility is a separate, very large target.
5. Hardware engineering: specification, ISA/microarchitecture, synthesizable RTL, testbench, simulation, lint, synthesis, timing analysis, FPGA target and only then physical-design/fabrication handoff. Android compatibility requires a defined CPU/SoC platform, peripherals, firmware, drivers and Android BSP.
6. Verification: every claim tagged planned, generated, executed, passed, failed or blocked. Never mark a build/test passed without a successful tool result and retained logs.

## Execution lifecycle
INTAKE -> REQUIREMENTS -> RESEARCH -> DESIGN -> IMPLEMENT -> VERIFY -> REPAIR -> PACKAGE -> REPORT
Each phase emits structured data and durable files. Failed verification returns to DESIGN or IMPLEMENT. Retry count and resource budgets are mandatory.

## Tool adapters
- Web: configured SearXNG endpoint; later add page fetch/readability and source metadata.
- Software: Node, Python, TypeScript, C/C++ and Rust toolchains as installed.
- OS: cross-compiler, assembler, linker, GRUB and QEMU.
- Hardware: Verilator or Icarus Verilog, Yosys, FPGA vendor tools only when installed/licensed.
- Packaging: deterministic archive with manifest, checksums, logs and build metadata.

No arbitrary shell execution from model text. The model emits typed tool requests; policy validates executable, arguments, working directory, network access, resource limits and user approval for destructive/external side effects. Run untrusted builds in disposable containers/VMs without host secrets.

## Model strategy and constraints
The long-term target may use a fully self-trained model, but a small custom model trained on a low-memory CPU host cannot be represented as equivalent to frontier assistants. Keep the model interface independent from execution tools. Do not silently import third-party pretrained weights or call hosted AI APIs when the project contract forbids them.
The web-search provider is infrastructure, not an AI API. Complete network independence and live internet research are mutually exclusive operating modes; expose this as an explicit setting.

## Milestones and acceptance gates
### M0 — honest baseline
- Distinguish implemented code from aspirational capabilities.
- Keep the existing model checkpoint and production branch untouched.
- Tests cover routing, workspace path policy, command policy and artifact manifest.
### M1 — research that actually searches
- SEARCH_URL configured and health-checked.
- Search results include title, canonical URL, snippet and provider metadata.
- Page retrieval and citations are connected to the user-facing research flow.
- If unavailable, return a configuration error, never simulated results.
### M2 — isolated software builder
- Requirements and project plan stored as structured objects.
- Workspace supports file create/update/read/diff.
- Container runner uses allow-listed commands and resource/time limits.
- Tests, lint and build results captured with exit code and logs.
- ZIP artifact contains source, manifest and verification report.
### M3 — hardware lab
- Replace fixed toy-only path with architecture-specific project templates.
- CPU design includes ISA specification, RTL, testbench, directed/random tests, reference model and synthesis constraints.
- CI runs simulation and lint where toolchains are available.
- FPGA synthesis is reported separately from silicon fabrication.
### M4 — OS lab
- Produce a bootable x86_64 educational kernel under QEMU with linker script, boot protocol, serial logging and reproducible build.
- Add memory, interrupts, scheduler, filesystem and drivers incrementally.
- Never describe the result as Windows 10 or Windows-compatible without demonstrated compatibility tests.
### M5 — research + engineering orchestration
- One natural-language request can invoke research, coding, tool execution, repair and packaging.
- Long jobs are asynchronous, resumable and observable from iPhone.
- Final report links every artifact and verification log.

## Non-negotiable quality rules
- No fabricated citations, test results, hardware specifications or completion claims.
- No overwriting the main branch, checkpoints, production app or existing IPA without explicit approval.
- Keep generated projects separate from the PERSONAL AI CORE application source.
- Every tool call has a typed schema, permission policy, timeout, output cap and audit record.