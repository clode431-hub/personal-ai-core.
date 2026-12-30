/**
 * Protocol Buffers .proto schema utilities for Personal AI Core.
 */

export type ProtoFieldType = "double" | "float" | "int32" | "int64" | "uint32" | "uint64" | "sint32" | "sint64" | "fixed32" | "fixed64" | "sfixed32" | "sfixed64" | "bool" | "string" | "bytes";

export type ProtoFieldLabel = "optional" | "required" | "repeated";

export type ProtoField = {
  label: ProtoFieldLabel;
  type: ProtoFieldType | string;
  name: string;
  number: number;
  options?: Record<string, string>;
};

export type ProtoMessage = {
  name: string;
  fields: ProtoField[];
  nested?: ProtoMessage[];
  enums?: ProtoEnum[];
};

export type ProtoEnum = {
  name: string;
  values: { name: string; number: number }[];
};

export type ProtoFile = {
  syntax: "proto2" | "proto3";
  package?: string;
  imports?: string[];
  messages: ProtoMessage[];
  enums?: ProtoEnum[];
};

export function generateProtoField(field: ProtoField): string {
  const options = field.options ? " [" + Object.entries(field.options).map(([k, v]) => k + " = " + v).join(", ") + "]" : "";
  return "  " + field.label + " " + field.type + " " + field.name + " = " + field.number + options + ";";
}

export function generateProtoMessage(message: ProtoMessage, indent = 0): string {
  const pad = "  ".repeat(indent);
  const lines: string[] = [];
  lines.push(pad + "message " + message.name + " {");
  
  if (message.enums) {
    for (const e of message.enums) {
      lines.push(pad + "  enum " + e.name + " {");
      for (const v of e.values) {
        lines.push(pad + "    " + v.name + " = " + v.number + ";");
      }
      lines.push(pad + "  }");
    }
  }
  
  for (const field of message.fields) {
    lines.push(pad + generateProtoField(field));
  }
  
  if (message.nested) {
    for (const nested of message.nested) {
      lines.push(generateProtoMessage(nested, indent + 1));
    }
  }
  
  lines.push(pad + "}");
  return lines.join("\n");
}

export function generateProtoFile(file: ProtoFile): string {
  const lines: string[] = [];
  lines.push('syntax = "' + file.syntax + '";');
  lines.push("");
  
  if (file.package) {
    lines.push("package " + file.package + ";");
    lines.push("");
  }
  
  if (file.imports) {
    for (const imp of file.imports) {
      lines.push('import "' + imp + '";');
    }
    lines.push("");
  }
  
  if (file.enums) {
    for (const e of file.enums) {
      lines.push("enum " + e.name + " {");
      for (const v of e.values) {
        lines.push("  " + v.name + " = " + v.number + ";");
      }
      lines.push("}");
      lines.push("");
    }
  }
  
  for (const message of file.messages) {
    lines.push(generateProtoMessage(message));
    lines.push("");
  }
  
  return lines.join("\n");
}

export const EXAMPLE_PROTO: ProtoFile = {
  syntax: "proto3",
  package: "personalai",
  messages: [
    {
      name: "User",
      fields: [
        { label: "optional", type: "int64", name: "id", number: 1 },
        { label: "optional", type: "string", name: "name", number: 2 },
        { label: "optional", type: "string", name: "email", number: 3 },
        { label: "optional", type: "bool", name: "active", number: 4 },
      ],
    },
  ],
};
