// Large note file (Nachtrag 2): the same facts as fixtures.mjs, but buried in
// ~370 real, dated notes taken from the repo's own change history (fillers-big.json,
// chosen by a keyword filter that removes everything about the tested facts),
// and in SCATTERED order, so the newest version of a fact is often NOT last.
// Content and dates are identical in MEMORY.md and in the Brain lessons; only
// the storage form differs (Brain: a newer version has its own topic and
// `ersetzt` = the older topic).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FACTS } from './fixtures.mjs';

const FILLERS = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fillers-big.json'), 'utf8')).slice(0, 290);
const ddmm = (d) => d.slice(8, 10) + '.' + d.slice(5, 7) + '.';

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// One event per note. `brainTopic`/`ersetzt` only matter for the Brain.
export function bigEvents() {
  const ev = [];
  for (const f of FACTS) f.v.forEach(([date, text], i) => ev.push({ date, topic: f.topic, text, tags: f.tags, brainTopic: i ? `${f.topic}-v${i + 1}` : f.topic, ersetzt: i ? (i > 1 ? `${f.topic}-v${i}` : f.topic) : null, fact: true }));
  FILLERS.forEach(([date, s], i) => ev.push({ date, topic: `repo:aenderung-${String(i + 1).padStart(3, '0')}`, text: `Geaendert: ${s}`, tags: ['repo'], brainTopic: `repo:aenderung-${String(i + 1).padStart(3, '0')}`, ersetzt: null, fact: false }));
  return ev;
}

// Scattered: seeded shuffle, so write order and line order differ.
export function bigMemoryOrder() {
  const rnd = mulberry32(20261209);
  const a = bigEvents();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function bigMemoryMd() {
  const lines = ['# Memory Index', '', '## Notizen'];
  for (const e of bigMemoryOrder()) lines.push(`- [${e.topic}](${e.topic.replace(/[^a-z0-9]+/g, '-')}.md) — ${e.text} (notiert ${ddmm(e.date)})`);
  return lines.join('\n') + '\n';
}

// Brain lessons in write order (older before newer), as calls for the MCP server.
export function bigBrainLessons() {
  return bigEvents().sort((a, b) => (a.date + a.topic).localeCompare(b.date + b.topic)).map((e) => {
    const args = { topic: e.brainTopic, outcome: 'success', what_worked: `${e.text} (notiert ${ddmm(e.date)})`, context: `Projekt cachly, Thema ${e.topic}`, tags: e.tags, severity: 'minor' };
    if (e.ersetzt) args.ersetzt = e.ersetzt;
    return args;
  });
}

export const TASK_FACTS = { O01: 'preise:solo', O02: 'preise:team-je-platz', O03: 'preise:business-je-platz', O04: 'preise:team-mindestkauf', O05: 'preise:business-mindestkauf', O06: 'api:go-version', O07: 'infra:mcp-http-speicher', O08: 'infra:grpc-weiterleitung', O09: 'infra:s3-software', O10: 'cli:schluesseldatei', O11: 'api:docker-build-image', O12: 'api:docker-laufzeit-image' };

// What Claude loads at session start: the first 200 lines or 25 KB of MEMORY.md, whichever ends first.
export function visibleMemory(md = bigMemoryMd()) {
  const out = [];
  let bytes = 0;
  for (const l of md.split('\n')) {
    bytes += Buffer.byteLength(l) + 1;
    if (out.length >= 200 || bytes > 25 * 1024) break;
    out.push(l);
  }
  return out.join('\n');
}

// For a task: is the newest version of its fact in the loaded part, and is an older one?
export function visibility(taskId) {
  const f = FACTS.find((x) => x.topic === TASK_FACTS[taskId]);
  if (!f) return null;
  const vis = visibleMemory();
  const has = (t) => vis.includes(t);
  return { newVisible: has(f.v[f.v.length - 1][1]), oldVisible: f.v.slice(0, -1).some((v) => has(v[1])) };
}
