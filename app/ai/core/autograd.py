"""Минимальный reverse-mode autograd на NumPy."""
import contextlib
import threading

import numpy as np


_state = threading.local()


@contextlib.contextmanager
def no_grad():
    """Отключает построение графа в текущем потоке (для инференса)."""
    previous = getattr(_state, "off", False)
    _state.off = True
    try:
        yield
    finally:
        _state.off = previous


class Tensor:
    def __init__(self, data, parents=()):
        self.data, self.grad = data, None
        self.parents = () if getattr(_state, "off", False) else parents

    def backward(self):
        """Обратный проход. Итеративный, после него граф освобождается."""
        order, seen, stack = [], set(), [(self, False)]
        while stack:
            node, expanded = stack.pop()
            if expanded:
                order.append(node)
            elif id(node) not in seen:
                seen.add(id(node))
                stack.append((node, True))
                stack.extend((p, False) for p, _ in node.parents)
        self.grad = np.ones_like(self.data)
        while order:
            node = order.pop()
            if not node.parents:
                continue  # лист: градиент сохраняется
            for parent, fn in node.parents:
                g = _unbroadcast(fn(node.grad), parent.data.shape)
                parent.grad = g if parent.grad is None else parent.grad + g
            node.parents, node.grad = (), None


def _unbroadcast(g, shape):
    while g.ndim > len(shape):
        g = g.sum(axis=0)
    for i, n in enumerate(shape):
        if n == 1 and g.shape[i] != 1:
            g = g.sum(axis=i, keepdims=True)
    return g


def add(a, b):
    return Tensor(a.data + b.data, ((a, lambda g: g), (b, lambda g: g)))


def mul(a, b):
    return Tensor(a.data * b.data, ((a, lambda g: g * b.data), (b, lambda g: g * a.data)))


def matmul(a, b):
    return Tensor(a.data @ b.data, (
        (a, lambda g: g @ np.swapaxes(b.data, -1, -2)),
        (b, lambda g: np.swapaxes(a.data, -1, -2) @ g)))


def transpose(a, axes):
    inv = np.argsort(axes)
    return Tensor(a.data.transpose(axes), ((a, lambda g: g.transpose(inv)),))


def reshape(a, shape):
    old = a.data.shape
    return Tensor(a.data.reshape(shape), ((a, lambda g: g.reshape(old)),))


def take_rows(table, ids):
    def back(g):
        out = np.zeros_like(table.data)
        np.add.at(out, ids, g)
        return out
    return Tensor(table.data[ids], ((table, back),))


def repeat_heads(a, n):
    B, H, T, D = a.data.shape
    return Tensor(np.repeat(a.data, n, axis=1),
                  ((a, lambda g: g.reshape(B, H, n, T, D).sum(axis=2)),))


def silu(a):
    s = 1.0 / (1.0 + np.exp(-np.clip(a.data, -50, 50)))
    return Tensor(a.data * s, ((a, lambda g: g * (s + a.data * s * (1 - s))),))


def rmsnorm(x, weight, eps=1e-5):
    r = 1.0 / np.sqrt(np.mean(x.data ** 2, axis=-1, keepdims=True) + eps)
    n = x.data * r

    def back_x(g):
        gw = g * weight.data
        return r * (gw - n * np.mean(gw * n, axis=-1, keepdims=True))

    return Tensor(n * weight.data, ((x, back_x), (weight, lambda g: g * n)))


def rope(x, positions, theta=10000.0):
    D = x.data.shape[-1]
    freq = theta ** (-np.arange(0, D, 2, dtype=x.data.dtype) / D)
    ang = np.outer(positions, freq).astype(x.data.dtype)
    cos, sin = np.cos(ang), np.sin(ang)

    def rotate(v, s):
        a, b = v[..., 0::2], v[..., 1::2]
        out = np.empty_like(v)
        out[..., 0::2] = a * cos - b * s
        out[..., 1::2] = a * s + b * cos
        return out

    return Tensor(rotate(x.data, sin), ((x, lambda g: rotate(g, -sin)),))


def softmax(x, mask):
    z = np.where(mask, -np.inf, x.data)
    z = z - z.max(axis=-1, keepdims=True)
    p = np.exp(z)
    p /= p.sum(axis=-1, keepdims=True)
    return Tensor(p, ((x, lambda g: p * (g - (g * p).sum(axis=-1, keepdims=True))),))


def cross_entropy(logits, targets):
    z = logits.data - logits.data.max(axis=-1, keepdims=True)
    logp = z - np.log(np.exp(z).sum(axis=-1, keepdims=True))
    idx = targets[..., None]
    loss = -np.take_along_axis(logp, idx, axis=-1).mean()

    def back(g):
        d = np.exp(logp)
        np.put_along_axis(d, idx, np.take_along_axis(d, idx, -1) - 1, -1)
        return g * d / targets.size

    return Tensor(np.asarray(loss, logits.data.dtype), ((logits, back),))
