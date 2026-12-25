import numpy as np


class FeedForward:
    def __init__(self, embedding_size, hidden_size, seed=42):
        rng = np.random.default_rng(seed)
        self.W1 = rng.normal(0, np.sqrt(2 / embedding_size), (embedding_size, hidden_size)).astype(np.float32)
        self.b1 = np.zeros(hidden_size, dtype=np.float32)
        self.W2 = rng.normal(0, np.sqrt(2 / hidden_size), (hidden_size, embedding_size)).astype(np.float32)
        self.b2 = np.zeros(embedding_size, dtype=np.float32)

    def forward(self, x):
        hidden = np.maximum(0, x @ self.W1 + self.b1)
        return hidden @ self.W2 + self.b2
