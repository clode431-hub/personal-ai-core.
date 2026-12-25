"""Очистка JSONL-корпуса с сохранением метаданных и структуры абзацев."""
import argparse
import hashlib
import html
import json
import re
from pathlib import Path


def clean_text(value):
    value = html.unescape(value)
    value = re.sub(r"(?is)<(script|style)\b.*?</\1\s*>", " ", value)
    value = re.sub(r"(?s)<[^>]*>", " ", value)
    paragraphs = []
    for part in re.split(r"(?:\r?\n\s*){2,}", value):
        part = re.sub(r"[ \t\f\v]+", " ", part)
        part = re.sub(r" *\r?\n *", " ", part).strip()
        if part:
            paragraphs.append(part)
    return "\n\n".join(paragraphs)


def clean_file(source, output, report, min_chars=500):
    source, output, report = Path(source), Path(output), Path(report)
    output.parent.mkdir(parents=True, exist_ok=True)
    report.parent.mkdir(parents=True, exist_ok=True)

    seen, kept = set(), 0
    removed_short = removed_duplicates = errors = 0
    total_chars = 0

    tmp = output.with_name(output.name + ".tmp")
    with source.open(encoding="utf-8") as src, tmp.open("w", encoding="utf-8") as dst:
        for number, line in enumerate(src, 1):
            if not line.strip():
                continue
            try:
                item = json.loads(line)
                if not isinstance(item, dict) or not isinstance(item.get("text"), str):
                    raise ValueError("ожидается объект с текстовым полем text")
                text = clean_text(item["text"])
            except (json.JSONDecodeError, ValueError, TypeError) as exc:
                errors += 1
                print(f"Строка {number}: {exc}")
                continue

            if len(text) < min_chars:
                removed_short += 1
                continue

            digest = hashlib.sha256(text.casefold().encode("utf-8")).hexdigest()
            if digest in seen:
                removed_duplicates += 1
                continue
            seen.add(digest)

            result = dict(item)
            result["text"] = text
            result["sha256"] = digest
            dst.write(json.dumps(result, ensure_ascii=False) + "\n")
            kept += 1
            total_chars += len(text)

    tmp.replace(output)
    summary = (
        f"Источник: {source}\n"
        f"Результат: {output}\n"
        f"Сохранено документов: {kept}\n"
        f"Символов текста: {total_chars}\n"
        f"Удалено коротких: {removed_short}\n"
        f"Удалено дубликатов: {removed_duplicates}\n"
        f"Ошибочных строк: {errors}\n"
    )
    report.write_text(summary, encoding="utf-8")
    print(summary)
    return kept


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", default="data/corpus/raw/science_sample.jsonl")
    parser.add_argument("--output", default="data/corpus/clean/science_clean.jsonl")
    parser.add_argument("--report", default="data/corpus/reports/science_clean_report.txt")
    parser.add_argument("--min-chars", type=int, default=500)
    args = parser.parse_args()
    if args.min_chars < 0:
        parser.error("--min-chars не может быть отрицательным")
    clean_file(args.input, args.output, args.report, args.min_chars)


if __name__ == "__main__":
    main()
