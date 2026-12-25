import numpy as np


def softmax(x):
    x = x - np.max(x, axis=-1, keepdims=True)
    exp_x = np.exp(x)
    return exp_x / np.sum(exp_x, axis=-1, keepdims=True)


class SelfAttention:
    def __init__(self, embedding_size, seed=42):
        rng = np.random.default_rng(seed)
        scale = np.sqrt(2.0 / embedding_size)
        self.Wq = rng.normal(0, scale, (embedding_size, embedding_size))
        self.Wk = rng.normal(0, scale, (embedding_size, embedding_size))
        self.Wv = rng.normal(0, scale, (embedding_size, embedding_size))

    def forward(self, x):
        q = x @ self.Wq
        k = x @ self.Wk
        v = x @ self.Wv
        scores = q @ k.T / np.sqrt(q.shape[-1])
        weights = softmax(scores)
        return weights @ v, weights
        return weights @ v, weights
