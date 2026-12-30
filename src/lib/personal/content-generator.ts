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
    description: "Готовая игра на Python (Pygame) с очками, объектами и управлением. Запусти и играй.",
    files: [
      {
        path: "game.py",
        content: `import pygame
import sys
import random

pygame.init()
W, H = 800, 600
screen = pygame.display.set_mode((W, H))
pygame.display.set_caption("${title}")
clock = pygame.time.Clock()
font = pygame.font.SysFont(None, 36)

player = pygame.Rect(W//2 - 20, H - 80, 40, 40)
speed = 6
score = 0
items = []

def spawn():
    items.append(pygame.Rect(random.randint(0, W-30), -30, 30, 30))

spawn()

while True:
    for event in pygame.event.get():
        if event.type == pygame.QUIT:
            pygame.quit()
            sys.exit()
    keys = pygame.key.get_pressed()
    if keys[pygame.K_LEFT] or keys[pygame.K_a]: player.x -= speed
    if keys[pygame.K_RIGHT] or keys[pygame.K_d]: player.x += speed
    player.x = max(0, min(W - 40, player.x))
    if random.random() < 0.02:
        spawn()
    for item in items[:]:
        item.y += 4
        if item.colliderect(player):
            items.remove(item)
            score += 1
        elif item.y > H:
            items.remove(item)
    screen.fill((14, 14, 12))
    pygame.draw.rect(screen, (124, 58, 237), player)
    for item in items:
        pygame.draw.rect(screen, (192, 132, 252), item)
    screen.blit(font.render(f"Score: {score}", True, (245, 240, 232)), (16, 16))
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
    description: "Готовая структура трека с мелодией и секциями. Можно использовать как основу.",
    files: [
      {
        path: "track.py",
        content: `# Procedural melody for ${title}
import random

SCALE = ["C4", "D4", "E4", "G4", "A4", "C5"]
STRUCTURE = [("Intro", 4), ("Main", 8), ("Bridge", 4), ("Main", 8), ("Outro", 4)]

def phrase(length):
    return [random.choice(SCALE) for _ in range(length)]

print(f"# {title}")
print("Tempo: 120 BPM")
print("Key: C major")
print()
for name, length in STRUCTURE:
    notes = phrase(length)
    print(f"## {name} ({length} bars)")
    print(" ".join(notes))
    print()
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

## Сцена 1 — Хук (0–4 сек)
Визуал: крупный план, тёмный фон, мягкий свет.
Текст на экране: «${title}»
Голос: короткий вопрос или утверждение.

## Сцена 2 — Суть (4–14 сек)
Визуал: демонстрация идеи или продукта.
Текст: 1–2 предложения, что это и зачем.
Голос: спокойное объяснение.

## Сцена 3 — Призыв (14–20 сек)
Визуал: финальный кадр, логотип или действие.
Текст: «Начни сейчас» / «Попробуй»
Голос: короткий призыв.

## Звук
Спокойная фоновая музыка. Без резких переходов. Голос ровный.
`,
      },
    ],
    notes: ["Можно отдать в CapCut / DaVinci / Runway"],
  };
}


function websiteContent(title: string): GeneratedContent {
  return {
    kind: "website",
    title,
    description: "Готовый одностраничный сайт с современным дизайном. Открой и используй.",
    files: [
      {
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; background: #0e0e0c; color: #f5f0e8; }
    .wrap { max-width: 720px; margin: 0 auto; padding: 64px 24px; }
    h1 { font-size: 48px; margin: 0 0 16px; }
    p { opacity: 0.75; line-height: 1.6; }
    .btn { display: inline-block; margin-top: 24px; background: #7c3aed; color: white; padding: 12px 24px; border-radius: 999px; text-decoration: none; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>${title}</h1>
    <p>Готовый одностраничный сайт. Замени текст, добавь свои данные и залей на хостинг.</p>
    <a class="btn" href="#">Начать</a>
  </div>
</body>
</html>
`,
      },
    ],
    notes: ["Открой index.html в браузере", "Можно залить на Vercel, Netlify или любой хостинг", "Замени текст и стиль под себя"],
  };
}

export function generateContent(request: string): GeneratedContent {
  const kind = detectKind(request);
  const title = request.slice(0, 60).replace(/[?!.]/g, "").trim() || "Контент";
  if (kind === "game") return gameContent(title);
  if (kind === "music") return musicContent(title);
  if (kind === "video") return videoContent(title);
  if (kind === "website") return websiteContent(title);
  return {
    kind: "script",
    title,
    description: "Текстовый сценарий или план.",
    files: [{ path: "script.md", content: `# ${title}\n\n${request}\n\n## Цель\nОпредели, что должно получиться в итоге.\n\n## Шаги\n1. Собери материалы и ограничения\n2. Создай черновик\n3. Проверь и улучши\n4. Зафиксируй результат\n` }],
    notes: ["Готово к редактированию", "Можно использовать как основу для кода или контента"],
  };
}
