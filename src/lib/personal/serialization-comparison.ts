/**
 * Serialization format comparison for Personal AI Core.
 * Compare FlatBuffers, Protocol Buffers, and other formats.
 */

export type SerializationFormat = "flatbuffers" | "protobuf" | "json" | "capnproto";

export type FormatComparison = {
  format: SerializationFormat;
  zeroCopy: boolean;
  schemaRequired: boolean;
  humanReadable: boolean;
  sizeEfficiency: "low" | "medium" | "high";
  parseSpeed: "slow" | "medium" | "fast";
  evolutionSupport: boolean;
};

export const FORMAT_COMPARISON: FormatComparison[] = [
  {
    format: "flatbuffers",
    zeroCopy: true,
    schemaRequired: true,
    humanReadable: false,
    sizeEfficiency: "high",
    parseSpeed: "fast",
    evolutionSupport: true,
  },
  {
    format: "protobuf",
    zeroCopy: false,
    schemaRequired: true,
    humanReadable: false,
    sizeEfficiency: "high",
    parseSpeed: "medium",
    evolutionSupport: true,
  },
  {
    format: "json",
    zeroCopy: false,
    schemaRequired: false,
    humanReadable: true,
    sizeEfficiency: "low",
    parseSpeed: "slow",
    evolutionSupport: true,
  },
  {
    format: "capnproto",
    zeroCopy: true,
    schemaRequired: true,
    humanReadable: false,
    sizeEfficiency: "high",
    parseSpeed: "fast",
    evolutionSupport: true,
  },
];

export function compareFormats(a: SerializationFormat, b: SerializationFormat): string {
  const formatA = FORMAT_COMPARISON.find(f => f.format === a);
  const formatB = FORMAT_COMPARISON.find(f => f.format === b);
  if (!formatA || !formatB) return "Unknown format";
  
  const lines: string[] = [];
  lines.push("Сравнение " + a + " и " + b + ":");
  lines.push("");
  lines.push("| Свойство | " + a + " | " + b + " |");
  lines.push("|----------|-------|-------|");
  lines.push("| Zero-copy | " + (formatA.zeroCopy ? "Да" : "Нет") + " | " + (formatB.zeroCopy ? "Да" : "Нет") + " |");
  lines.push("| Схема | " + (formatA.schemaRequired ? "Да" : "Нет") + " | " + (formatB.schemaRequired ? "Да" : "Нет") + " |");
  lines.push("| Читаемость | " + (formatA.humanReadable ? "Да" : "Нет") + " | " + (formatB.humanReadable ? "Да" : "Нет") + " |");
  lines.push("| Размер | " + formatA.sizeEfficiency + " | " + formatB.sizeEfficiency + " |");
  lines.push("| Скорость | " + formatA.parseSpeed + " | " + formatB.parseSpeed + " |");
  
  return lines.join("\n");
}

export function recommendFormat(requirements: { zeroCopy?: boolean; humanReadable?: boolean; schemaRequired?: boolean }): SerializationFormat {
  if (requirements.humanReadable) return "json";
  if (requirements.zeroCopy) return "flatbuffers";
  return "protobuf";
}
