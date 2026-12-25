"""Сборка промпта в пределах бюджета токенов."""
from app.ai.core.bpe import BOS

NAMES = {"user": "Пользователь", "assistant": "Ассистент"}


def turn(role, content):
    return f"{NAMES[role]}: {content}\n"


def build_prompt(tokenizer, message, history=(), memories=(), budget=200):
    """Приоритет: текущее сообщение, затем память (до 1/4), затем свежая история.

    history: [(role, content)] от старых к новым, без текущего сообщения.
    """
    tail = tokenizer.encode(turn("user", message) + f"{NAMES['assistant']}:")
    room = budget - 1
    if len(tail) >= room:
        return [BOS] + tail[-room:]
    room -= len(tail)
    memory_ids, memory_room = [], min(room, budget // 4)
    for item in memories:
        ids = tokenizer.encode(f"Факт: {item}\n")
        if len(ids) <= memory_room:
            memory_ids += ids
            memory_room -= len(ids)
    room -= len(memory_ids)
    past = []
    for role, content in reversed(list(history)):
        ids = tokenizer.encode(turn(role, content))
        if len(ids) > room:
            break
        past = ids + past
        room -= len(ids)
    return [BOS] + memory_ids + past + tail
