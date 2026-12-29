# Server model profile — Qwen3 + llama.cpp

Status: deployment recipe; model weights are not committed to this repository.

## Model choice by available hardware

The existing Yandex Cloud VM is a small CPU-only instance: Ubuntu 24.04, 2 vCPU, about 3.86 GB RAM and no GPU. That changes the deployment choice.

| Profile | Model | Approx. Q4 file size | Intended use |
|---|---|---:|---|
| Current VM trial | Qwen3-1.7B Q4_K_M | about 1.28 GB | First local inference test, 2K context, one slot; memory and speed must be measured |
| Small fallback | Qwen3-0.6B Q4_K_M | about 0.48 GB | If 1.7B exceeds RAM or is too slow |
| Larger target | Qwen3-4B Q4_K_M | about 2.5 GB | A server with materially more RAM or GPU; not recommended on the current 3.86 GB VM |

Qwen3-1.7B is a 1.7B-parameter multilingual instruction model with 28 layers, GQA (16 query heads / 8 KV heads) and a native 32,768-token context. Its official model card declares Apache-2.0. A published GGUF Q4_K_M conversion is approximately 1.28 GB; the actual official repository artifact should be checked after download.

Qwen3-0.6B is also Apache-2.0 and its Q4_K_M GGUF conversion is approximately 0.48 GB.

Qwen3-4B has 4.0B parameters, 36 layers and a Q4_K_M artifact around 2.5 GB. That is the next quality target, not a sensible always-on choice for the current VM.

Sources:
- https://huggingface.co/Qwen/Qwen3-1.7B-GGUF
- https://huggingface.co/Qwen/Qwen3-0.6B-GGUF
- https://huggingface.co/ggml-org/Qwen3-1.7B-GGUF
- https://huggingface.co/Qwen/Qwen3-4B-GGUF
- https://github.com/QwenLM/Qwen3
- https://github.com/ggml-org/llama.cpp

Parameter count is not a quality guarantee. Benchmark Russian responses, instruction following, coding and tool use against a fixed test set before promoting a model.

## Why this is separate from the current browser engine

The existing `src/lib/ultra/engine.ts` loads a custom compact binary format. It cannot load GGUF. Do not rename a GGUF file to `core.bin` or pass it to `coreFrom()`. Keep the compact on-device model as a fallback; run Qwen3 as a separate server inference process.

## Download the current-VM model

Install the Hugging Face CLI on the server, then run the repository helper:

```sh
python3 -m pip install -U huggingface_hub
MODEL_DIR=/opt/personal-ai/models/qwen3-1.7b sh scripts/models/download-qwen3-1.7b.sh
```

The helper downloads only files matching Q4_K_M from the official Qwen repository and prints the resulting SHA-256. Record that hash in the private deployment inventory. Do not copy a checksum from an unrelated mirror and do not commit model weights to Git.

## Build llama.cpp

Follow the upstream build instructions for the actual CPU/GPU available on the VM:
https://github.com/ggml-org/llama.cpp

The binary used below must be `llama-server` and support the Qwen3 GGUF architecture.

## Start with conservative memory settings

```sh
MODEL_PATH=/opt/personal-ai/models/qwen3-1.7b/Qwen3-1.7B-Q4_K_M.gguf \
LLAMA_CTX_SIZE=2048 \
LLAMA_PARALLEL=1 \
LLAMA_PORT=8081 \
sh scripts/models/run-llama-server.sh
```

If the downloaded filename differs, use the exact path printed by the download helper. The launcher defaults to loopback (`127.0.0.1`), a 2K context, one parallel slot and reduced batch sizes. It does not expose the inference server publicly.

Health check:

```sh
curl --fail http://127.0.0.1:8081/health
```

Chat completion smoke test:

```sh
curl --fail http://127.0.0.1:8081/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "qwen3-1.7b",
    "messages": [
      {"role": "system", "content": "Отвечай по-русски. Если не знаешь — скажи."},
      {"role": "user", "content": "Кратко объясни, что такое attention в Transformer."}
    ],
    "temperature": 0.6,
    "max_tokens": 128,
    "stream": false
  }'
```

If `LLAMA_API_KEY` is set when launching the server, add `-H "Authorization: Bearer $LLAMA_API_KEY"` to the request. Never put this key in browser code or a `VITE_` variable.

## Memory and performance checks

The GGUF file size is not peak RAM. Runtime memory also includes the KV cache, compute buffers, server process, OS and concurrent requests. Start at 2K context and one parallel slot. Measure peak resident memory, CPU use, time-to-first-token and tokens/second during real requests. If the process is killed, reduce context and batch sizes or use the 0.6B fallback. Do not increase context until there is memory headroom.

The current VM's 2 vCPU may make generation slow even when the model fits. It is a backend and small-model test machine, not a training server.

## Security and application integration

The inference server binds to `127.0.0.1` by default. Do not expose port 8081 directly to the public internet. If remote access is required, use a TLS reverse proxy, authentication, rate limiting and request-size limits. Set `LLAMA_API_KEY` to enable llama.cpp API-key checking.

The app should call a same-origin authenticated server endpoint, not the llama.cpp port from the browser. The application server should:
1. authenticate the user;
2. validate message count, role and text length;
3. apply a per-user rate limit;
4. forward to `http://127.0.0.1:8081/v1/chat/completions`;
5. cap `max_tokens` and context;
6. redact secrets from logs;
7. return normalized assistant text and model/provider metadata.

The Studio chat now has an authenticated server-side integration path through `src/lib/personal/model-gateway.ts`. For the integration to answer with this model, configure the application server environment:

```sh
LLAMA_SERVER_URL=http://127.0.0.1:8081
LLAMA_MODEL=qwen3-1.7b
LLAMA_API_KEY=<same secret passed to llama-server, if enabled>
LLAMA_MAX_TOKENS=16384
LLAMA_TIMEOUT_MS=240000
LLAMA_CODE_TEMPERATURE=0.15
LLAMA_CODE_TOP_P=0.92
LLAMA_CODE_MIN_P=0.05
LLAMA_CODE_REPEAT_PENALTY=1.04
LLAMA_CODE_SEED=-1
```

Keep these variables server-only (never prefix them with `VITE_`). If the application server and llama.cpp run on different machines, use a private network address reachable only by the application server and protect the connection; do not expose the inference port publicly. The gateway currently uses non-streaming chat completions. It accepts up to 64 history messages (32K characters each) and 64K characters of memory context. Generation limits are configurable through `LLAMA_MAX_TOKENS` (default 16384; accepted range 256–131072) and `LLAMA_TIMEOUT_MS` (default 240000; accepted range 5000–300000). Each specialist role (`CHAT`, `CODE`, `RESEARCH`, `HARDWARE`) also accepts server-only overrides for `TEMPERATURE` (0–2), `TOP_P` (0–1), `MIN_P` (0–1), `FREQUENCY_PENALTY` (-2–2), `PRESENCE_PENALTY` (-2–2), `REPEAT_PENALTY` (0.1–2), `MAX_TOKENS` (256–131072) and `SEED` (-1 for random, or 0–2147483647 for reproducible generation). For example, `LLAMA_CODE_MIN_P=0.05` and `LLAMA_CODE_SEED=42`. The gateway passes `min_p` to llama.cpp and only sends `seed` when it is non-negative. These are request safeguards, not the model's native context window: configure llama.cpp `--ctx-size` and available memory separately. The compact on-device engine remains the fallback when the sidecar is unavailable. Streaming, cancellation propagation and durable per-user rate limiting remain follow-up engineering work.

## Fine-tuning path

Do not train the 1.7B or 4B foundation model on the current iPhone or CPU-only VM. First establish a measured inference baseline. For future adaptation:
- keep the foundation model immutable;
- create a reviewed instruction dataset with train/validation/test splits;
- use LoRA/QLoRA with a compatible framework and GPU;
- evaluate the adapter against a fixed held-out suite;
- preserve rollback and the base model checksum.

Training on unreviewed chat history is disabled by design. A lower training loss is not sufficient evidence of improved answers.


## Real web search

The Studio search path uses an authenticated server function in `src/lib/personal/web-search.ts`. It expects a SearXNG-compatible JSON endpoint and never sends the search request directly from browser code.

Configure the application server with a private or trusted SearXNG instance:

```sh
SEARCH_URL=https://search.example.org/search
```

The server appends `format=json` and the user query, validates result URLs as HTTP(S), limits the request to 20 seconds and the response to 2 MB, and returns a small set of title/URL/snippet results. The endpoint must have JSON format enabled in its SearXNG settings. Replace the example hostname with the actual instance you control; no search provider is bundled or provisioned automatically.

A successful web-search request currently returns source links and snippets to the chat. It does not yet crawl full pages, extract PDFs, cross-check claims across sources, or run a multi-step research agent. Those are subsequent capabilities. If `SEARCH_URL` is absent or the search service is unavailable, the UI falls back to the existing on-device/library response and must not claim that a live search succeeded.
