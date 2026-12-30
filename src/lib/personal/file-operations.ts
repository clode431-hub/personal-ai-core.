/**
 * File operations for Personal AI Core.
 * Read, create, edit, and manage files of various formats.
 */

export type FileInfo = {
  name: string;
  extension: string;
  size: number;
  type: string;
};

export type FileOperation = "read" | "create" | "edit" | "delete" | "rename";

const TEXT_EXTENSIONS = ["txt", "md", "json", "js", "ts", "py", "html", "css", "xml", "yaml", "yml", "csv"];
const BINARY_EXTENSIONS = ["pdf", "docx", "xlsx", "png", "jpg", "jpeg", "gif", "zip"];

export function getFileInfo(filename: string, size = 0): FileInfo {
  const parts = filename.split(".");
  const extension = parts.length > 1 ? parts.pop()!.toLowerCase() : "";
  const type = TEXT_EXTENSIONS.includes(extension) ? "text" : BINARY_EXTENSIONS.includes(extension) ? "binary" : "unknown";
  return { name: filename, extension, size, type };
}

export function canRead(extension: string): boolean {
  return TEXT_EXTENSIONS.includes(extension.toLowerCase());
}

export function canEdit(extension: string): boolean {
  return TEXT_EXTENSIONS.includes(extension.toLowerCase());
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

export function createFileContent(type: string, name: string): string {
  const templates: Record<string, string> = {
    txt: "",
    md: "# " + name + "\n\n",
    json: "{\n  \n}\n",
    js: "// " + name + "\n\n",
    ts: "// " + name + "\n\n",
    py: "# " + name + "\n\n",
    html: "<!DOCTYPE html>\n<html>\n<head>\n  <title>" + name + "</title>\n</head>\n<body>\n\n</body>\n</html>\n",
  };
  return templates[type] ?? "";
}

export function validateFilename(name: string): boolean {
  return /^[a-zA-Z0-9._-]+$/.test(name) && name.length > 0 && name.length < 256;
}
