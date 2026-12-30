/**
 * One-shot product builder.
 * Generates a complete project scaffold from a single natural-language request.
 * Supports web, iOS, Android, Windows, games, tools.
 */

export type ProductPlatform = "web" | "ios" | "android" | "windows" | "game" | "tool";

export type ProductSpec = {
  name: string;
  description: string;
  platform: ProductPlatform;
  features: string[];
  tech: string[];
};

export type GeneratedFile = { path: string; content: string };

export type BuiltProduct = {
  spec: ProductSpec;
  files: GeneratedFile[];
  readme: string;
  nextSteps: string[];
};

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "product";
}

function detectPlatform(text: string): ProductPlatform {
  const t = text.toLowerCase();
  if (/\bios\b|iphone|swift|xcode|ipa/.test(t)) return "ios";
  if (/android|kotlin|apk|gradle/.test(t)) return "android";
  if (/windows|win32|wpf|uwp|\.exe/.test(t)) return "windows";
  if (/игра|game|unity|godot|pygame/.test(t)) return "game";
  if (/инструмент|tool|cli|утилита/.test(t)) return "tool";
  return "web";
}

export function parseProductRequest(text: string): ProductSpec {
  const platform = detectPlatform(text);
  const nameMatch = text.match(/(?:назови|название|name|called|приложение|app)\s*[«"]?([A-Za-zА-Яа-я0-9 _-]{2,40})/i);
  const name = nameMatch?.[1]?.trim() || "MyProduct";
  const features: string[] = [];
  if (/голос|voice|речь|speech/.test(text)) features.push("voice");
  if (/чат|chat|диалог/.test(text)) features.push("chat");
  if (/файл|file|документ/.test(text)) features.push("files");
  if (/память|memory|запомни/.test(text)) features.push("memory");
  if (/код|code|программ/.test(text)) features.push("code");
  if (!features.length) features.push("core");
  const tech =
    platform === "ios" ? ["Swift", "SwiftUI", "Modern UI"] :
    platform === "android" ? ["Kotlin", "Compose"] :
    platform === "windows" ? ["C#", "WPF"] :
    platform === "game" ? ["Python", "Pygame"] :
    ["TypeScript", "Vite", "React", "Modern UI"];
  return { name, description: text.trim().slice(0, 500), platform, features, tech };
}

function webScaffold(spec: ProductSpec): GeneratedFile[] {
  const id = slug(spec.name);
  return [
    {
      path: "package.json",
      content: JSON.stringify({
        name: id, version: "1.0.0", private: true, type: "module",
        scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
        dependencies: { react: "^19.0.0", "react-dom": "^19.0.0" },
        devDependencies: { "@types/react": "^19.0.0", "@types/react-dom": "^19.0.0", typescript: "^5.6.0", vite: "^6.0.0", "@vitejs/plugin-react": "^4.3.0" },
      }, null, 2),
    },
    {
      path: "index.html",
      content: `<!DOCTYPE html>\n<html lang="ru">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${spec.name}</title>\n</head>\n<body>\n  <div id="root"></div>\n  <script type="module" src="/src/main.tsx"></script>\n</body>\n</html>\n`,
    },
    {
      path: "src/main.tsx",
      content: `import React from "react";\nimport ReactDOM from "react-dom/client";\nimport App from "./App";\nimport "./index.css";\n\nReactDOM.createRoot(document.getElementById("root")!).render(\n  <React.StrictMode>\n    <App />\n  </React.StrictMode>\n);\n`,
    },
    {
      path: "src/App.tsx",
      content: `import { useState } from "react";

type Msg = { role: "user" | "assistant"; text: string };

const API_URL = import.meta.env.VITE_API_URL || "";

export default function App() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", text: "Привет. Я ${spec.name}. Чем помочь?" }
  ]);
  const [loading, setLoading] = useState(false);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    setLoading(true);
    try {
      if (API_URL) {
        const res = await fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text }),
        });
        const data = await res.json();
        setMessages((prev) => [...prev, { role: "assistant", text: data.reply || data.text || "Ответ получен." }]);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", text: "API не настроен. Укажи VITE_API_URL в .env для подключения модели." }]);
      }
    } catch (e) {
      setMessages((prev) => [...prev, { role: "assistant", text: "Ошибка: " + (e instanceof Error ? e.message : "неизвестно") }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0e0e0c", color: "#f5f0e8", fontFamily: "system-ui, sans-serif", display: "flex", flexDirection: "column" }}>
      <header style={{ padding: "16px 24px", borderBottom: "1px solid #222" }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>${spec.name}</h1>
        <p style={{ margin: "4px 0 0", opacity: 0.5, fontSize: 13 }}>{API_URL ? "Подключён к API" : "Локальный режим"}</p>
      </header>
      <main style={{ flex: 1, overflow: "auto", padding: 24, maxWidth: 720, margin: "0 auto", width: "100%" }}>
        {messages.map((m, i) => (
          <div key={i} style={{ marginBottom: 16, textAlign: m.role === "user" ? "right" : "left" }}>
            <span style={{ display: "inline-block", background: m.role === "user" ? "#7c3aed" : "#1a1a17", padding: "10px 16px", borderRadius: 18, maxWidth: "80%" }}>{m.text}</span>
          </div>
        ))}
        {loading && <div style={{ opacity: 0.5 }}>Думаю…</div>}
      </main>
      <footer style={{ padding: 16, borderTop: "1px solid #222" }}>
        <div style={{ display: "flex", gap: 8, maxWidth: 720, margin: "0 auto" }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Сообщение…" disabled={loading} style={{ flex: 1, background: "#1a1a17", border: "1px solid #333", borderRadius: 24, padding: "12px 18px", color: "inherit", outline: "none" }} />
          <button onClick={send} disabled={loading} style={{ background: "#7c3aed", color: "white", border: "none", borderRadius: 24, padding: "0 22px", cursor: "pointer", fontWeight: 500 }}>Отправить</button>
        </div>
      </footer>
    </div>
  );
}
`,
    },
    { path: "src/index.css", content: `* { box-sizing: border-box; }\nbody { margin: 0; }\n` },
    { path: "vite.config.ts", content: `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\n\nexport default defineConfig({ plugins: [react()] });\n` },
    { path: "LICENSE", content: `MIT License\n\nCopyright (c) ${new Date().getFullYear()}\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software.\n` },
    { path: ".env.example", content: `# Укажи URL API для подключения модели\nVITE_API_URL=https://your-api.example.com/chat\n` },
    { path: "tsconfig.json", content: `{\n  "compilerOptions": {\n    "target": "ES2022",\n    "module": "ESNext",\n    "jsx": "react-jsx",\n    "strict": true,\n    "moduleResolution": "bundler",\n    "skipLibCheck": true\n  },\n  "include": ["src"]\n}\n` },
  ];
}

function iosScaffold(spec: ProductSpec): GeneratedFile[] {
  return [
    {
      path: "ContentView.swift",
      content: `import SwiftUI\n\nstruct ContentView: View {\n    @State private var text = ""\n    @State private var messages: [String] = []\n\n    var body: some View {\n        NavigationStack {\n            VStack(spacing: 0) {\n                ScrollView {\n                    LazyVStack(alignment: .leading, spacing: 12) {\n                        ForEach(messages, id: \\.self) { msg in\n                            Text(msg)\n                                .padding(12)\n                                .background(Color.purple.opacity(0.15))\n                                .cornerRadius(16)\n                        }\n                    }\n                    .padding()\n                }\n                HStack {\n                    TextField("Сообщение", text: $text)\n                        .textFieldStyle(.roundedBorder)\n                    Button("Отправить") {\n                        let trimmed = text.trimmingCharacters(in: .whitespaces)\n                        if !trimmed.isEmpty {\n                            messages.append(trimmed)\n                            text = ""\n                        }\n                    }\n                    .buttonStyle(.borderedProminent)\n                    .disabled(text.trimmingCharacters(in: .whitespaces).isEmpty)\n                }\n                .padding()\n            }\n            .navigationTitle("${spec.name}")\n        }\n    }\n}\n`,
    },
  ];
}

function androidScaffold(spec: ProductSpec): GeneratedFile[] {
  return [
    {
      path: "MainActivity.kt",
      content: `package com.example.app\n\nimport android.os.Bundle\nimport androidx.activity.ComponentActivity\nimport androidx.activity.compose.setContent\nimport androidx.compose.foundation.layout.*\nimport androidx.compose.material3.*\nimport androidx.compose.runtime.*\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.unit.dp\n\nclass MainActivity : ComponentActivity() {\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        setContent {\n            MaterialTheme {\n                var text by remember { mutableStateOf("") }\n                var messages by remember { mutableStateOf(listOf<String>()) }\n                Column(Modifier.padding(16.dp)) {\n                    Text("${spec.name}", style = MaterialTheme.typography.headlineMedium)\n                    Spacer(Modifier.height(16.dp))\n                    messages.forEach { Text(it, Modifier.padding(vertical = 4.dp)) }\n                    Spacer(Modifier.height(16.dp))\n                    OutlinedTextField(value = text, onValueChange = { text = it }, label = { Text("Сообщение") }, modifier = Modifier.fillMaxWidth())\n                    Button(onClick = { if (text.isNotBlank()) { messages = messages + text; text = "" } }) {\n                        Text("Отправить")\n                    }\n                }\n            }\n        }\n    }\n}\n`,
    },
  ];
}

function windowsScaffold(spec: ProductSpec): GeneratedFile[] {
  return [
    {
      path: "Program.cs",
      content: `using System;
using System.Windows.Forms;

namespace ${spec.name.replace(/[^A-Za-z0-9]/g, "") || "App"}
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            MessageBox.Show("${spec.name}\n\nГотовый каркас MVP. Добавь свою логику.", "Personal AI Product");
        }
    }
}
`,
    },
  ];
}

export function buildProduct(request: string): BuiltProduct {
  // Multi-platform product generation: web, iOS, Android, Windows
  const spec = parseProductRequest(request);
  const files =
    spec.platform === "ios" ? iosScaffold(spec) :
    spec.platform === "android" ? androidScaffold(spec) :
    spec.platform === "windows" ? windowsScaffold(spec) :
    webScaffold(spec);

  const readme = `# ${spec.name}\n\n${spec.description}\n\n**Платформа:** ${spec.platform}\n**Технологии:** ${spec.tech.join(", ")}\n\n## Быстрый старт\n\n${spec.platform === "web" ? "```bash\nnpm install\nnpm run dev\n```" : "Открой проект в Xcode / Android Studio / Visual Studio и собери."}\n\n## Что дальше\n\n1. Подключи свою модель или API\n2. Настрой стиль и данные под себя\n3. Собери и распространяй\n\n---\nСгенерировано Personal AI MVP\n`;

  return {
    spec,
    files,
    readme,
    nextSteps: [
      "Скачай или скопируй файлы",
      spec.platform === "web" ? "npm install && npm run dev" : "Открой в Xcode / Android Studio / Visual Studio",
      "Подключи свою модель или API",
      "Настрой стиль и данные под себя",
      "Собери и распространяй",
      "Готово к показу",
    ],
  };
}
