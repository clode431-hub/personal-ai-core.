/**
 * MessagePack vs Protobuf comparison for Personal AI Core.
 */

export type ComparisonResult = {
  aspect: string;
  msgpack: string;
  protobuf: string;
  winner: "msgpack" | "protobuf" | "tie";
};

export const MSGPACK_VS_PROTOBUF: ComparisonResult[] = [
  {
    aspect: "Схема",
    msgpack: "Не требуется",
    protobuf: "Обязательна (IDL)",
    winner: "msgpack",
  },
  {
    aspect: "Размер",
    msgpack: "Компактный",
    protobuf: "Очень компактный",
    winner: "protobuf",
  },
  {
    aspect: "Скорость",
    msgpack: "Быстрая",
    protobuf: "Очень быстрая",
    winner: "protobuf",
  },
  {
    aspect: "Простота",
    msgpack: "Очень простая",
    protobuf: "Требует компиляции",
    winner: "msgpack",
  },
  {
    aspect: "Типизация",
    msgpack: "Динамическая",
    protobuf: "Строгая",
    winner: "tie",
  },
  {
    aspect: "Эволюция",
    msgpack: "Гибкая",
    protobuf: "Контролируемая",
    winner: "tie",
  },
  {
    aspect: "gRPC",
    msgpack: "Нет",
    protobuf: "Нативно",
    winner: "protobuf",
  },
  {
    aspect: "Бинарные данные",
    msgpack: "Нативно",
    protobuf: "Нативно",
    winner: "tie",
  },
];

export function getMsgpackVsProtobuf(): string {
  const lines: string[] = [];
  lines.push("## MessagePack vs Protobuf");
  lines.push("");
  lines.push("| Аспект | MessagePack | Protobuf | Победитель |");
  lines.push("|--------|-------------|----------|------------|");
  for (const c of MSGPACK_VS_PROTOBUF) {
    const winner = c.winner === "tie" ? "Ничья" : c.winner === "msgpack" ? "MessagePack" : "Protobuf";
    lines.push("| " + c.aspect + " | " + c.msgpack + " | " + c.protobuf + " | " + winner + " |");
  }
  return lines.join("\n");
}

export function recommendSerialization(needs: { schema?: boolean; grpc?: boolean; simple?: boolean }): "msgpack" | "protobuf" {
  if (needs.grpc) return "protobuf";
  if (needs.simple) return "msgpack";
  if (needs.schema) return "protobuf";
  return "msgpack";
}
