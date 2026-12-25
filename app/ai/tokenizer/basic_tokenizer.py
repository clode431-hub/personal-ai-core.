import re
import json
from collections import Counter

class BasicTokenizer:
    def __init__(self):
        self.token_to_id = {"<PAD>": 0, "<UNK>": 1}
        self.id_to_token = {0: "<PAD>", 1: "<UNK>"}

    @staticmethod
    def tokenize(text):
        return re.findall(r"\w+|[^\w\s]", text.lower(), flags=re.UNICODE)

    def train(self, texts, min_frequency=1):
        counts = Counter()
        for text in texts:
            counts.update(self.tokenize(text))
        for token, count in counts.most_common():
            if count >= min_frequency and token not in self.token_to_id:
                token_id = len(self.token_to_id)
                self.token_to_id[token] = token_id
                self.id_to_token[token_id] = token

    def encode(self, text):
        return [self.token_to_id.get(token, 1) for token in self.tokenize(text)]

    def decode(self, token_ids):
        return " ".join(self.id_to_token.get(int(i), "<UNK>") for i in token_ids)

    def save(self, path):
        with open(path, "w", encoding="utf-8") as file:
            json.dump(self.token_to_id, file, ensure_ascii=False, indent=2)

    def load(self, path):
        with open(path, "r", encoding="utf-8") as file:
            self.token_to_id = {k: int(v) for k, v in json.load(file).items()}
        self.id_to_token = {v: k for k, v in self.token_to_id.items()}
