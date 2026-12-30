/**
 * Document analysis for Personal AI Core.
 * Extracts text from uploaded documents for AI processing.
 */

export type DocumentType = "pdf" | "docx" | "txt" | "unknown";

export type DocumentAnalysis = {
  type: DocumentType;
  text: string;
  pageCount: number;
  wordCount: number;
};

export function detectDocumentType(filename: string): DocumentType {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".docx")) return "docx";
  if (lower.endsWith(".txt")) return "txt";
  return "unknown";
}

export function analyzeText(text: string): DocumentAnalysis {
  const words = text.split(/\s+/).filter(w => w.length > 0);
  return {
    type: "txt",
    text,
    pageCount: Math.ceil(text.length / 3000),
    wordCount: words.length,
  };
}

export function summarizeDocument(analysis: DocumentAnalysis, maxLength = 500): string {
  if (analysis.text.length <= maxLength) {
    return analysis.text;
  }
  return analysis.text.slice(0, maxLength) + "...";
}
