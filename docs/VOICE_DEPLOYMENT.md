# Russian Piper voice runtime

The application voice route launches `scripts/voice_server.py` as a child process.
This requires a long-running Node.js server environment with Python 3, filesystem
access to the project and permission to spawn child processes. A static export or
a serverless platform that does not bundle the Python runtime, model files and
child-process support is not a supported Piper deployment target.

## Install

On the Linux host (Ubuntu 22.04/24.04 or another supported Python environment):

```sh
bash scripts/install-voice.sh
```

The installer creates a dedicated `.venv-voice`, installs the pinned
`piper-tts==1.9.3` dependency, and downloads the Russian
`ru_RU-irina-medium` ONNX model plus its JSON configuration into `voices/`.
The model download is pinned to the upstream `v1.0.0` tag and checked against
SHA-256 before it is moved into place. The voice model is approximately 63 MB;
do not commit it to Git.

Start the application with these server-only environment variables:

```sh
PIPER_PYTHON="$PWD/.venv-voice/bin/python" \
PIPER_VOICE="$PWD/voices/ru_RU-irina-medium.onnx" \
npm run dev
```

For production, set the same variables in the Node server's process environment.
Keep the virtual environment and voice files on persistent local storage. Do not
put these values in `VITE_*` variables or expose the model directory as static
web content.

## Health and smoke test

`GET /api/voice` is an application-route liveness check only. It does not prove
that Python, Piper or the model are available. Test actual synthesis with:

```sh
curl --fail --output /tmp/piper-test.wav \
  --header 'content-type: application/json' \
  --data '{"text":"Проверка голосового движка.","mood":"calm"}' \
  http://127.0.0.1:8080/api/voice

file /tmp/piper-test.wav
```

A successful response must be a valid WAV file. If the route returns 503,
check the Python executable, installed package, model path and matching JSON
configuration. If the host is Vercel/serverless, use a separately deployed
Piper service and a secured server-to-server adapter; this local child-process
runtime must not be assumed to work there.

## Model provenance and licensing

The voice files are from the `rhasspy/piper-voices` repository, tag `v1.0.0`.
The upstream model repository identifies the voice collection as MIT-licensed.
Retain upstream attribution and re-check the model card and license before
redistributing the model independently.

- Model: https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/ru/ru_RU/irina/medium
- Runtime: https://pypi.org/project/piper-tts/
- Piper Python API: https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/API_PYTHON.md


## Offline Whisper transcription

The `POST /api/transcribe` route accepts WAV uploads only (maximum 10 MiB),
applies a per-process request limit, writes audio to a unique private temporary
file, and removes that file after transcription. It invokes the local
`whisper-cli` executable and never falls back to a hosted speech API.

Install the CLI and the pinned Russian-capable base model on the application
host:

```sh
bash scripts/install-whisper.sh
```

The installer builds whisper.cpp from the pinned upstream commit for release
`v1.9.6`, downloads the model from a pinned Hugging Face revision, and verifies
the full SHA-256 checksum before use. Build requirements: Git, CMake, a C++
compiler, curl and sha256sum. The model is approximately 148 MB. The generated
binary is stored at `.local/bin/whisper-cli`; the model is stored at
`models/ggml-base.bin`. Neither is committed to Git.

The runtime defaults to those project-local paths. For a custom deployment,
set server-only variables:

- `WHISPER_CPP_BIN`: absolute path to `whisper-cli`.
- `WHISPER_MODEL`: absolute path to the GGML model.
- `WHISPER_LANG`: transcription language (default `ru`).
- `WHISPER_THREADS`: CPU threads, bounded to 1–16.
- `WHISPER_TIMEOUT_MS`: request timeout, bounded to 5–300 seconds.

Send a WAV file with `Content-Type: audio/wav`. The current endpoint does not
accept browser MediaRecorder WebM/MP4 output; the client must encode or convert
audio to WAV before upload. The browser Web Speech adapter is a separate,
potentially network-backed option and must not be described as offline Whisper.

```sh
curl --fail --header 'Content-Type: audio/wav' \
  --data-binary @sample.wav \
  http://127.0.0.1:8080/api/transcribe
```

The transcription route currently uses process-local rate limiting. Deploy
behind a trusted reverse proxy that sets and sanitizes client IP headers; do
not treat forwarded IP headers from arbitrary clients as authenticated identity.
