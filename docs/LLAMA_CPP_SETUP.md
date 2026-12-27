# Server model profile — Qwen3 + llama.cpp

Status: deployment recipe; model weights are not committed to this repository.

## Selected starting model

Use the official `Qwen/Qwen3-4B-GGUF` repository and start with `Q4_K_M`.

- 4.0B parameters, 36 layers, GQA (32 query heads / 8 KV heads).
- Native context: 32,768 tokens; do not enable long context until RAM has been measured.
- Official Q4_K_M artifact is approximately 2.5 GB.
- Model card declares Apache-2.0. Keep the upstream license with any redistribution.
- Qwen3 supports thinking and non-thinking modes and multilingual instruction following.

Sources:
- https://huggingface.co/Qwen/Qwen3-4B-GGUF
- https://github.com/QwenLM/Qwen3
- https://github.com/ggml-org/llama.cpp

Qwen3-8B is the next candidate only after measuring server RAM, CPU and latency. It has about 8.2B parameters and a larger memory footprint. Do not select it solely because the parameter count is larger.

## Why this is separate from the current browser engine

The existing `src/lib/ultra/engine.ts` loads a custom compact binary format. It cannot load GGUF. Do not rename a GGUF file to `core.bin` or pass it to `coreFrom()`. Keep the compact on-device model as a fallback; run Qwen3 as a separate server inference process.

## Download the official model

Install the Hugging Face CLI on the server, then:

```sh
python3 -m pip install -U "huggingface_hub[cli]"
mkdir -p /opt/personal-ai/models/qwen3-4b
hf download Qwen/Qwen3-4B-GGUF Qwen3-4B-Q4_K_M.gguf \
  --local-dir /opt/personal-ai/models/qwen3-4b
sha256sum /opt/personal-ai/models/qwen3-4b/Qwen3-4B-Q4_K_M.gguf
```

Record the resulting SHA-256 in the deployment inventory. The checksum must be calculated from the downloaded file; do not copy a checksum from an unrelated mirror. Keep model files outside Git.

## Build llama.cpp

Follow the upstream build instructions for the actual CPU/GPU available on the VM:
https://github.com/ggml-org/llama.cpp

The binary used below must be `llama-server` and support the Qwen3 GGUF architecture.

## Start the inference server

```sh
MODEL_PATH=/opt/personal-ai/models/qwen3-4b/Qwen3-4B-Q4_K_M.gguf \
LLAMA_CTX_SIZE=8192 \
LLAMA_PORT=8081 \
sh scripts/models/run-llama-server.sh
```

The launcher binds to `127.0.0.1` by default. This is intentional: do not expose the inference port directly to the public internet. If remote access is required, use a TLS reverse proxy, authentication, rate limiting, and request-size limits. Set `LLAMA_API_KEY` to enable llama.cpp API-key checking. Never put this key in browser code or a VITE_ variable.

Health check:

```sh
curl --fail http://127.0.0.1:8081/health
```

Chat completion smoke test:

```sh
curl --fail http://127.0.0.1:8081/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer ${LLAMA_API_KEY}" \
  -d '{
    "model": "qwen3-4b",
    "messages": [
      {"role": "system", "content": "Отвечай по-русски. Если не знаешь — скажи."},
      {"role": "user", "content": "Кратко объясни, что такое attention в Transformer."}
    ],
    "temperature": 0.6,
    "max_tokens": 256,
    "stream": false
  }'
```

If no API key is configured, omit the Authorization header. The API is OpenAI-compatible; use the upstream llama.cpp documentation for the exact options supported by the installed build.

## Memory planning

The Q4_K_M weight file alone is about 2.5 GB. Runtime memory also includes the KV cache, compute buffers, server process, OS and concurrent requests. Context length directly affects memory use. Begin with 8,192 context and one parallel slot; increase only after observing peak resident memory under real requests. A 2.5 GB file does **not** mean a 2.5 GB RAM server is sufficient.

Record before choosing Qwen3-8B:
- VM RAM and available RAM at idle;
- CPU model and vCPU count;
- GPU model and VRAM, if any;
- tokens/second and time-to-first-token;
- peak resident memory at 2K, 4K and 8K context;
- concurrent request count.

## Integration contract

The app should call a same-origin authenticated server endpoint, not the llama.cpp port from the browser. The application server should:
1. authenticate the user;
2. validate message count, role and text length;
3. apply a per-user rate limit;
4. forward to `http://127.0.0.1:8081/v1/chat/completions`;
5. cap `max_tokens` and context;
6. redact secrets from logs;
7. return normalized assistant text and model/provider metadata.

The existing browser UI is not yet wired to this sidecar. This recipe only starts and verifies the model server; it does not claim that chat integration is complete.

## Fine-tuning path

Do not train the 4B foundation model on the current iPhone or a CPU-only VM. First establish a measured inference baseline. For future adaptation:
- keep the foundation model immutable;
- create a reviewed instruction dataset with train/validation/test splits;
- use LoRA/QLoRA with a compatible framework and GPU;
- evaluate the adapter against a fixed held-out suite;
- preserve rollback and the base model checksum.

Training on unreviewed chat history is disabled by design. A lower training loss is not sufficient evidence of improved answers.
