"""BM25-поиск по записям памяти одного пользователя (без внешних моделей)."""
import math
import re
from collections import Counter


def terms(text):
    # Обрезка до 5 букв — грубая замена морфологии для русского и английского.
    return [w[:5] for w in re.findall(r"\w+", text.casefold().replace("ё", "е")) if len(w) > 2]


def top_memories(query, items, k=3, k1=1.5, b=0.75):
    """items: тексты ТОЛЬКО текущего пользователя. Возвращает до k релевантных."""
    docs = [Counter(terms(item)) for item in items]
    if not docs:
        return []
    average = sum(sum(d.values()) for d in docs) / len(docs) or 1
    df = Counter(t for d in docs for t in d)
    scored = []
    for index, doc in enumerate(docs):
        length, score = sum(doc.values()), 0.0
        for term in set(terms(query)):
            tf = doc.get(term, 0)
            if tf:
                idf = math.log(1 + (len(docs) - df[term] + 0.5) / (df[term] + 0.5))
                score += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * length / average))
        if score > 0:
            scored.append((-score, index))
    return [items[i] for _, i in sorted(scored)[:k]]
