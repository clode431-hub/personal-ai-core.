"""Decoder-only Transformer: RMSNorm, RoPE, GQA, SwiGLU, weight tying, KV cache."""
import json
import os
from dataclasses import dataclass, asdict

import numpy as np
from app.ai.core import autograd as ag


@dataclass
class Config:
    vocab_size: int
    dim: int = 64
    layers: int = 2
    heads: int = 4
    kv_heads: int = 2
    hidden: int = 176
    max_len: int = 128


class Model:
    def __init__(self, cfg, seed=0, dtype=np.float32):
        if cfg.dim % cfg.heads or cfg.heads % cfg.kv_heads or (cfg.dim // cfg.heads) % 2:
            raise ValueError("Несовместимые dim/heads/kv_heads")
        self.cfg, rng = cfg, np.random.default_rng(seed)
        hd, d = cfg.dim // cfg.heads, cfg.dim

        def w(rows, cols, std=0.02):
            return ag.Tensor(rng.normal(0, std, (rows, cols)).astype(dtype))

        def ones():
            return ag.Tensor(np.ones(d, dtype))

        res_std = 0.02 / np.sqrt(2 * cfg.layers)
        p = {"emb": w(cfg.vocab_size, d), "norm": ones()}
        for i in range(cfg.layers):
            p.update({
                f"{i}.n1": ones(), f"{i}.n2": ones(),
                f"{i}.q": w(d, d), f"{i}.k": w(d, cfg.kv_heads * hd),
                f"{i}.v": w(d, cfg.kv_heads * hd), f"{i}.o": w(d, d, res_std),
                f"{i}.w1": w(d, cfg.hidden), f"{i}.w3": w(d, cfg.hidden),
                f"{i}.w2": w(cfg.hidden, d, res_std)})
        self.p = p

    def forward(self, ids, cache=None):
        c, p = self.cfg, self.p
        ids = np.asarray(ids)
        if ids.ndim != 2 or ids.min() < 0 or ids.max() >= c.vocab_size:
            raise ValueError("Ожидается (batch, time) с ID внутри словаря")
        B, T = ids.shape
        past = 0 if cache is None or cache[0] is None else cache[0][0].shape[2]
        if past + T > c.max_len:
            raise ValueError("Превышена длина контекста")
        pos = np.arange(past, past + T)
        mask = np.arange(past + T)[None, :] > pos[:, None]
        hd = c.dim // c.heads

        def heads(t, n):
            return ag.transpose(ag.reshape(t, (B, T, n, hd)), (0, 2, 1, 3))

        x = ag.take_rows(p["emb"], ids)
        for i in range(c.layers):
            h = ag.rmsnorm(x, p[f"{i}.n1"])
            q = ag.rope(heads(ag.matmul(h, p[f"{i}.q"]), c.heads), pos)
            k = ag.rope(heads(ag.matmul(h, p[f"{i}.k"]), c.kv_heads), pos)
            v = heads(ag.matmul(h, p[f"{i}.v"]), c.kv_heads)
            if cache is not None:
                if cache[i] is not None:
                    k = ag.Tensor(np.concatenate([cache[i][0], k.data], axis=2))
                    v = ag.Tensor(np.concatenate([cache[i][1], v.data], axis=2))
                cache[i] = [k.data, v.data]
            k = ag.repeat_heads(k, c.heads // c.kv_heads)
            v = ag.repeat_heads(v, c.heads // c.kv_heads)
            scale = ag.Tensor(np.asarray(hd ** -0.5, q.data.dtype))
            s = ag.mul(ag.matmul(q, ag.transpose(k, (0, 1, 3, 2))), scale)
            a = ag.matmul(ag.softmax(s, mask), v)
            a = ag.reshape(ag.transpose(a, (0, 2, 1, 3)), (B, T, c.dim))
            x = ag.add(x, ag.matmul(a, p[f"{i}.o"]))
            h = ag.rmsnorm(x, p[f"{i}.n2"])
            f = ag.mul(ag.silu(ag.matmul(h, p[f"{i}.w1"])), ag.matmul(h, p[f"{i}.w3"]))
            x = ag.add(x, ag.matmul(f, p[f"{i}.w2"]))
        x = ag.rmsnorm(x, p["norm"])
        return ag.matmul(x, ag.transpose(p["emb"], (1, 0)))

    def generate(self, ids, n, temperature=0.8, top_k=40, seed=0):
        rng, out = np.random.default_rng(seed), list(ids)
        cache = [None] * self.cfg.layers
        step = out
        for _ in range(min(n, self.cfg.max_len - len(out) + 1)):
            logits = self.forward([step], cache).data[0, -1].astype(np.float64)
            if temperature <= 0:
                nxt = int(logits.argmax())
            else:
                top = np.argsort(logits)[-top_k:]
                z = logits[top] / temperature
                prob = np.exp(z - z.max())
                nxt = int(rng.choice(top, p=prob / prob.sum()))
            out.append(nxt)
            step = [nxt]
        return out

    def save(self, path):
        tmp = path + ".tmp"
        with open(tmp, "wb") as f:
            np.savez(f, __config__=json.dumps(asdict(self.cfg)),
                     **{k: t.data for k, t in self.p.items()})
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)

    @classmethod
    def load(cls, path):
        with np.load(path, allow_pickle=False) as z:
            m = cls(Config(**json.loads(str(z["__config__"]))))
            for k, t in m.p.items():
                if z[k].shape != t.data.shape:
                    raise ValueError(f"Неверная форма тензора {k}")
                t.data = z[k].copy()
        return m


class AdamW:
    def __init__(self, params, lr=3e-3, betas=(0.9, 0.95), wd=0.1, clip=1.0):
        self.params, self.lr, self.betas, self.wd, self.clip = params, lr, betas, wd, clip
        self.m = {k: np.zeros_like(t.data) for k, t in params.items()}
        self.v = {k: np.zeros_like(t.data) for k, t in params.items()}
        self.t = 0

    def step(self, lr=None):
        lr, (b1, b2) = self.lr if lr is None else lr, self.betas
        self.t += 1
        norm = np.sqrt(sum(float((p.grad ** 2).sum()) for p in self.params.values()))
        coef = min(1.0, self.clip / (norm + 1e-6))
        for k, p in self.params.items():
            g = p.grad * coef
            self.m[k] = b1 * self.m[k] + (1 - b1) * g
            self.v[k] = b2 * self.v[k] + (1 - b2) * g * g
            mh, vh = self.m[k] / (1 - b1 ** self.t), self.v[k] / (1 - b2 ** self.t)
            if p.data.ndim == 2:
                p.data *= 1 - lr * self.wd
            p.data -= lr * mh / (np.sqrt(vh) + 1e-8)
            p.grad = None
        return float(norm)
