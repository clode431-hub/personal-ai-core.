/**
 * Multi-modal content generator.
 * Produces ready-to-use scripts, game loops, music structures, and video outlines
 * from a single natural-language request.
 */

export type ContentKind = "game" | "music" | "video" | "script" | "website";

export type GeneratedContent = {
  kind: ContentKind;
  title: string;
  description: string;
  files: { path: string; content: string }[];
  notes: string[];
};

function detectKind(text: string): ContentKind {
  const t = text.toLowerCase();
  if (/игра|game|pygame|unity|godot/.test(t)) return "game";
  if (/музык|music|трек|мелодия|midi/.test(t)) return "music";
  if (/видео|video|ролик|сценарий/.test(t)) return "video";
  if (/сайт|website|лендинг|landing/.test(t)) return "website";
  return "script";
}

function gameContent(title: string): GeneratedContent {
  return {
    kind: "game",
    title,
    description: "Простая игра на Python (Pygame) с основным циклом.",
    files: [
      {
        path: "game.py",
        content: `import pygame
import sys

pygame.init()
W, H = 800, 600
screen = pygame.display.set_mode((W, H))
pygame.display.set_caption("${title}")
clock = pygame.time.Clock()

player = pygame.Rect(W//2 - 20, H - 60, 40, 40)
speed = 5

while True:
    for event in pygame.event.get():
        if event.type == pygame.QUIT:
            pygame.quit()
            sys.exit()
    keys = pygame.key.get_pressed()
    if keys[pygame.K_LEFT]: player.x -= speed
    if keys[pygame.K_RIGHT]: player.x += speed
    player.x = max(0, min(W - 40, player.x))
    screen.fill((14, 14, 12))
    pygame.draw.rect(screen, (124, 58, 237), player)
    pygame.display.flip()
    clock.tick(60)
`,
      },
    ],
    notes: ["pip install pygame", "python game.py"],
  };
}

function musicContent(title: string): GeneratedContent {
  return {
    kind: "music",
    title,
    description: "Структура трека + простой MIDI-подобный скрипт.",
    files: [
      {
        path: "track.py",
        content: `# Simple procedural melody for ${title}
import random

notes = ["C4", "D4", "E4", "G4", "A4"]
melody = [random.choice(notes) for _ in range(16)]
print("Melody:", " ".join(melody))
print("Tempo: 120 BPM")
print("Structure: Intro (4) - Main (8) - Outro (4)")
`,
      },
    ],
    notes: ["Можно экспортировать в MIDI через mido или использовать в DAW"],
  };
}

function videoContent(title: string): GeneratedContent {
  return {
    kind: "video",
    title,
    description: "Сценарий короткого ролика.",
    files: [
      {
        path: "script.md",
        content: `# ${title}

## Сцена 1 (0–5 сек)
Визуал: крупный план, тёмный фон, мягкий свет.
Текст: «${title}»

## Сцена 2 (5–15 сек)
Визуал: демонстрация основной идеи.
Текст: короткое объяснение.

## Сцена 3 (15–20 сек)
Визуал: финальный кадр + призыв.
Текст: «Начни сейчас»

## Звук
Спокойная фоновая музыка, без резких переходов.
`,
      },
    ],
    notes: ["Можно отдать в CapCut / DaVinci / Runway"],
  };
}

export function generateContent(request: string): GeneratedContent {
  const kind = detectKind(request);
  const title = request.slice(0, 60).replace(/[?!.]/g, "").trim() || "Контент";
  if (kind === "game") return gameContent(title);
  if (kind === "music") return musicContent(title);
  if (kind === "video") return videoContent(title);
  return {
    kind: "script",
    title,
    description: "Текстовый сценарий или план.",
    files: [{ path: "script.md", content: `# ${title}\n\n${request}\n\n## Шаги\n1. Определи цель\n2. Собери материалы\n3. Создай черновик\n4. Улучши\n` }],
    notes: ["Готово к редактированию"],
  };
}
