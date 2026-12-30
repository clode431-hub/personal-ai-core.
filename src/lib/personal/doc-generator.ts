/**
 * Documentation generator for Personal AI Core.
 * Creates README, API docs, and architecture diagrams from project structure.
 */

export type DocSection = {
  title: string;
  content: string;
};

export type Documentation = {
  readme: string;
  api: string;
  architecture: string;
};

export function generateDocs(projectName: string, description: string): Documentation {
  const readme = `# ${projectName}

${description}

## Установка

\`\`\`bash
npm install
\`\`\`

## Запуск

\`\`\`bash
npm run dev
\`\`\`

## Структура

- \`src/\` — исходный код
- \`tests/\` — тесты
- \`docs/\` — документация

## Лицензия

MIT
`;

  const api = `# API Reference

## Endpoints

### POST /api/chat

Отправить сообщение.

**Request:**
\`\`\`json
{
  "message": "string",
  "context": "string"
}
\`\`\`

**Response:**
\`\`\`json
{
  "reply": "string",
  "sources": []
}
\`\`\`
`;

  const architecture = `# Архитектура

\`\`\`
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Client    │────▶│  API Layer  │────▶│  Services   │
└─────────────┘     └─────────────┘     └─────────────┘
                                              │
                                              ▼
                                        ┌─────────────┐
                                        │   Storage   │
                                        └─────────────┘
\`\`\`

## Компоненты

- **Client** — веб-интерфейс
- **API Layer** — маршрутизация запросов
- **Services** — бизнес-логика
- **Storage** — хранение данных
`;

  return { readme, api, architecture };
}
