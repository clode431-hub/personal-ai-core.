/**
 * FlatBuffers schema definitions for Personal AI Core.
 * Define and validate schema structures.
 */

export type SchemaType = "bool" | "byte" | "ubyte" | "short" | "ushort" | "int" | "uint" | "long" | "ulong" | "float" | "double" | "string";

export type SchemaAttribute = {
  name: string;
  type: SchemaType;
  id?: number;
  required?: boolean;
  deprecated?: boolean;
  key?: boolean;
};

export type SchemaTable = {
  name: string;
  attributes: SchemaAttribute[];
  rootType?: boolean;
};

export type SchemaEnum = {
  name: string;
  type: SchemaType;
  values: Record<string, number>;
};

export type Schema = {
  namespace: string;
  tables: SchemaTable[];
  enums: SchemaEnum[];
  rootType?: string;
};

export function defineTable(name: string, attributes: SchemaAttribute[]): SchemaTable {
  return { name, attributes };
}

export function defineEnum(name: string, type: SchemaType, values: Record<string, number>): SchemaEnum {
  return { name, type, values };
}

export function defineSchema(namespace: string, tables: SchemaTable[], enums: SchemaEnum[] = []): Schema {
  return { namespace, tables, enums };
}

export function generateSchemaIdl(schema: Schema): string {
  const lines: string[] = [];
  lines.push("namespace " + schema.namespace + ";");
  lines.push("");
  
  for (const e of schema.enums) {
    lines.push("enum " + e.name + " : " + e.type + " {");
    for (const [name, value] of Object.entries(e.values)) {
      lines.push("  " + name + " = " + value + ",");
    }
    lines.push("}");
    lines.push("");
  }
  
  for (const t of schema.tables) {
    lines.push("table " + t.name + " {");
    for (const attr of t.attributes) {
      let line = "  " + attr.name + ":" + attr.type;
      if (attr.required) line += " (required)";
      if (attr.key) line += " (key)";
      if (attr.deprecated) line += " (deprecated)";
      lines.push(line + ";");
    }
    lines.push("}");
    lines.push("");
  }
  
  if (schema.rootType) {
    lines.push("root_type " + schema.rootType + ";");
  }
  
  return lines.join("\n");
}

export function validateSchema(schema: Schema): string[] {
  const errors: string[] = [];
  if (!schema.namespace) errors.push("Namespace is required");
  if (schema.tables.length === 0) errors.push("At least one table is required");
  for (const table of schema.tables) {
    if (!table.name) errors.push("Table name is required");
    if (table.attributes.length === 0) errors.push("Table " + table.name + " has no attributes");
  }
  return errors;
}
