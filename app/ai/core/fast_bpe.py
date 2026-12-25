"""Байтовый BPE по фрагментам-словам с инкрементальным подсчётом пар."""
import heapq
import json
import os
import re
from collections import Counter, defaultdict

from app.ai.core.bpe import BOS, EOS, FIRST_MERGE, PAD

# Каждый символ попадает ровно в одну альтернативу, поэтому разбиение без потерь.
CHUNK = re.compile(r" ?[^\W\d_]+| ?\d| ?[^\s\w]+|_+|\s+(?!\S)|\s+")


def _apply(word, pair, new):
    out, i = [], 0
    while i < len(word):
        if i + 1 < len(word) and word[i] == pair[0] and word[i + 1] == pair[1]:
            out.append(new)
            i += 2
        else:
            out.append(word[i])
            i += 1
    return out


class FastBPE:
    def __init__(self, merges=(), cache_size=200_000):
        self.merges = [tuple(m) for m in merges]
        self.ranks = {pair: n for n, pair in enumerate(self.merges)}
        self.bytes = {i: bytes([i]) for i in range(256)}
        self.bytes.update({PAD: b"", BOS: b"", EOS: b""})
        for n, (a, b) in enumerate(self.merges):
            self.bytes[FIRST_MERGE + n] = self.bytes[a] + self.bytes[b]
        self._cache, self._cache_size = {}, cache_size

    @property
    def vocab_size(self):
        return FIRST_MERGE + len(self.merges)

    @classmethod
    def train(cls, texts, vocab_size, min_count=2):
        if vocab_size < FIRST_MERGE:
            raise ValueError(f"vocab_size должен быть не меньше {FIRST_MERGE}")
        chunks = Counter()
        for text in texts:
            chunks.update(CHUNK.findall(text))
        words = [list(w.encode("utf-8")) for w in chunks]
        freq = list(chunks.values())
        counts, where = Counter(), defaultdict(set)
        for i, word in enumerate(words):
            for pair in zip(word, word[1:]):
                counts[pair] += freq[i]
                where[pair].add(i)
        heap = [(-c, pair) for pair, c in counts.items()]
        heapq.heapify(heap)
        merges = []
        while heap and FIRST_MERGE + len(merges) < vocab_size:
            neg, pair = heapq.heappop(heap)
            current = counts.get(pair, 0)
            if current != -neg:  # запись в куче устарела
                if current > 0:
                    heapq.heappush(heap, (-current, pair))
                continue
            if current < min_count:
                break
            new = FIRST_MERGE + len(merges)
            merges.append(pair)
            changed = set()
            for i in where.pop(pair, ()):
                old = words[i]
                word = _apply(old, pair, new)
                if len(word) == len(old):
                    continue
                for p in zip(old, old[1:]):
                    counts[p] -= freq[i]
                    changed.add(p)
                for p in zip(word, word[1:]):
                    counts[p] += freq[i]
                    where[p].add(i)
                    changed.add(p)
                words[i] = word
            for p in changed:
                if counts[p] > 0:
                    heapq.heappush(heap, (-counts[p], p))
        return cls(merges)

    def _encode_chunk(self, chunk):
        cached = self._cache.get(chunk)
        if cached is not None:
            return cached
        word = list(chunk.encode("utf-8"))
        while len(word) > 1:
            pair = min(zip(word, word[1:]), key=lambda p: self.ranks.get(p, float("inf")))
            if pair not in self.ranks:
                break
            word = _apply(word, pair, FIRST_MERGE + self.ranks[pair])
        if len(self._cache) < self._cache_size:
            self._cache[chunk] = word
        return word

    def encode(self, text):
        return [t for chunk in CHUNK.findall(text) for t in self._encode_chunk(chunk)]

    def decode(self, ids):
        return b"".join(self.bytes[int(i)] for i in ids).decode("utf-8", errors="replace")

    def save(self, path):
        tmp = f"{path}.tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump({"version": 2, "merges": self.merges}, f)
        os.replace(tmp, path)


def load_tokenizer(path):
    """version 1: старый BPE (для checkpoint_stage1), version 2: FastBPE."""
    from app.ai.core.bpe import BPE
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    classes = {1: BPE, 2: FastBPE}
    if data.get("version") not in classes:
        raise ValueError(f"Неизвестная версия токенизатора: {data.get('version')}")
    return classes[data["version"]](data["merges"])
