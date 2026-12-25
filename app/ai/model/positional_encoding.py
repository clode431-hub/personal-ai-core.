import numpy as np


def positional_encoding(sequence_length, embedding_size):
    positions = np.arange(sequence_length)[:, np.newaxis]
    dimensions = np.arange(embedding_size)[np.newaxis, :]
    angles = positions / np.power(10000, (2 * (dimensions // 2)) / embedding_size)
    encoding = np.zeros((sequence_length, embedding_size))
    encoding[:, 0::2] = np.sin(angles[:, 0::2])
    encoding[:, 1::2] = np.cos(angles[:, 1::2])
    return encoding.astype(np.float32)
