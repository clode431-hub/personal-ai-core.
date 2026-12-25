import numpy as np
from app.ai.model.positional_encoding import positional_encoding


class TokenEmbedding:
    def __init__(self, vocabulary_size, embedding_size, seed=42):
        rng = np.random.default_rng(seed)
        self.weights = rng.normal(
            0, 0.02, (vocabulary_size, embedding_size)
        ).astype(np.float32)
        self.embedding_size = embedding_size

    def forward(self, token_ids):
        ids = np.asarray(token_ids, dtype=np.int64)
        if np.any(ids < 0) or np.any(ids >= len(self.weights)):
            raise ValueError("Token ID is outside vocabulary")
        embeddings = self.weights[ids]
        positions = positional_encoding(len(ids), self.embedding_size)
        return embeddings + positions
