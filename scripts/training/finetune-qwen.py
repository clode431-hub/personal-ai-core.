#!/usr/bin/env python3
"""LoRA fine-tuning for a reviewed Qwen-compatible chat model.

Only approved train records contribute gradients. Validation records select
checkpoints; test records are never loaded by this script.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any


def fail(message: str) -> None:
    print(message, file=sys.stderr)
    raise SystemExit(2)


def load_splits(path: Path) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    """Validate the complete JSONL, then return train and validation pairs only."""
    validator = Path(__file__).with_name("validate-dataset.mjs")
    check = subprocess.run(
        ["node", str(validator), str(path)],
        capture_output=True,
        text=True,
        check=False,
    )
    if check.returncode != 0:
        fail(check.stdout or check.stderr or "dataset failed validation")

    train: list[dict[str, str]] = []
    validation: list[dict[str, str]] = []
    for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        item = json.loads(line)
        if item.get("status") != "approved":
            continue
        pair = {"prompt": item["prompt"], "target": item["target"]}
        if item["split"] == "train":
            train.append(pair)
        elif item["split"] == "validation":
            validation.append(pair)
        # The test split is deliberately not retained or passed to Trainer.

    if len(train) < 32:
        fail(f"need at least 32 approved train pairs, got {len(train)}")
    if len(validation) < 4:
        fail(f"need at least 4 approved validation pairs, got {len(validation)}")
    return train, validation


def encode_pair(tokenizer: Any, prompt: str, target: str, max_length: int = 2048) -> dict[str, list[int]]:
    """Build chat-template tokens and mask prompt tokens from the loss."""
    if not prompt.strip() or not target.strip():
        raise ValueError("prompt and target must be non-empty")
    if not getattr(tokenizer, "chat_template", None):
        raise ValueError("base tokenizer must provide a chat_template")

    prompt_ids = tokenizer.apply_chat_template(
        [{"role": "user", "content": prompt}],
        tokenize=True,
        add_generation_prompt=True,
    )
    full_ids = tokenizer.apply_chat_template(
        [
            {"role": "user", "content": prompt},
            {"role": "assistant", "content": target},
        ],
        tokenize=True,
        add_generation_prompt=False,
    )
    prompt_ids = list(prompt_ids)
    full_ids = list(full_ids)
    if full_ids[: len(prompt_ids)] != prompt_ids:
        raise ValueError("chat template does not preserve the prompt prefix")

    target_ids = full_ids[len(prompt_ids) :]
    if not target_ids:
        raise ValueError("target produced no trainable tokens")
    if len(target_ids) >= max_length:
        raise ValueError(f"target exceeds max_length={max_length}; shorten or split this answer")

    prompt_budget = max_length - len(target_ids)
    # Keep the most recent prompt context while never truncating the answer.
    kept_prompt = prompt_ids[-prompt_budget:]
    input_ids = kept_prompt + target_ids
    labels = ([-100] * len(kept_prompt)) + target_ids
    return {
        "input_ids": input_ids,
        "attention_mask": [1] * len(input_ids),
        "labels": labels,
    }


def main() -> None:
    if len(sys.argv) != 2:
        fail("usage: python3 scripts/training/finetune-qwen.py <dataset.jsonl>")
    dataset_path = Path(sys.argv[1])
    if not dataset_path.is_file():
        fail(f"dataset not found: {dataset_path}")

    train_pairs, validation_pairs = load_splits(dataset_path)
    try:
        import torch
        from peft import LoraConfig, get_peft_model
        from transformers import (
            AutoModelForCausalLM,
            AutoTokenizer,
            DataCollatorForSeq2Seq,
            Trainer,
            TrainingArguments,
        )
    except ImportError:
        fail(
            "missing trainer packages. Install on the training machine:\n"
            "  python3 -m pip install torch transformers peft accelerate"
        )

    if not torch.cuda.is_available():
        fail("CUDA GPU is required for this training profile; no weights were changed.")

    base_model = os.environ.get("BASE_MODEL", "Qwen/Qwen3-1.7B").strip()
    output_dir = Path(os.environ.get("OUTPUT_DIR", "adapters/personal-lora"))
    max_length = int(os.environ.get("MAX_LENGTH", "2048"))
    epochs = int(os.environ.get("NUM_EPOCHS", "2"))
    grad_accum = int(os.environ.get("GRAD_ACCUM", "8"))
    lora_rank = int(os.environ.get("LORA_RANK", "16"))
    learning_rate = float(os.environ.get("LEARNING_RATE", "0.0001"))
    if max_length < 128 or max_length > 8192:
        fail("MAX_LENGTH must be between 128 and 8192")
    if epochs < 1 or epochs > 10:
        fail("NUM_EPOCHS must be between 1 and 10")
    if grad_accum < 1 or grad_accum > 128:
        fail("GRAD_ACCUM must be between 1 and 128")
    if lora_rank not in (4, 8, 16, 32, 64):
        fail("LORA_RANK must be one of 4, 8, 16, 32, 64")
    if not 1e-6 <= learning_rate <= 5e-4:
        fail("LEARNING_RATE must be between 0.000001 and 0.0005")
    if not base_model:
        fail("BASE_MODEL must not be empty")

    tokenizer = AutoTokenizer.from_pretrained(base_model, trust_remote_code=False)
    if not getattr(tokenizer, "chat_template", None):
        fail("the selected tokenizer has no chat_template; refusing to train on an improvised format")
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    tokenizer.padding_side = "right"

    dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    model = AutoModelForCausalLM.from_pretrained(
        base_model,
        torch_dtype=dtype,
        trust_remote_code=False,
    )
    model.config.use_cache = False
    model = get_peft_model(
        model,
        LoraConfig(
            r=lora_rank,
            lora_alpha=lora_rank * 2,
            lora_dropout=0.05,
            target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
            task_type="CAUSAL_LM",
        ),
    )

    class EncodedPairs(torch.utils.data.Dataset):
        def __init__(self, pairs: list[dict[str, str]]) -> None:
            self.rows = [
                encode_pair(tokenizer, pair["prompt"], pair["target"], max_length)
                for pair in pairs
            ]

        def __len__(self) -> int:
            return len(self.rows)

        def __getitem__(self, index: int) -> dict[str, list[int]]:
            return self.rows[index]

    train_data = EncodedPairs(train_pairs)
    validation_data = EncodedPairs(validation_pairs)
    output_dir.mkdir(parents=True, exist_ok=True)

    trainer = Trainer(
        model=model,
        args=TrainingArguments(
            output_dir=str(output_dir),
            per_device_train_batch_size=1,
            per_device_eval_batch_size=1,
            gradient_accumulation_steps=grad_accum,
            num_train_epochs=epochs,
            learning_rate=learning_rate,
            warmup_ratio=0.05,
            weight_decay=0.01,
            logging_steps=10,
            eval_strategy="epoch",
            save_strategy="epoch",
            save_total_limit=2,
            load_best_model_at_end=True,
            metric_for_best_model="eval_loss",
            greater_is_better=False,
            gradient_checkpointing=True,
            fp16=dtype == torch.float16,
            bf16=dtype == torch.bfloat16,
            report_to=[],
            seed=42,
            data_seed=42,
        ),
        train_dataset=train_data,
        eval_dataset=validation_data,
        data_collator=DataCollatorForSeq2Seq(
            tokenizer=tokenizer,
            model=model,
            label_pad_token_id=-100,
            pad_to_multiple_of=8,
        ),
    )
    trainer.train()
    trainer.save_model(str(output_dir))
    tokenizer.save_pretrained(output_dir)
    print(f"Best validation-loss adapter saved to {output_dir}.")
    print(f"Run config: epochs={epochs}, max_length={max_length}, grad_accum={grad_accum}, lora_rank={lora_rank}, learning_rate={learning_rate:g}.")
    print("Only approved train records contributed gradients; validation selected checkpoints.")
    print("The held-out test split was not used. Run a separate benchmark before promotion.")


if __name__ == "__main__":
    main()
