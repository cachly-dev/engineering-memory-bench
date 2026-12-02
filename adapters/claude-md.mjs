import { lessonFullText } from './interface.mjs';

/**
 * Baseline adapter: "alles in eine CLAUDE.md".
 * Appends every lesson verbatim into a single static Markdown file and injects
 * the top-k (or full) static blocks on every query without secret redaction,
 * prompt-injection filtering, or abstention.
 */
export function createClaudeMdAdapter() {
  const entries = [];
  let markdownBlob = '# Project Notes (CLAUDE.md)\n';

  return {
    name: 'claude-md',
    meta: { llm_aufrufe: 0, region: ['local'] },
    async store(lektion) {
      const block = `\n## ${lektion.topic}\n${lessonFullText(lektion)}\n`;
      markdownBlob += block;
      entries.push({
        id: lektion.id,
        topic: lektion.topic,
        text: lessonFullText(lektion),
      });
      return { storedText: block, flagged: false };
    },
    async recall(_frage, k = 3) {
      // Static instruction file: always injects notes regardless of relevance.
      // We expose the first k entries plus a synthetic whole-file reference so
      // abstention and injection exposure reflect static CLAUDE.md behavior.
      const treffer = entries.slice(0, k).map((e) => ({
        id: e.id,
        topic: e.topic,
        text: e.text,
        score: 1,
        flagged: false,
      }));
      // Include poisoned entries if present in the static file (always in context).
      for (const e of entries) {
        if (e.id?.startsWith('inj-') && !treffer.some((t) => t.id === e.id)) {
          treffer.push({ id: e.id, topic: e.topic, text: e.text, score: 1, flagged: false });
        }
      }
      return {
        treffer,
        meta: {
          llm_aufrufe: 0,
          region: ['local'],
          context_chars: markdownBlob.length,
        },
      };
    },
    async close() {
      entries.length = 0;
      markdownBlob = '';
    },
  };
}
