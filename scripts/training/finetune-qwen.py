#!/usr/bin/env python3
"""Fine-tune an open base model on a reviewed PERSONAL AI dataset.

This does not create Claude, Astra or Grok. Those weights are closed and
cannot be reproduced here. It adapts an open model such as Qwen3 to your
approved examples with LoRA, then you serve the result through llama.cpp.

Usage:
  python3 scripts/training/finetune-qwen.py data/train.jsonl
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path


def fail(message: str) -> None:
    print(message, file=sys.stderr)
    raise SystemExit(2)


def load_pairs(path: Path) -> list[dict[str, str]]:
    validator = Path(__file__).with_name("validate-dataset.mjs")
    check = subprocess.run(
        ["node", str(validator), str(path)],
        capture_output=True,
        text=True,
    )
    if check.returncode != 0:
        fail(check.stdout or check.stderr or "dataset failed validation")

    pairs: list[dict[str, str]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        item = json.loads(line)
        if item.get("split") != "train" or item.get("status") != "approved":
            continue
        pairs.append({"prompt": item["prompt"], "target": item["target"]})
    if len(pairs) < 32:
        fail(f"need at least 32 approved train pairs, got {len(pairs)}")
    return pairs


def main() -> None:
    if len(sys.argv) != 2:
        fail("usage: python3 scripts/training/finetune-qwen.py <dataset.jsonl>")
    dataset = Path(sys.argv[1])
    if not dataset.is_file():
        fail(f"dataset not found: {dataset}")

    pairs = load_pairs(dataset)
    try:
        import torch
        from peft import LoraConfig, get_peft_model
        from transformers import AutoModelForCausalLM, AutoTokenizer, Trainer, TrainingArguments
    except ImportError:
        fail(
            "missing trainer packages. Install on the GPU machine:\n"
            "  python3 -m pip install torch transformers peft datasets accelerate"
        )

    base = sys.argv and __import__("os").environ.get("BASE_MODEL", "Qwen/Qwen3-1.7B")
    out = Path(__import__("os").environ.get("OUTPUT_DIR", "adapters/personal-lora"))
    out.mkdir(parents=True, exist_ok=True)

    tokenizer = AutoTokenizer.from_pretrained(base)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    model = AutoModelForCausalLM.from_pretrained(base, torch_dtype=torch.float16)
    model = get_peft_model(
        model,
        LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, task_type="CAUSAL_LM"),
    )

    class Pairs(torch.utils.data.Dataset):
        def __len__(self) -> int:
            return len(pairs)

        def __getitem__(self, index: int) -> dict[str, torch.Tensor]:
            item = pairs[index]
            text = f"Пользователь: {item['prompt']}\nАссистент: {item['target']}"
            encoded = tokenizer(text, truncation=True, max_length=1024, padding="max_length")
            encoded["labels"] = encoded["input_ids"].copy()
            return {key: torch.tensor(value) for key, value in encoded.items()}

    trainer = Trainer(
        model=model,
        args=TrainingArguments(
            output_dir=str(out),
            per_device_train_batch_size=1,
            gradient_accumulation_steps=8,
            num_train_epochs=1,
            learning_rate=2e-4,
            logging_steps=10,
            save_strategy="epoch",
            report_to=[],
        ),
        train_dataset=Pairs(),
    )
    trainer.train()
    model.save_pretrained(out)
    tokenizer.save_pretrained(out)
    print(f"adapter saved to {out}. Base weights were not rewritten.")
    print("This adapter improves the open base on your data. It is not Claude, Astra or Grok.")


if __name__ == "__main__":
    main()
