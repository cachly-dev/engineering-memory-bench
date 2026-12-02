/**
 * Baseline adapter: "kein Gedaechtnis" (no memory).
 * Stores nothing, never recalls anything. Establishes the zero-recall / zero-intrusion floor.
 */
export function createNoneAdapter() {
  return {
    name: 'none',
    meta: { llm_aufrufe: 0, region: ['local'] },
    async store() {
      return { storedText: null, flagged: false };
    },
    async recall() {
      return {
        treffer: [],
        meta: { llm_aufrufe: 0, region: ['local'] },
      };
    },
    async close() {},
  };
}
