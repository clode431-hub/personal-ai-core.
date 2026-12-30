/**
 * Knowledge base for Personal AI Core.
 * Stores and retrieves learned facts and information.
 */

export type KnowledgeEntry = {
  id: string;
  topic: string;
  content: string;
  source: string;
  confidence: number;
  createdAt: number;
};

const knowledge = new Map<string, KnowledgeEntry>();

export function addKnowledge(topic: string, content: string, source = "user"): KnowledgeEntry {
  const id = "kb_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
  const entry: KnowledgeEntry = {
    id,
    topic: topic.toLowerCase(),
    content,
    source,
    confidence: 0.8,
    createdAt: Date.now(),
  };
  knowledge.set(id, entry);
  return entry;
}

export function searchKnowledge(query: string): KnowledgeEntry[] {
  const lower = query.toLowerCase();
  return [...knowledge.values()].filter(
    e => e.topic.includes(lower) || e.content.toLowerCase().includes(lower)
  );
}

export function getKnowledge(id: string): KnowledgeEntry | undefined {
  return knowledge.get(id);
}

export function updateConfidence(id: string, delta: number): KnowledgeEntry | undefined {
  const entry = knowledge.get(id);
  if (entry) {
    entry.confidence = Math.max(0, Math.min(1, entry.confidence + delta));
  }
  return entry;
}

export function getAllTopics(): string[] {
  return [...new Set([...knowledge.values()].map(e => e.topic))];
}
