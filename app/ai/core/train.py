"""Проверочный прогон: модель должна запомнить крошечный текст."""
import time
import numpy as np

from app.ai.core import autograd as ag
from app.ai.core.bpe import BPE, BOS
from app.ai.core.model import AdamW, Config, Model

TEXT = ("Кошка сидит на окне. Собака спит у двери. "
        "Мама читает книгу. Папа варит суп. ") * 4


def main(steps=300, batch=8, block=32):
    tok = BPE.train(TEXT, 300)
    data = np.array([BOS] + tok.encode(TEXT))
    model = Model(Config(vocab_size=tok.vocab_size))
    opt, rng, start = AdamW(model.p), np.random.default_rng(1), time.time()
    print(f"параметров: {sum(t.data.size for t in model.p.values())}, токенов: {len(data)}")
    for step in range(steps + 1):
        i = rng.integers(0, len(data) - block - 1, batch)
        x = np.stack([data[j:j + block] for j in i])
        y = np.stack([data[j + 1:j + block + 1] for j in i])
        loss = ag.cross_entropy(model.forward(x), y)
        loss.backward()
        opt.step()
        if step % 50 == 0:
            print(f"step {step:3d} loss {float(loss.data):.3f}")
    model.save("checkpoint_stage1.npz")
    tok.save("bpe_stage1.json")
    prompt = [BOS] + tok.encode("Собака спит")
    print(tok.decode(model.generate(prompt, 30, temperature=0)))
    print(f"время: {time.time() - start:.1f} c")


if __name__ == "__main__":
    main()
