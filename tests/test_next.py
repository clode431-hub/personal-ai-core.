import gc
import json
import os
import random
import tempfile
import threading
import unittest
import weakref
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path

import numpy as np

from app.ai import service
from app.ai.context import build_prompt
from app.ai.core import autograd as ag
from app.ai.core import data as D
from app.ai.core import trainer
from app.ai.core.bpe import BOS, EOS
from app.ai.core.fast_bpe import CHUNK, FastBPE, load_tokenizer
from app.ai.core.model import Config, Model
from app.ai.core.sampling import generate
from app.ai.retrieval import top_memories
from app.ai.training.collect_v2 import collect
from app.core.ratelimit import SlidingWindowLimiter


def write_corpus(path, count=200):
    rng = random.Random(0)
    words = "кошка собака окно дверь мама папа книга суп сидит спит читает варит".split()
    with open(path, "w", encoding="utf-8") as f:
        for _ in range(count):
            text = " ".join(rng.choice(words) for _ in range(12)) + "."
            f.write(json.dumps({"text": text}, ensure_ascii=False) + "\n")


class TokenizerTest(unittest.TestCase):
    def test_chunking_is_lossless(self):
        rng, alphabet = random.Random(1), "aЯё7 _-!\n\t²½🙂  .x"
        for _ in range(2000):
            s = "".join(rng.choice(alphabet) for _ in range(rng.randint(0, 30)))
            self.assertEqual("".join(CHUNK.findall(s)), s)

    def test_roundtrip_and_reload(self):
        text = "Привет, мир!\n  def f(x_1): return 42  # ёж 🙂 " * 20
        tok = FastBPE.train([text], 340)
        self.assertGreater(tok.vocab_size, 259)
        self.assertLess(len(tok.encode(text)), len(text.encode()))
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "t.json")
            tok.save(path)
            again = load_tokenizer(path)
            self.assertEqual(again.encode(text), tok.encode(text))
            self.assertEqual(again.decode(again.encode(text)), text)


class AutogradTest(unittest.TestCase):
    def test_graph_is_freed_without_gc(self):
        gc.collect()
        gc.disable()
        try:
            weight = ag.Tensor(np.ones((3, 3)))
            hidden = ag.matmul(weight, weight)
            ref = weakref.ref(hidden)
            out = ag.matmul(hidden, weight)
            out.backward()
            del hidden, out
            self.assertIsNone(ref())
            self.assertIsNotNone(weight.grad)
        finally:
            gc.enable()

    def test_no_grad(self):
        with ag.no_grad():
            self.assertEqual(ag.add(ag.Tensor(np.ones(2)), ag.Tensor(np.ones(2))).parents, ())


class TrainerTest(unittest.TestCase):
    ARGS = ["--vocab-size", "300", "--dim", "16", "--layers", "1", "--heads", "2",
            "--kv-heads", "1", "--hidden", "24", "--max-len", "32", "--block", "16",
            "--steps", "20", "--warmup", "3", "--eval-every", "10", "--eval-batches", "2",
            "--accum", "2", "--val-permille", "200"]

    def test_resume_is_exact_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as d, redirect_stdout(StringIO()):
            corpus, a, b = os.path.join(d, "c.jsonl"), os.path.join(d, "a"), os.path.join(d, "b")
            write_corpus(corpus)
            trainer.main(["--corpus", corpus, "--out", a, *self.ARGS])
            trainer.main(["--corpus", corpus, "--out", b, *self.ARGS, "--stop-after", "7"])
            trainer.main(["--corpus", corpus, "--out", b, "--resume"])
            for folder in (a, b):
                self.assertTrue(Path(folder, "train.bin.idx").is_file())
                self.assertTrue(Path(folder, "val.bin.idx").is_file())
            with np.load(Path(a) / "last.npz") as x, np.load(Path(b) / "last.npz") as y:
                for key in x.files:
                    if key != "__state__":
                        np.testing.assert_array_equal(x[key], y[key], err_msg=key)
            with self.assertRaises(SystemExit):
                trainer.main(["--corpus", corpus, "--out", a, *self.ARGS])
            write_corpus(corpus, 201)
            with self.assertRaises(SystemExit):
                trainer.main(["--corpus", corpus, "--out", b, "--resume"])

    def test_split_and_batches(self):
        with tempfile.TemporaryDirectory() as d:
            corpus = os.path.join(d, "c.jsonl")
            write_corpus(corpus)
            train = set(D.iter_texts(corpus, "train", 200))
            val = set(D.iter_texts(corpus, "val", 200))
            self.assertTrue(train and val)
            self.assertFalse(train & val)
            tok = FastBPE.train(train, 300)
            path = os.path.join(d, "t.bin")
            D.encode_to_file(train, tok, path)
            tokens = D.load_tokens(path, tok.vocab_size)
            spans = D.load_spans(path)
            self.assertEqual((tokens[0], tokens[-1]), (BOS, EOS))
            x, y = D.get_batch(tokens, np.random.default_rng(0), 3, 8, spans)
            np.testing.assert_array_equal(x[:, 1:], y[:, :-1])
            for row in x:
                self.assertTrue(any(
                    np.array_equal(row, tokens[pos:pos + 8])
                    for a, b in spans
                    for pos in range(int(a), int(b) - 8)
                ))


class InferenceTest(unittest.TestCase):
    def test_long_prompt_is_truncated(self):
        model = Model(Config(300, 16, 1, 2, 1, 24, 32))
        out = generate(model, [BOS] + [65] * 500, max_new=8, seed=0)
        self.assertLessEqual(len(out), 8)

    def test_prompt_budget(self):
        tok = FastBPE()
        history = [("user", "старое " * 50), ("assistant", "ок")]
        ids = build_prompt(tok, "вопрос", history, ["факт"], budget=200)
        self.assertLessEqual(len(ids), 200)
        self.assertIn("Ассистент: ок", tok.decode(ids))
        self.assertNotIn("старое", tok.decode(ids))
        self.assertLessEqual(len(build_prompt(tok, "я" * 999, budget=50)), 50)

    def test_retrieval(self):
        items = ["Я люблю зелёный чай", "Сервер стоит в облаке", "Собаку зовут Рекс"]
        self.assertEqual(top_memories("Как зовут мою собаку?", items, k=1), [items[2]])
        self.assertEqual(top_memories("квантовая физика", items), [])

    def test_service_concurrent_first_load(self):
        service._loaded, errors = None, []

        def work():
            try:
                service.generate_reply("Кошка сидит")
            except Exception as error:
                errors.append(error)

        threads = [threading.Thread(target=work) for _ in range(6)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(errors, [])


class OtherTest(unittest.TestCase):
    def test_rate_limit(self):
        now = [0.0]
        limiter = SlidingWindowLimiter(2, 10, clock=lambda: now[0])
        self.assertEqual([limiter.retry_after("a"), limiter.retry_after("a")], [0, 0])
        self.assertGreater(limiter.retry_after("a"), 0)
        self.assertEqual(limiter.retry_after("b"), 0)
        now[0] = 11
        self.assertEqual(limiter.retry_after("a"), 0)

    def test_collector_pagination_and_resume(self):
        def fetch(p):
            if p.get("list") == "categorymembers":
                if "cmcontinue" not in p:
                    return {"query": {"categorymembers": [{"ns": 0, "pageid": 1}]},
                            "continue": {"cmcontinue": "x"}}
                return {"query": {"categorymembers": [{"ns": 0, "pageid": 2}]}}
            pid = p["pageids"]
            return {"query": {"pages": [{
                "pageid": pid,
                "title": str(pid),
                "extract": str(pid) * 1200,
                "revisions": [{
                    "revid": 1000 + pid,
                    "parentid": 900 + pid,
                    "timestamp": "2026-12-01T10:00:00Z",
                }],
            }]}}

        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "a.jsonl")
            self.assertEqual(collect(fetch, "ru", "c", out, 10, pause=0), 2)
            rows = [json.loads(line) for line in Path(out).read_text(encoding="utf-8").splitlines()]
            self.assertEqual(rows[0]["revid"], 1001)
            self.assertEqual(rows[0]["parentid"], 901)
            self.assertEqual(rows[0]["timestamp"], "2026-12-01T10:00:00Z")
            self.assertIn("oldid=1001", rows[0]["revision_url"])
            self.assertEqual(rows[0]["license_status"], "not_individually_verified")
            self.assertEqual(collect(fetch, "ru", "c", out, 10, pause=0), 0)


if __name__ == "__main__":
    unittest.main()
