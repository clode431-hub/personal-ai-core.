#!/usr/bin/env python3
"""Create one reviewable Markdown export of PERSONAL AI CORE for DeepSeek.

Run from any directory:
  python3 scripts/export_for_deepseek.py
  python3 scripts/export_for_deepseek.py --output /tmp/PERSONAL_AI_CORE.md
  python3 scripts/export_for_deepseek.py --max-total-mb 60

This script only creates a local file. It never uploads or sends project data.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT = ROOT / "PERSONAL_AI_CORE_DEEPSEEK.md"

SKIP_DIRS = {
    ".git", "node_modules", "dist", ".output", ".vercel", ".next",
    ".turbo", "__pycache__", ".venv", "venv", "coverage", "build",
    "target", ".cache", "playwright-report", "test-results",
}
SKIP_SUFFIXES = {
    ".pem", ".key", ".p12", ".pfx", ".keystore", ".jks", ".ipa", ".apk",
    ".dmg", ".exe", ".dll", ".so", ".dylib", ".bin", ".gguf", ".onnx",
    ".safetensors", ".zip", ".gz", ".jpg", ".jpeg", ".png", ".gif",
    ".webp", ".ico", ".mp3", ".mp4", ".mov", ".pdf", ".sqlite", ".db",
}
SECRET_FILES = {
    ".env", ".env.local", ".env.production", ".env.development",
    "credentials.json", "secrets.json", "id_rsa", "id_ed25519",
}
REDACTIONS = [
    (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----.*?-----END [A-Z ]*PRIVATE KEY-----", re.S), "[REDACTED PRIVATE KEY]"),
    (re.compile(r"\bgh[pousr]_[A-Za-z0-9_]{20,}\b"), "[REDACTED GITHUB TOKEN]"),
    (re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b"), "[REDACTED GITHUB TOKEN]"),
    (re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b"), "[REDACTED API KEY]"),
    (re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{15,}\b"), "[REDACTED SLACK TOKEN]"),
    (re.compile(r"(?i)(authorization\s*:\s*bearer\s+)[A-Za-z0-9._~+/-]+=*"), r"\1[REDACTED]"),
    (re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b"), "[REDACTED JWT]"),
]

def list_project_files() -> list[Path]:
    try:
        result = subprocess.run(
            ["git", "ls-files", "-co", "--exclude-standard", "-z"],
            cwd=ROOT, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        )
        names = [name for name in result.stdout.decode("utf-8", "replace").split("\0") if name]
        return [ROOT / name for name in names]
    except (FileNotFoundError, subprocess.CalledProcessError):
        found: list[Path] = []
        for current, dirs, files in os.walk(ROOT):
            dirs[:] = [name for name in dirs if name not in SKIP_DIRS]
            found.extend(Path(current) / name for name in files)
        return found

def excluded(path: Path, output: Path, max_file_bytes: int) -> bool:
    try:
        rel = path.relative_to(ROOT)
        if path.resolve() == output.resolve():
            return True
        if any(part in SKIP_DIRS for part in rel.parts):
            return True
        name = path.name.lower()
        if name in SECRET_FILES or name.startswith(".env."):
            return True
        if path.suffix.lower() in SKIP_SUFFIXES or name.endswith((".log", ".pyc")):
            return True
        return not path.is_file() or path.stat().st_size > max_file_bytes
    except (OSError, ValueError):
        return True

def read_source(path: Path) -> str | None:
    try:
        data = path.read_bytes()
        if b"\0" in data[:8192]:
            return None
        return data.decode("utf-8-sig")
    except (OSError, UnicodeDecodeError):
        return None

def redact(text: str) -> str:
    for pattern, replacement in REDACTIONS:
        text = pattern.sub(replacement, text)
    return text

def main() -> int:
    parser = argparse.ArgumentParser(description="Export PERSONAL AI CORE into one file for code review.")
    parser.add_argument("--output", default=str(DEFAULT_OUTPUT), help="Output Markdown path.")
    parser.add_argument("--max-file-mb", type=float, default=2.0, help="Skip individual files above this size.")
    parser.add_argument("--max-total-mb", type=float, default=40.0, help="Maximum source text size in the bundle.")
    args = parser.parse_args()

    output = Path(args.output).expanduser()
    if not output.is_absolute():
        output = (ROOT / output).resolve()
    max_file = max(1, int(args.max_file_mb * 1024 * 1024))
    max_total = max(1, int(args.max_total_mb * 1024 * 1024))

    included: list[tuple[str, str, int, str]] = []
    skipped: list[str] = []
    total = 0

    for path in sorted(set(list_project_files()), key=lambda item: item.as_posix().lower()):
        try:
            relative = path.relative_to(ROOT).as_posix()
        except ValueError:
            continue
        if excluded(path, output, max_file):
            skipped.append(relative)
            continue
        content = read_source(path)
        if content is None:
            skipped.append(relative + " (binary or unreadable)")
            continue
        size = len(content.encode("utf-8"))
        if total + size > max_total:
            skipped.append(relative + " (total size limit)")
            continue
        content = redact(content)
        digest = hashlib.sha256(content.encode("utf-8")).hexdigest()
        included.append((relative, content, size, digest))
        total += size

    output.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "# PERSONAL AI CORE — repository export",
        "",
        f"- Included files: {len(included)}",
        f"- Included source size: {total / (1024 * 1024):.2f} MiB",
        f"- Skipped files: {len(skipped)}",
        "",
        "## Instructions for DeepSeek",
        "",
        "Read this entire repository export before proposing changes. Trace actual entry points and call chains across UI, server, local model gateway, memory, orchestration, tools, engineering executor, persistence, deployment, and tests.",
        "For every claimed capability, identify the implementing file and evidence. Distinguish implemented, partially implemented, stubbed, experimental, disconnected, and unverified features. Do not invent model weights, training, API connections, successful builds, or test results.",
        "Return: (1) architecture and data-flow map; (2) verified working features; (3) missing or disconnected features; (4) security and reliability risks; (5) prioritized implementation plan; (6) exact file-by-file patches and tests. Preserve working functionality. Do not turn the modular application into one giant source file.",
        "",
        "## File index",
        "",
    ]
    for relative, _, size, digest in included:
        lines.append(f"- {relative} — {size} bytes — SHA256 {digest}")
    if skipped:
        lines += ["", "## Skipped files", ""]
        lines.extend(f"- {name}" for name in skipped[:500])
        if len(skipped) > 500:
            lines.append(f"- ... plus {len(skipped) - 500} more")
    lines += ["", "---", ""]

    language_by_suffix = {
        ".py": "python", ".js": "javascript", ".mjs": "javascript",
        ".cjs": "javascript", ".ts": "typescript", ".tsx": "tsx",
        ".jsx": "jsx", ".json": "json", ".yml": "yaml", ".yaml": "yaml",
        ".toml": "toml", ".sh": "bash", ".sql": "sql", ".html": "html",
        ".css": "css", ".scss": "scss", ".md": "markdown",
        ".xml": "xml", ".svg": "xml", ".rs": "rust", ".go": "go",
        ".java": "java", ".kt": "kotlin", ".swift": "swift",
        ".cpp": "cpp", ".h": "c", ".hpp": "cpp",
    }
    for relative, content, _, _ in included:
        language = language_by_suffix.get(Path(relative).suffix.lower(), "")
        lines.extend([
            f"## FILE: {relative}",
            "",
            f"~~~{language}",
            content.rstrip("\n"),
            "~~~",
            "",
            "---",
            "",
        ])

    output.write_text("\n".join(lines), encoding="utf-8")
    print(f"Export created: {output}")
    print(f"Included: {len(included)} files; skipped: {len(skipped)}")
    print(f"Bundle size: {output.stat().st_size / (1024 * 1024):.2f} MiB")
    print("Review the bundle for private information before sharing it with DeepSeek.")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
