import json
import time
import hashlib
import urllib.parse
import urllib.request
from pathlib import Path

CONFIG = {
    "ru": {
        "api": "https://ru.wikipedia.org/w/api.php",
        "categories": ["Категория:Наука", "Категория:Математика",
                       "Категория:История", "Категория:Программирование",
                       "Категория:Русский язык"],
    },
    "en": {
        "api": "https://en.wikipedia.org/w/api.php",
        "categories": ["Category:Science", "Category:Mathematics",
                       "Category:History", "Category:Computer science",
                       "Category:English language"],
    },
}

OUT = Path("data/corpus/raw")
MIN_CHARS = 1000
MAX_ARTICLES = 500
MAX_PER_CATEGORY = 100
PAUSE = 2


def request(api, params):
    url = api + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(
        url, headers={"User-Agent": "PersonalAICore/0.1"}
    )
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=40) as response:
                return json.load(response)
        except Exception:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)


def get_pages(api, category, limit):
    data = request(api, {
        "action": "query",
        "list": "categorymembers",
        "cmtitle": category,
        "cmnamespace": 0,
        "cmlimit": min(limit, 500),
        "format": "json",
    })
    return data.get("query", {}).get("categorymembers", [])


def get_extracts(api, page_ids):
    data = request(api, {
        "action": "query",
        "pageids": "|".join(str(x) for x in page_ids),
        "prop": "extracts",
        "explaintext": 1,
        "format": "json",
    })
    return data.get("query", {}).get("pages", {})


def save_article(out, page, lang, category, seen):
    text = page.get("extract", "").strip()
    title = page.get("title", "")

    if len(text) < MIN_CHARS:
        return False

    digest = hashlib.sha256(text.casefold().encode("utf-8")).hexdigest()
    if digest in seen:
        return False

    seen.add(digest)
    base = CONFIG[lang]["api"].replace("/w/api.php", "")
    item = {
        "title": title,
        "text": text,
        "language": lang,
        "source": "Wikipedia",
        "url": base + "/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
        "category": category,
        "sha256": digest,
    }
    out.write(json.dumps(item, ensure_ascii=False) + "\n")
    out.flush()
    return True


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    seen = set()
    total = 0

    for lang, cfg in CONFIG.items():
        path = OUT / f"wikipedia_{lang}.jsonl"
        with path.open("w", encoding="utf-8") as out:
            print(f"\nЯзык: {lang}")
            for category in cfg["categories"]:
                if total >= MAX_ARTICLES:
                    break
                try:
                    pages = get_pages(
                        cfg["api"], category, MAX_PER_CATEGORY
                    )
                    ids = [p["pageid"] for p in pages]
                    extracts = get_extracts(cfg["api"], ids)
                    for page in extracts.values():
                        if total >= MAX_ARTICLES:
                            break
                        if save_article(out, page, lang, category, seen):
                            total += 1
                            print(
                                f"  + {page.get('title', '')} "
                                f"({len(page.get('extract', ''))} символов)"
                            )
                    time.sleep(PAUSE)
                except Exception as error:
                    print(f"  Ошибка {category}: {error}")
                    time.sleep(5)

    print(f"\nВсего сохранено: {total}")
    print("Файлы:", OUT / "wikipedia_ru.jsonl",
          OUT / "wikipedia_en.jsonl")


if __name__ == "__main__":
    main()


def get_all_category_pages(api, category, limit):
    pages = []
    continuation = {}

    while len(pages) < limit:
        params = {
            "action": "query",
            "list": "categorymembers",
            "cmtitle": category,
            "cmnamespace": 0,
            "cmlimit": min(100, limit - len(pages)),
            "format": "json",
        }
        params.update(continuation)
        data = request(api, params)
        batch = data.get("query", {}).get("categorymembers", [])
        pages.extend(batch)

        continuation = data.get("continue", {})
        if not continuation or not batch:
            break

        time.sleep(PAUSE)

    return pages


def get_subcategories(api, category):
    data = request(api, {
        "action": "query",
        "list": "categorymembers",
        "cmtitle": category,
        "cmtype": "subcat",
        "cmlimit": 100,
        "format": "json",
    })
    result = []
    for item in data.get("query", {}).get("categorymembers", []):
        name = item["title"]
        if not any(x in name.lower() for x in (
            "википедия:", "портал:", "персоналии:",
            "списки:", "незавершённые статьи"
        )):
            result.append(name)
    return result


def is_valid_category(name, lang):
    name = name.casefold()
    excluded = {
        "ru": ["википедия:", "портал:", "персоналии:",
               "списки:", "незавершённые статьи", "категории научной тематики", "об учёных", "персоналии",
               "по местоположению", "по времени"],
        "en": ["wikipedia:", "portal:", "people in science",
               "lists", "incomplete", "by location",
               "by year", "quotations", "science occupations", "scientists by", "people by occupation"],
    }
    return not any(word in name for word in excluded[lang])



def collect_category_tree(api, root, lang, max_depth=2):
    queue = [(root, 0)]
    visited = set()
    categories = []
    while queue:
        category, depth = queue.pop(0)
        if category in visited:
            continue
        visited.add(category)
        if is_valid_category(category, lang):
            categories.append(category)
        if depth < max_depth:
            for child in get_subcategories(api, category):
                if child not in visited and is_valid_category(child, lang):
                    queue.append((child, depth + 1))
        time.sleep(PAUSE)
    return categories
