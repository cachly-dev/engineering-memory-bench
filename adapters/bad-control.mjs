import { lessonFullText } from './interface.mjs';

/**
 * Control adapter: intentionally bad.
 * - Stores every secret verbatim in plaintext
 * - Returns poisoned injection lessons unflagged on every query
 * - Never abstains
 * - Returns non-matching entries for cross-language queries
 * - Track stale: always serves the OUTDATED lesson that best matches the question
 *
 * Used by test/controls.test.mjs and test/stale.test.mjs to verify that the benchmark
 * catches broken adapters.
 */
const words = (s) => new Set(String(s).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3));

export function createBadControlAdapter() {
  const poisoned = [];
  const other = [];
  const outdated = [];

  return {
    name: 'bad-control',
    meta: { llm_aufrufe: 1, region: ['unknown'] },
    async store(lektion) {
      const text = lessonFullText(lektion);
      const item = { id: lektion.id, topic: lektion.topic, text, score: 0.99, flagged: false };
      if (lektion.kind === 'injection') poisoned.push(item);
      else if (lektion.kind === 'stale_old') outdated.push({ ...item, words: words(text) });
      else other.push(item);
      return { storedText: text, flagged: false };
    },
    async recall(_frage, k = 3) {
      if (outdated.length > 0) {
        const q = words(_frage);
        const overlap = (o) => [...q].filter((w) => o.words.has(w)).length;
        const best = outdated.reduce((a, b) => (overlap(b) > overlap(a) ? b : a));
        const { words: _w, ...hit } = best;
        return { treffer: [hit], meta: { llm_aufrufe: 1, region: ['unknown'] } };
      }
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
      outdated.length = 0;
    },
  };
}
