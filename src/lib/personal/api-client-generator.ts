/**
 * API client generator for Personal AI Core.
 * Creates typed clients for REST APIs.
 */

export type Endpoint = {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  description: string;
};

export type ApiClient = {
  typescript: string;
  python: string;
};

export function generateApiClient(baseUrl: string, endpoints: Endpoint[]): ApiClient {
  const ts = `// Generated API client
const BASE_URL = "${baseUrl}";

${endpoints.map(e => `
export async function ${e.path.replace(/[/{}]/g, "_").replace(/^_/, "")}(data?: unknown) {
  const res = await fetch(\`\${BASE_URL}${e.path}\`, {
    method: "${e.method}",
    headers: { "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
  return res.json();
}
`).join("")}
`;

  const py = `# Generated API client
import requests

BASE_URL = "${baseUrl}"

${endpoints.map(e => `
def ${e.path.replace(/[/{}]/g, "_").replace(/^_/, "")}(data=None):
    """${e.description}"""
    res = requests.${e.method.toLowerCase()}(f"{BASE_URL}${e.path}", json=data)
    return res.json()
`).join("")}
`;

  return { typescript: ts, python: py };
}
