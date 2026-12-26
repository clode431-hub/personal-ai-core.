/** Stub for preview host bridge — not used in production deploy. */

export function installPreviewHostBridge(_opts: {
  navigate: (path: string) => void;
  getRoutePaths: () => string[];
}): () => void {
  return () => {};
}

export function collectRoutePathsFromTree(_tree: unknown): string[] {
  return [];
}
