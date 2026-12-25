"""Корпус: JSONL -> дедупликация и разбиение -> бинарные файлы токенов."""
import hashlib
import json
import os

import numpy as np

from app.ai.core.bpe import BOS, EOS


def file_sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def iter_texts(path, split=None, val_permille=50):
    """Тексты из JSONL (поле text) без точных дублей.

    split: None (все), "train" или "val". Попадание определяется хешем текста,
    поэтому документ не переезжает между выборками при пополнении корпуса.
    """
    seen = set()
    with open(path, encoding="utf-8") as f:
        for number, line in enumerate(f, 1):
            if not line.strip():
                continue
            try:
                text = json.loads(line)["text"].strip()
            except (json.JSONDecodeError, KeyError, TypeError, AttributeError) as error:
                raise ValueError(f"{path}: строка {number} повреждена: {error!r}") from error
            digest = hashlib.sha256(text.casefold().encode("utf-8")).digest()
            if not text or digest in seen:
                continue
            seen.add(digest)
            is_val = int.from_bytes(digest[:8], "big") % 1000 < val_permille
            if split is None or is_val == (split == "val"):
                yield text


def token_dtype(vocab_size):
    return np.uint16 if vocab_size <= 65536 else np.uint32


def encode_to_file(texts, tokenizer, path):
    """Записывает документы и отдельный индекс их границ."""
    dtype = token_dtype(tokenizer.vocab_size)
    tmp = f"{path}.tmp"
    index_path = f"{path}.idx"
    index_tmp = f"{index_path}.tmp"
    spans = []
    total = 0

    with open(tmp, "wb") as f:
        for text in texts:
            ids = np.asarray([BOS, *tokenizer.encode(text), EOS], dtype=dtype)
            if ids.size < 2:
                continue
            begin = total
            ids.tofile(f)
            total += ids.size
            spans.append((begin, total))

    with open(index_tmp, "wb") as f:
        np.asarray(spans, dtype=np.int64).reshape(-1, 2).tofile(f)

    os.replace(tmp, path)
    os.replace(index_tmp, index_path)
    return total


def load_tokens(path, vocab_size):
    if os.path.getsize(path) == 0:
        raise ValueError(f"Пустой файл токенов: {path}")
    return np.memmap(path, dtype=token_dtype(vocab_size), mode="r")


def load_spans(path):
    index_path = f"{path}.idx"
    spans = np.fromfile(index_path, dtype=np.int64)
    if spans.size % 2:
        raise ValueError(f"Повреждён индекс документов: {index_path}")
    return spans.reshape(-1, 2)


def get_batch(data, rng, batch, block, spans=None):
    if spans is None:
        if len(data) < block + 1:
            raise ValueError(f"Данных мало: {len(data)} токенов при block={block}")
        starts = rng.integers(0, len(data) - block, batch)
    else:
        spans = np.asarray(spans, dtype=np.int64).reshape(-1, 2)
        counts = spans[:, 1] - spans[:, 0] - block
        valid = counts > 0
        spans, counts = spans[valid], counts[valid]
        if not len(spans):
            raise ValueError(f"Нет документов длиной минимум {block + 1} токенов")
        cumulative = np.cumsum(counts)
        choices = rng.integers(0, int(cumulative[-1]), batch)
        doc_ids = np.searchsorted(cumulative, choices, side="right")
        previous = np.where(doc_ids == 0, 0, cumulative[doc_ids - 1])
        starts = spans[doc_ids, 0] + choices - previous

    x = np.stack([data[i:i + block] for i in starts]).astype(np.int64)
    y = np.stack([data[i + 1:i + block + 1] for i in starts]).astype(np.int64)
    return x, y
