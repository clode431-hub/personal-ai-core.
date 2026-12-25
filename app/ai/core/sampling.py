"""Генерация: обрезка контекста, EOS, top-k, top-p, штраф за повторы."""
import numpy as np

from app.ai.core import autograd as ag
from app.ai.core.bpe import BOS, EOS, PAD


def pick(logits, rng, temperature, top_k, top_p):
    if temperature <= 0:
        return int(logits.argmax())
    order = np.argsort(logits)[::-1][:top_k or len(logits)]
    order = order[np.isfinite(logits[order])]
    z = logits[order] / temperature
    prob = np.exp(z - z.max())
    prob /= prob.sum()
    keep = int(np.searchsorted(np.cumsum(prob), top_p)) + 1
    order, prob = order[:keep], prob[:keep]
    return int(rng.choice(order, p=prob / prob.sum()))


def generate(model, prompt, max_new=40, temperature=0.7, top_k=20, top_p=0.95,
             repetition_penalty=1.1, seed=None):
    """Возвращает только новые токены (без EOS)."""
    if not prompt or max_new <= 0:
        return []
    max_new = min(max_new, model.cfg.max_len - 1)
    context = list(prompt)[-(model.cfg.max_len - max_new):]
    rng = np.random.default_rng(seed)
    cache, step, seen, out = [None] * model.cfg.layers, context, set(context), []
    with ag.no_grad():
        for _ in range(max_new):
            logits = model.forward([step], cache).data[0, -1].astype(np.float64)
            for token in seen:
                logits[token] = (logits[token] / repetition_penalty if logits[token] > 0
                                 else logits[token] * repetition_penalty)
            logits[[PAD, BOS]] = -np.inf
            token = pick(logits, rng, temperature, top_k, top_p)
            if token == EOS:
                break
            out.append(token)
            seen.add(token)
            step = [token]
    return out
