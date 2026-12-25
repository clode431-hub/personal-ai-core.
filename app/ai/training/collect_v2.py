"""Сбор Wikipedia: постраничный обход категории, одна статья на запрос.

python -m app.ai.training.collect_v2 --lang ru --category "Категория:Математика" \
    --limit 200 --contact you@example.com --out data/corpus/raw/ru.jsonl
"""
import argparse
import hashlib
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path


def http_fetch(lang, params, contact, attempts=4):
    query = urllib.parse.urlencode({**params, "format": "json", "formatversion": 2, "maxlag": 5})
    request = urllib.request.Request(f"https://{lang}.wikipedia.org/w/api.php?{query}",
                                     headers={"User-Agent": f"PersonalAICore/0.2 ({contact})"})
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(request, timeout=40) as response:
                data = json.load(response)
            if "error" in data:
                raise RuntimeError(data["error"].get("info", data["error"]))
            return data
        except Exception:
            if attempt == attempts - 1:
                raise
            time.sleep(5 * 2 ** attempt)


def walk(fetch, category, depth):
    """Отдаёт (pageid, category) статей категории и подкатегорий."""
    queue, visited, seen = [(category, 0)], {category}, set()
    while queue:
        name, level = queue.pop(0)
        cursor = {}
        while True:
            data = fetch({"action": "query", "list": "categorymembers", "cmtitle": name,
                          "cmtype": "page|subcat", "cmlimit": 50, **cursor})
            for member in data["query"]["categorymembers"]:
                if member["ns"] == 0 and member["pageid"] not in seen:
                    seen.add(member["pageid"])
                    yield member["pageid"], name
                elif member["ns"] == 14 and level < depth and member["title"] not in visited:
                    visited.add(member["title"])
                    queue.append((member["title"], level + 1))
            if "continue" not in data:
                break
            cursor = data["continue"]


def collect(fetch, lang, category, out, limit, depth=1, min_chars=1000, pause=1.0):
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    known = set()
    known_hashes = set()

    if out.exists():
        with out.open(encoding="utf-8") as f:
            for number, line in enumerate(f, 1):
                if not line.strip():
                    continue
                try:
                    row = json.loads(line)
                    if "pageid" in row:
                        known.add(row["pageid"])
                    digest = row.get("sha256")
                    if not digest and isinstance(row.get("text"), str):
                        digest = hashlib.sha256(row["text"].encode("utf-8")).hexdigest()
                    if digest:
                        known_hashes.add(digest)
                except (json.JSONDecodeError, TypeError) as exc:
                    raise ValueError(f"{out}: повреждена строка {number}: {exc}") from exc

    saved = 0
    with out.open("a", encoding="utf-8") as f:
        for pageid, source in walk(fetch, category, depth):
            if saved >= limit:
                break
            if pageid in known:
                continue

            data = fetch({
                "action": "query",
                "prop": "extracts|revisions",
                "explaintext": 1,
                "rvprop": "ids|timestamp",
                "pageids": pageid,
            })
            pages = data.get("query", {}).get("pages", [])
            if not pages or pages[0].get("missing"):
                continue

            page = pages[0]
            text = page.get("extract", "").strip()
            if len(text) < min_chars:
                continue

            digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
            if digest in known_hashes:
                known.add(pageid)
                continue

            revisions = page.get("revisions") or []
            revision = revisions[0] if revisions else {}
            revid = revision.get("revid")

            record = {
                "pageid": pageid,
                "title": page["title"],
                "text": text,
                "language": lang,
                "category": source,
                "source_project": f"{lang}.wikipedia.org",
                "license_status": "not_individually_verified",
                "url": f"https://{lang}.wikipedia.org/?curid={pageid}",
                "revision_url": (
                    f"https://{lang}.wikipedia.org/w/index.php?oldid={revid}"
                    if revid else None
                ),
                "revid": revid,
                "parentid": revision.get("parentid"),
                "timestamp": revision.get("timestamp"),
                "sha256": digest,
            }
            f.write(json.dumps(record, ensure_ascii=False) + "\n")
            f.flush()
            known.add(pageid)
            known_hashes.add(digest)
            saved += 1
            time.sleep(pause)

    return saved

def main():
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--lang", choices=("ru", "en"), required=True)
    p.add_argument("--category", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--contact", required=True, help="email или URL для User-Agent")
    p.add_argument("--limit", type=int, default=100)
    p.add_argument("--depth", type=int, default=1)
    a = p.parse_args()
    fetch = lambda params: http_fetch(a.lang, params, a.contact)
    print("Сохранено:", collect(fetch, a.lang, a.category, a.out, a.limit, a.depth))


if __name__ == "__main__":
    main()
