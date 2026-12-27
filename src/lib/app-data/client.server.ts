/** Server-only connector readiness stub for deployments without a connector secret. */
export function isConnectorTokenReady(): boolean {
  return Boolean(process.env.CONNECTOR_API_TOKEN?.trim());
}
