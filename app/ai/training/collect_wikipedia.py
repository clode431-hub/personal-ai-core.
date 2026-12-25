import json
import time
import urllib.parse
import urllib.request
import urllib.error
from pathlib import Path

API = "https://ru.wikipedia.org/w/api.php"
HEADERS = {"User-Agent": "PersonalAICore/0.1 (personal research)"}

CATEGORIES = [
    "Категория:Наука",
    "Категория:Математика",
    "Категория:История",
    "Категория:Программирование",
    "Категория:Русский язык",
]

OUTPUT = Path("data/corpus/raw/wikipedia_sample.jsonl")
MIN_CHARS = 1000
PER_CATEGORY = 12


def request(params):
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.load(response)


OUTPUT.parent.mkdir(parents=True, exist_ok=True)
seen = set()
saved = 0

with OUTPUT.open("w", encoding="utf-8") as out:
    for category in CATEGORIES:
        print(f"\nКатегория: {category}")

        try:
            data = request({
                "action": "query",
                "generator": "categorymembers",
                "gcmtitle": category,
                "gcmnamespace": 0,
                "gcmlimit": PER_CATEGORY,
                "prop": "extracts",
                "explaintext": 1,
                "exlimit": "max",
                "format": "json",
                "formatversion": 2,
            })

            pages = data.get("query", {}).get("pages", [])

            for page in pages:
                title = page.get("title", "")
                text = page.get("extract", "").strip()

                if len(text) < MIN_CHARS:
                    continue

                digest = __import__("hashlib").sha256(
                    text.casefold().encode("utf-8")
                ).hexdigest()

                if digest in seen:
                    continue

                seen.add(digest)

                item = {
                    "title": title,
                    "text": text,
                    "source": "Russian Wikipedia",
                    "url": "https://ru.wikipedia.org/wiki/" +
                           urllib.parse.quote(title.replace(" ", "_")),
                    "license": "CC BY-SA / GFDL; verify applicable terms",
                    "category": category,
                }

                out.write(json.dumps(item, ensure_ascii=False) + "\n")
                out.flush()
                saved += 1
                print(f"  + {title}: {len(text)} символов")

        except Exception as error:
            print("  Ошибка:", error)

        time.sleep(3)

print(f"\nВсего новых статей: {saved}")
print(f"Файл: {OUTPUT}")
