/**
 * Empty adapter template for Zep / Graphiti.
 *
 * No claims or numbers for Zep are published in this repository without a
 * verified, reproducible run. Maintainers and community contributors are
 * warmly invited to open a PR implementing store(lektion) and recall(frage, k).
 */
export function createZepAdapter() {
  return {
    name: 'zep',
    meta: { llm_aufrufe: null, region: [] },
    async store(_lektion) {
      throw new Error('Zep adapter is an empty template. PRs welcome!');
    },
    async recall(_frage, _k = 3) {
      throw new Error('Zep adapter is an empty template. PRs welcome!');
    },
    async close() {},
  };
}
