/**
 * Avro vs Protobuf comparison for Personal AI Core.
 * Detailed comparison of serialization formats.
 */

export type ComparisonAspect = {
  aspect: string;
  avro: string;
  protobuf: string;
  winner: "avro" | "protobuf" | "tie";
};

export const AVRO_VS_PROTOBUF: ComparisonAspect[] = [
  {
    aspect: "Схема",
    avro: "JSON-схема, хранится с данными",
    protobuf: "IDL-схема, компилируется в код",
    winner: "tie",
  },
  {
    aspect: "Эволюция схемы",
    avro: "Отличная поддержка, схема с данными",
    protobuf: "Хорошая поддержка через номера полей",
    winner: "avro",
  },
  {
    aspect: "Размер данных",
    avro: "Компактный бинарный формат",
    protobuf: "Компактный бинарный формат",
    winner: "tie",
  },
  {
    aspect: "Скорость",
    avro: "Быстрая сериализация",
    protobuf: "Очень быстрая сериализация",
    winner: "protobuf",
  },
  {
    aspect: "Big Data",
    avro: "Нативная поддержка Hadoop/Spark",
    protobuf: "Требует адаптеров",
    winner: "avro",
  },
  {
    aspect: "gRPC",
    avro: "Нет нативной поддержки",
    protobuf: "Нативная поддержка gRPC",
    winner: "protobuf",
  },
  {
    aspect: "Читаемость схемы",
    avro: "JSON, легко читать",
    protobuf: "IDL, требует изучения",
    winner: "avro",
  },
  {
    aspect: "Динамическая схема",
    avro: "Полная поддержка",
    protobuf: "Ограниченная поддержка",
    winner: "avro",
  },
];

export function getAvroVsProtobuf(): string {
  const lines: string[] = [];
  lines.push("## Avro vs Protobuf");
  lines.push("");
  lines.push("| Аспект | Avro | Protobuf | Победитель |");
  lines.push("|--------|------|----------|------------|");
  for (const c of AVRO_VS_PROTOBUF) {
    const winner = c.winner === "tie" ? "Ничья" : c.winner === "avro" ? "Avro" : "Protobuf";
    lines.push("| " + c.aspect + " | " + c.avro + " | " + c.protobuf + " | " + winner + " |");
  }
  return lines.join("\n");
}

export function recommendFormat(useCase: "bigdata" | "grpc" | "general"): "avro" | "protobuf" {
  if (useCase === "bigdata") return "avro";
  if (useCase === "grpc") return "protobuf";
  return "protobuf";
}
