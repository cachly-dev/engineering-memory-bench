/**
 * Empty adapter template for Supermemory.
 *
 * No claims or numbers for Supermemory are published in this repository without
 * a verified, reproducible run. Maintainers and community contributors are
 * warmly invited to open a PR implementing store(lektion) and recall(frage, k).
 */
export function createSupermemoryAdapter() {
  return {
    name: 'supermemory',
    meta: { llm_aufrufe: null, region: [] },
    async store(_lektion) {
      throw new Error('Supermemory adapter is an empty template. PRs welcome!');
    },
    async recall(_frage, _k = 3) {
      throw new Error('Supermemory adapter is an empty template. PRs welcome!');
    },
    async close() {},
  };
}
