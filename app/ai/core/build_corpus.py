"""Объединение JSONL-корпусов с дедупликацией и сохранением provenance."""
import argparse
import hashlib
import json
import re
from pathlib import Path


def normalize(text):
    return re.sub(r"\s+", " ", text).strip().casefold()


def build(inputs, output, report):
    output = Path(output)
    report = Path(report)
    output.parent.mkdir(parents=True, exist_ok=True)
    report.parent.mkdir(parents=True, exist_ok=True)

    seen = set()
    stats = {
        "input_files": [],
        "documents_read": 0,
        "documents_saved": 0,
        "duplicates": 0,
        "empty_text": 0,
        "invalid_lines": 0,
        "missing_language": 0,
        "missing_source": 0,
        "missing_license_status": 0,
    }

    tmp = output.with_name(output.name + ".tmp")

    try:
        with tmp.open("w", encoding="utf-8") as dst:
            for source_path in inputs:
                source_path = Path(source_path)
                file_stats = {"path": str(source_path), "read": 0, "saved": 0}
                stats["input_files"].append(file_stats)

                with source_path.open(encoding="utf-8") as src:
                    for number, line in enumerate(src, 1):
                        if not line.strip():
                            continue
                        stats["documents_read"] += 1
                        file_stats["read"] += 1

                        try:
                            row = json.loads(line)
                        except json.JSONDecodeError as exc:
                            stats["invalid_lines"] += 1
                            raise ValueError(
                                f"{source_path}:{number}: invalid JSON: {exc}"
                            ) from exc

                        text = row.get("text")
                        if not isinstance(text, str) or not text.strip():
                            stats["empty_text"] += 1
                            continue

                        key = hashlib.sha256(
                            normalize(text).encode("utf-8")
                        ).hexdigest()

                        if key in seen:
                            stats["duplicates"] += 1
                            continue

                        seen.add(key)
                        record = dict(row)
                        record["text"] = text.strip()
                        record["sha256_normalized"] = key

                        for field in (
                            "language", "source", "source_project",
                            "license_status", "license"
                        ):
                            if not record.get(field):
                                stats_key = {
                                    "language": "missing_language",
                                    "source": "missing_source",
                                    "source_project": None,
                                    "license_status": "missing_license_status",
                                    "license": None,
                                }[field]
                                if stats_key:
                                    stats[stats_key] += 1

                        dst.write(json.dumps(record, ensure_ascii=False) + "\n")
                        stats["documents_saved"] += 1
                        file_stats["saved"] += 1

        tmp.replace(output)
    except Exception:
        tmp.unlink(missing_ok=True)
        raise

    report.write_text(
        json.dumps(stats, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", nargs="+", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--report", required=True)
    args = parser.parse_args()

    stats = build(args.input, args.output, args.report)
    print(json.dumps(stats, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
