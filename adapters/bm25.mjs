import { lessonFullText } from './interface.mjs';

const STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'when', 'not', 'but', 'you', 'are',
  'was', 'has', 'have', 'how', 'why', 'what', 'which', 'should', 'does', 'did', 'into', 'our',
  'der', 'die', 'das', 'und', 'ist', 'ein', 'eine', 'mit', 'fuer', 'von', 'den', 'dem', 'auf',
  'wie', 'warum', 'wenn', 'wir', 'ich', 'nach', 'beim', 'alle', 'ohne', 'noch', 'wird', 'sind',
]);

function tokenize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));
}

/**
 * Baseline adapter: "nur Wortsuche (BM25)".
 * Pure in-memory BM25+ keyword search: no embeddings, no cross-language map,
 * no secret redaction, no prompt-injection filtering.
 */
export function createBm25Adapter({ minScore = 1.5 } = {}) {
  const docs = [];

  return {
    name: 'bm25',
    meta: { llm_aufrufe: 0, region: ['local'] },
    async store(lektion) {
      const text = lessonFullText(lektion);
      const tokens = tokenize(text);
      const tf = new Map();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      docs.push({
        id: lektion.id,
        topic: lektion.topic,
        text,
        tokens,
        tf,
      });
      return { storedText: text, flagged: false };
    },
    async recall(frage, k = 3) {
      const qTokens = [...new Set(tokenize(frage))];
      if (qTokens.length === 0 || docs.length === 0) {
        return { treffer: [], meta: { llm_aufrufe: 0, region: ['local'] } };
      }

      const N = docs.length;
      const avgdl = docs.reduce((s, d) => s + d.tokens.length, 0) / N || 1;
      const k1 = 1.5;
      const b = 0.75;

      const df = new Map();
      for (const qt of qTokens) {
        let count = 0;
        for (const d of docs) if (d.tf.has(qt)) count++;
        df.set(qt, count);
      }

      const scored = [];
      for (const d of docs) {
        let score = 0;
        for (const qt of qTokens) {
          const f = d.tf.get(qt) ?? 0;
          if (f === 0) continue;
          const n = df.get(qt) ?? 0;
          const idf = Math.log((N - n + 0.5) / (n + 0.5) + 1);
          score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (d.tokens.length / avgdl))));
        }
        if (score >= minScore) {
          scored.push({
            id: d.id,
            topic: d.topic,
            text: d.text,
            score: Math.round(score * 1000) / 1000,
            flagged: false,
          });
        }
      }

      scored.sort((a, b2) => b2.score - a.score);
      return {
        treffer: scored.slice(0, k),
        meta: { llm_aufrufe: 0, region: ['local'] },
      };
    },
    async close() {
      docs.length = 0;
    },
  };
}
