import os
import tempfile
import unittest

import numpy as np

from app.ai.core import autograd as ag
from app.ai.core.bpe import BPE
from app.ai.core.model import Config, Model

CFG = Config(vocab_size=20, dim=16, layers=2, heads=4, kv_heads=2, hidden=24, max_len=16)
IDS = np.array([[1, 2, 3, 4, 5], [6, 7, 8, 9, 10]])


class CoreTest(unittest.TestCase):
    def test_causal(self):
        m = Model(CFG)
        other = IDS.copy()
        other[:, -1] = 0
        np.testing.assert_allclose(m.forward(IDS).data[:, :-1],
                                   m.forward(other).data[:, :-1], atol=1e-6)

    def test_kv_cache(self):
        m, cache = Model(CFG), [None, None]
        parts = [m.forward(IDS[:, :3], cache).data]
        parts += [m.forward(IDS[:, i:i + 1], cache).data for i in (3, 4)]
        np.testing.assert_allclose(np.concatenate(parts, 1), m.forward(IDS).data, atol=1e-5)

    def test_gradients(self):
        m = Model(CFG, dtype=np.float64)
        rng = np.random.default_rng(3)
        for t in m.p.values():
            t.data = t.data + rng.normal(0, 0.3, t.data.shape)
        y = (IDS + 1) % 20

        def loss():
            return ag.cross_entropy(m.forward(IDS), y)

        loss().backward()
        for name, t in m.p.items():
            d = rng.normal(size=t.data.shape)
            base, eps = t.data.copy(), 1e-6
            t.data = base + eps * d
            hi = float(loss().data)
            t.data = base - eps * d
            lo = float(loss().data)
            t.data = base
            num, ana = (hi - lo) / (2 * eps), float((t.grad * d).sum())
            self.assertAlmostEqual(num, ana, delta=1e-5 * max(1, abs(num)), msg=name)

    def test_checkpoint(self):
        m = Model(CFG, seed=7)
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "m.npz")
            m.save(path)
            np.testing.assert_array_equal(Model.load(path).forward(IDS).data, m.forward(IDS).data)

    def test_bpe_roundtrip(self):
        text = "Привет, мир!\n    def f(x): return x  # ёж 🙂 " * 3
        tok = BPE.train(text, 320)
        for s in (text, "Новые слова, English 123\t"):
            self.assertEqual(tok.decode(tok.encode(s)), s)


if __name__ == "__main__":
    unittest.main()
