"""Возобновляемое обучение из JSONL. Запуск: python -m app.ai.core.trainer -h"""
import argparse
import json
import math
import signal
import sys
import threading
import time
from pathlib import Path

import numpy as np

from app.ai.core import autograd as ag
from app.ai.core import data as D
from app.ai.core.checkpoint import load_state, save_state
from app.ai.core.fast_bpe import FastBPE, load_tokenizer
from app.ai.core.model import AdamW, Config, Model

# Эти параметры берутся из прогона и не меняются при --resume.
FIXED = ("steps", "batch", "block", "accum", "lr", "warmup", "val_permille")


def parse_args(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--corpus", required=True, help="JSONL с полем text")
    p.add_argument("--out", required=True, help="папка прогона")
    p.add_argument("--resume", action="store_true")
    p.add_argument("--stop-after", type=int, help="остановиться на этом шаге")
    for name, default in (("vocab-size", 4000), ("dim", 256), ("layers", 4), ("heads", 8),
                          ("kv-heads", 2), ("hidden", 688), ("max-len", 256), ("steps", 20000),
                          ("batch", 4), ("block", 128), ("accum", 1), ("warmup", 500),
                          ("eval-every", 500), ("eval-batches", 20), ("val-permille", 50),
                          ("seed", 1)):
        p.add_argument(f"--{name}", type=int, default=default)
    p.add_argument("--lr", type=float, default=6e-4)
    return p.parse_args(argv)


def lr_at(step, total, warmup, peak):
    """Линейный разогрев, затем косинусное затухание до 10% от peak."""
    if step < warmup:
        return peak * (step + 1) / warmup
    progress = min(1.0, (step - warmup) / max(1, total - warmup))
    return peak * (0.1 + 0.45 * (1 + math.cos(math.pi * progress)))


def evaluate(model, tokens, spans, batches, batch, block):
    rng = np.random.default_rng(1234)  # одни и те же окна при каждой оценке
    losses = []
    with ag.no_grad():
        for _ in range(batches):
            x, y = D.get_batch(tokens, rng, batch, block, spans)
            losses.append(float(ag.cross_entropy(model.forward(x), y).data))
    return float(np.mean(losses))


def prepare(args, out):
    tok = FastBPE.train(D.iter_texts(args.corpus, "train", args.val_permille), args.vocab_size)
    tok.save(out / "tokenizer.json")
    for split in ("train", "val"):
        D.encode_to_file(D.iter_texts(args.corpus, split, args.val_permille), tok,
                         out / f"{split}.bin")
    return tok


def main(argv=None):
    args = parse_args(argv)
    out = Path(args.out)
    last = out / "last.npz"
    corpus_sha = D.file_sha256(args.corpus)

    if args.resume:
        model, opt, rng, state = load_state(last)
        meta, start, best = state["meta"], state["step"], state["best_val"]
        if meta["corpus_sha"] != corpus_sha:
            raise SystemExit("Корпус изменился: начните новый прогон в другой папке")
        if D.file_sha256(out / "tokenizer.json") != meta["tokenizer_sha"]:
            raise SystemExit("Токенизатор не соответствует checkpoint")
        for name in FIXED:
            setattr(args, name, meta[name])
        tok = load_tokenizer(out / "tokenizer.json")
    else:
        if last.exists():
            raise SystemExit(f"{last} уже есть: добавьте --resume или выберите другую папку")
        if args.block > args.max_len:
            raise SystemExit("--block не может быть больше --max-len")
        out.mkdir(parents=True, exist_ok=True)
        tok = prepare(args, out)

    train = D.load_tokens(out / "train.bin", tok.vocab_size)
    val = D.load_tokens(out / "val.bin", tok.vocab_size)
    train_spans = D.load_spans(out / "train.bin")
    val_spans = D.load_spans(out / "val.bin")
    if not np.any(train_spans[:, 1] - train_spans[:, 0] > args.block) or not np.any(val_spans[:, 1] - val_spans[:, 0] > args.block):
        raise SystemExit("Train или val меньше --block: увеличьте корпус или --val-permille")

    if not args.resume:
        cfg = Config(tok.vocab_size, args.dim, args.layers, args.heads, args.kv_heads,
                     args.hidden, args.max_len)
        model = Model(cfg, seed=args.seed)
        opt, rng = AdamW(model.p), np.random.default_rng(args.seed)
        start, best = 0, None
        meta = {name: getattr(args, name) for name in FIXED}
        meta.update(corpus_sha=corpus_sha, tokenizer_sha=D.file_sha256(out / "tokenizer.json"))

    stop = threading.Event()
    if threading.current_thread() is threading.main_thread():
        for sig in (signal.SIGINT, signal.SIGTERM):
            signal.signal(sig, lambda *_: stop.set())

    end = min(args.steps, args.stop_after or args.steps)
    step, began = start, time.time()
    while step < end and not stop.is_set():
        total = 0.0
        for _ in range(args.accum):
            x, y = D.get_batch(train, rng, args.batch, args.block, train_spans)
            loss = ag.cross_entropy(model.forward(x), y)
            total += float(loss.data) / args.accum
            if not math.isfinite(total):
                raise SystemExit(f"Шаг {step}: loss={total}. Последний checkpoint не тронут")
            loss.backward()
        for tensor in model.p.values():
            tensor.grad /= args.accum
        lr = lr_at(step, args.steps, args.warmup, args.lr)
        norm = opt.step(lr)
        step += 1
        if step % args.eval_every == 0 or step == end or stop.is_set():
            val_loss = evaluate(model, val, val_spans, args.eval_batches, args.batch, args.block)
            record = {"step": step, "train": total, "val": val_loss, "lr": lr,
                      "grad_norm": norm, "seconds": round(time.time() - began, 1)}
            print(json.dumps(record), flush=True)
            with open(out / "log.jsonl", "a", encoding="utf-8") as f:
                f.write(json.dumps(record) + "\n")
            if best is None or val_loss < best:
                best = val_loss
                model.save(str(out / "best.npz"))
            save_state(last, model, opt, step, rng, best, meta)
    return 0


if __name__ == "__main__":
    sys.exit(main())
