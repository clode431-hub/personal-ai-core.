import numpy as np
from app.ai.model.attention import SelfAttention
from app.ai.model.feed_forward import FeedForward


def layer_norm(x, epsilon=1e-5):
    mean = np.mean(x, axis=-1, keepdims=True)
    variance = np.var(x, axis=-1, keepdims=True)
    return (x - mean) / np.sqrt(variance + epsilon)


class TransformerBlock:
    def __init__(self, embedding_size, hidden_size=32, seed=42):
        self.attention = SelfAttention(embedding_size, seed)
        self.feed_forward = FeedForward(embedding_size, hidden_size, seed + 1)

    def forward(self, x):
        attended, weights = self.attention.forward(x)
        x = layer_norm(x + attended)
        forwarded = self.feed_forward.forward(x)
        output = layer_norm(x + forwarded)
        return output, weights
