/** Stub plugin — PWA install page is optional for this deploy. */
export function grokPwaPlugin() {
  return {
    name: "grok-pwa-stub",
    apply: "serve",
  };
}
