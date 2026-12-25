"""Байтовый BPE: обратим на любом UTF-8 тексте."""
import json
from collections import Counter

PAD, BOS, EOS = 256, 257, 258
FIRST_MERGE = 259


def _merge(ids, pair, new):
    out, i = [], 0
    while i < len(ids):
        if i + 1 < len(ids) and (ids[i], ids[i + 1]) == pair:
            out.append(new)
            i += 2
        else:
            out.append(ids[i])
            i += 1
    return out


class BPE:
    def __init__(self, merges=()):
        self.merges = [tuple(m) for m in merges]
        self.bytes = {i: bytes([i]) for i in range(256)}
        self.bytes.update({PAD: b"", BOS: b"", EOS: b""})
        for n, (a, b) in enumerate(self.merges):
            self.bytes[FIRST_MERGE + n] = self.bytes[a] + self.bytes[b]

    @property
    def vocab_size(self):
        return FIRST_MERGE + len(self.merges)

    @classmethod
    def train(cls, text, vocab_size):
        ids, merges = list(text.encode("utf-8")), []
        while FIRST_MERGE + len(merges) < vocab_size:
            pairs = Counter(zip(ids, ids[1:]))
            if not pairs:
                break
            pair, count = pairs.most_common(1)[0]
            if count < 2:
                break
            ids = _merge(ids, pair, FIRST_MERGE + len(merges))
            merges.append(pair)
        return cls(merges)

    def encode(self, text):
        ids = list(text.encode("utf-8"))
        for n, pair in enumerate(self.merges):
            ids = _merge(ids, pair, FIRST_MERGE + n)
        return ids

    def decode(self, ids):
        return b"".join(self.bytes[i] for i in ids).decode("utf-8", errors="replace")

    def save(self, path):
        with open(path, "w", encoding="utf-8") as f:
            json.dump({"version": 1, "merges": self.merges}, f)

    @classmethod
    def load(cls, path):
        with open(path, encoding="utf-8") as f:
            return cls(json.load(f)["merges"])
