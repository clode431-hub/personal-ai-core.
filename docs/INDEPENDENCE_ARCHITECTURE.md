# PERSONAL AI CORE: architecture independence contract

## 1. Product invariant

PERSONAL AI CORE is an independently operable AI product. Its core reasoning and user data must not depend on third-party hosted AI APIs or on another vendor's account, quota, pricing, availability, or policy.

The project must never silently route prompts, memory, source code, files, or conversation history to OpenAI, Anthropic, Google, Groq, or another hosted model provider.

## 2. Allowed and disallowed dependencies

### Allowed

- Open model weights that can be downloaded, verified, stored and run under the project's control, subject to their individual licenses.
- Local inference runtimes such as llama.cpp. Ollama may be offered as an optional local runtime adapter, not as a required cloud service.
- Ordinary software libraries, operating-system services and build tools.
- An operator-owned server or private network endpoint running the project's selected model.
- Optional network access for updates, documentation and research. Core chat and memory must continue to work offline after required assets are installed.

### Disallowed as core dependencies

- Hosted third-party AI inference APIs.
- Provider API keys required for normal chat, reasoning, coding or memory.
- Silent cloud fallback when a local model is unavailable.
- Vendor-specific accounts or subscriptions required to start the core product.

## 3. Required runtime architecture

1. **Core orchestrator** owns task routing, policies, tool selection and execution flow.
2. **Inference adapter** exposes one stable internal contract and supports a project-controlled local runtime.
3. **Model registry** records model identifier, source, license, checksum, quantization, context size and required resources.
4. **Memory store** remains under operator control and is not transmitted to model vendors.
5. **Tool executor** runs permitted tools within explicit isolation and resource limits.
6. **Client applications** for web and iPhone connect to the operator's own Core service.
7. **Offline mode** disables network-dependent capabilities without disabling local inference, local memory or local tools.

A separately hosted inference process is acceptable when it is operated by the project owner. It is an infrastructure boundary, not a third-party AI dependency. A model endpoint must be explicitly configured; the application must not substitute a hosted provider.

## 4. Failure behaviour

- If no local model is configured or reachable, report that the model is unavailable.
- Never silently switch to a third-party model.
- Never describe heuristic code, templates, routing rules or a small experimental engine as a trained foundation model.
- Health checks must distinguish application availability from actual model readiness. Model readiness requires a successful inference probe.
- Network research, updates and optional integrations must be separately permissioned and clearly identified.

## 5. Current implementation status

This contract describes the target architecture, not a claim that every component is already implemented.

Known current state:
- The model ensemble registry contains `local` and `ollama` adapters; the Groq entry was removed.
- The authenticated model gateway uses `LLAMA_SERVER_URL` and expects an OpenAI-compatible local/self-hosted inference endpoint.
- Ollama is an optional local runtime, not a hosted AI API, but the project must not require it when the direct local adapter is available.
- The repository README states that verified foundation-model weights and tokenizer for the experimental ULTRA core are not currently present in Git.
- The Piper voice engine is a replaceable local subsystem, not the reasoning core.
- A configured endpoint alone does not prove that model weights are owned, local, available offline or correctly licensed. Deployment must record provenance and verify checksums.

## 6. Acceptance criteria

A release may be called independently operable only when all of the following are demonstrated:

- A documented model can be installed from a pinned, license-reviewed source and its checksum verified.
- Inference runs on project-controlled hardware or a project-controlled private server.
- Core chat, memory and local tools work with external network access disabled.
- No third-party AI API credentials are required.
- Disabling or blocking all third-party AI provider domains does not break core inference.
- Model-unavailable conditions fail clearly and do not trigger cloud fallback.
- Tests verify provider allowlisting and reject unapproved hosted endpoints.
- The exact model, runtime, hardware profile and offline test results are published with the release.

Until these checks pass, describe the system as **designed for independent operation**, not as fully autonomous or fully self-contained.
