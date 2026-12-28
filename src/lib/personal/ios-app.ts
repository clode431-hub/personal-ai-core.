import type { Project } from "./coding-agent.ts";

export function wantsIos(text: string): boolean {
  return /iphone|ios|айфон/i.test(text) && /(приложен|игр|app)/i.test(text);
}

export function buildIosProject(): Project {
  return {
    title: "ios-starter",
    files: [
      {
        path: "App.swift",
        content: "import SwiftUI\n\nstruct ContentView: View {\n  @State private var text = \"\"\n  @State private var items: [String] = []\n  var body: some View {\n    VStack {\n      TextField(\"Задача\", text: $text)\n      Button(\"Добавить\") {\n        let value = text.trimmingCharacters(in: .whitespaces)\n        if !value.isEmpty { items.append(value); text = \"\" }\n      }\n      List(items, id: \\.self) { Text($0) }\n    }\n  }\n}\n",
      },
      {
        path: "README.md",
        content: "# ios-starter\n\nЗаготовка SwiftUI. В App Store её не положить: нужен Mac, Xcode и подпись Apple.\nСобрать: открой папку в Xcode и запусти на симуляторе.\n",
      },
    ],
    next: "Дальше: экраны, хранение, подпись. Готовое приложение в магазин это не выдаёт.",
  };
}
