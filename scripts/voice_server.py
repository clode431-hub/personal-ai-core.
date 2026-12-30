"""Local neural voice. One process, one model, WAV bytes on stdout."""
import io
import json
import os
import sys
import wave
from pathlib import Path

from piper_tts import PiperVoice, SynthesisConfig

ROOT = Path(__file__).resolve().parents[1]
VOICE = Path(os.environ.get(
    "PIPER_VOICE",
    str(ROOT / "voices" / "ru_RU-irina-medium.onnx"),
)).expanduser()

# Prosody only. Irina has one speaker, so mood changes pace and expression.
MOODS = {
    "calm": SynthesisConfig(length_scale=1.05, noise_scale=0.32, noise_w_scale=0.4, volume=0.82, sentence_silence=0.2),
    "warm": SynthesisConfig(length_scale=1.16, noise_scale=0.58, noise_w_scale=0.66, volume=0.8, sentence_silence=0.28),
    "joy": SynthesisConfig(length_scale=0.88, noise_scale=0.8, noise_w_scale=0.92, volume=0.92, sentence_silence=0.1),
    "sad": SynthesisConfig(length_scale=1.32, noise_scale=0.16, noise_w_scale=0.2, volume=0.66, sentence_silence=0.38),
    "firm": SynthesisConfig(length_scale=0.96, noise_scale=0.2, noise_w_scale=0.26, volume=0.94, sentence_silence=0.12),
}


def main() -> None:
    if not VOICE.is_file():
        raise FileNotFoundError(f"Piper voice model not found: {VOICE}")
    if not Path(f"{VOICE}.json").is_file():
        raise FileNotFoundError(f"Piper voice config not found: {VOICE}.json")

    voice = PiperVoice.load(str(VOICE))
    sys.stdout.buffer.write(b"READY\n")
    sys.stdout.buffer.flush()
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            payload = json.loads(line)
            text = str(payload.get("text", ""))[:400].strip()
            mood = str(payload.get("mood", "calm"))
        except json.JSONDecodeError:
            text = ""
            mood = "calm"
        buf = io.BytesIO()
        if text:
            with wave.open(buf, "wb") as wav:
                voice.synthesize_wav(text, wav, syn_config=MOODS.get(mood, MOODS["calm"]))
        data = buf.getvalue()
        sys.stdout.buffer.write(f"{len(data)}\n".encode())
        sys.stdout.buffer.write(data)
        sys.stdout.buffer.flush()


if __name__ == "__main__":
    main()
