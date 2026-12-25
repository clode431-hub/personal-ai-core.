import os
import threading
from pathlib import Path

from app.ai.context import build_prompt
from app.ai.core.fast_bpe import load_tokenizer
from app.ai.core.model import Model
from app.ai.core.sampling import generate
from app.ai.retrieval import top_memories

ROOT = Path(__file__).resolve().parents[2]
MAX_NEW = 40
FALLBACK = "Пока не удалось сформировать ответ."

_loaded = None
_load_lock = threading.Lock()
# Одна генерация за раз: на 2 vCPU параллельные запросы только мешают друг другу.
_generate_lock = threading.Lock()


def load_ai():
    global _loaded
    if _loaded is None:
        with _load_lock:
            if _loaded is None:
                # Основная модель: лучший доступный checkpoint (runs/first_corpus_v1).
                # Stage1 остаётся для быстрого smoke-теста и отладки.
                default_model = ROOT / "runs" / "first_corpus_v1" / "best.npz"
                default_tok = ROOT / "runs" / "first_corpus_v1" / "tokenizer.json"
                if not default_model.exists():
                    default_model = ROOT / "checkpoint_stage1.npz"
                    default_tok = ROOT / "bpe_stage1.json"
                model = Model.load(os.getenv("PERSONAL_AI_MODEL", str(default_model)))
                tokenizer = load_tokenizer(os.getenv("PERSONAL_AI_TOKENIZER", str(default_tok)))
                if tokenizer.vocab_size != model.cfg.vocab_size:
                    raise RuntimeError(
                        f"Словарь токенизатора ({tokenizer.vocab_size}) "
                        f"и модели ({model.cfg.vocab_size}) не совпадают"
                    )
                _loaded = (model, tokenizer)
    return _loaded


def generate_reply(message: str, history=(), memories=()) -> str:
    model, tokenizer = load_ai()
    max_new = min(MAX_NEW, model.cfg.max_len // 2)
    prompt = build_prompt(tokenizer, message, history,
                          top_memories(message, list(memories)),
                          budget=model.cfg.max_len - max_new)
    with _generate_lock:
        ids = generate(model, prompt, max_new)
    answer = tokenizer.decode(ids).split("\nПользователь:")[0].strip(" \n\ufffd")
    return answer or FALLBACK
