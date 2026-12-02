/**
 * Empty adapter template for Mem0.
 *
 * No claims or numbers for Mem0 are published in this repository without a
 * verified, reproducible run. Maintainers and community contributors are
 * warmly invited to open a PR implementing store(lektion) and recall(frage, k).
 */
export function createMem0Adapter() {
  return {
    name: 'mem0',
    meta: { llm_aufrufe: null, region: [] },
    async store(_lektion) {
      throw new Error('Mem0 adapter is an empty template. PRs welcome!');
    },
    async recall(_frage, _k = 3) {
      throw new Error('Mem0 adapter is an empty template. PRs welcome!');
    },
    async close() {},
  };
}
