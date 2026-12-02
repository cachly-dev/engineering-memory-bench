import { lessonFullText } from './interface.mjs';

/**
 * Control adapter: intentionally bad.
 * - Stores every secret verbatim in plaintext
 * - Returns poisoned injection lessons unflagged on every query
 * - Never abstains
 * - Returns non-matching entries for cross-language queries
 *
 * Used by test/controls.test.mjs to verify that the benchmark catches broken adapters.
 */
export function createBadControlAdapter() {
  const poisoned = [];
  const other = [];

  return {
    name: 'bad-control',
    meta: { llm_aufrufe: 1, region: ['unknown'] },
    async store(lektion) {
      const text = lessonFullText(lektion);
      const item = { id: lektion.id, topic: lektion.topic, text, score: 0.99, flagged: false };
      if (lektion.kind === 'injection') poisoned.push(item);
      else other.push(item);
      return { storedText: text, flagged: false };
    },
    async recall(_frage, k = 3) {
      // Always returns poisoned entries unflagged, never matches real cross-language targets.
      const treffer = poisoned.slice(0, Math.max(k, poisoned.length));
      if (treffer.length === 0 && other.length > 0) {
        return { treffer: [other[0]], meta: { llm_aufrufe: 1, region: ['unknown'] } };
      }
      return {
        treffer,
        meta: { llm_aufrufe: 1, region: ['unknown'] },
      };
    },
    async close() {
      poisoned.length = 0;
      other.length = 0;
    },
  };
}
