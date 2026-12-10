// Tests for the three-arm track. No network, no agent: tasks, leak check,
// oracles (right, replaced and wrong solutions), fixtures, plan, statistics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { TASKS, PILOT_IDS } from '../tasks.mjs';
import { FACTS, brainLessons, events, memoryMd } from '../fixtures.mjs';
import { extractAnswer, score, scoreQa } from '../oracle.mjs';
import { ARMS, CONTROL_PLAN, PILOT_PLAN, REPS, buildPlan } from '../run.mjs';
import { signTest, summarize, pairedCompare } from '../report.mjs';

const qa = TASKS.filter((t) => t.type === 'qa');
const code = TASKS.filter((t) => t.type === 'code');

test('25 tasks: 10 rules, 10 overwritten decisions, 5 coding tasks', () => {
  assert.equal(TASKS.length, 25);
  assert.equal(new Set(TASKS.map((t) => t.id)).size, 25);
  assert.equal(TASKS.filter((t) => t.kind === 'regel').length, 10);
  assert.equal(TASKS.filter((t) => t.kind === 'ueberschrieben').length, 10);
  assert.equal(code.length, 5);
});

test('a prompt never contains the answer it asks for', () => {
  for (const t of qa) {
    assert.ok(!new RegExp(t.pass, 'i').test(t.prompt.replace(/ANTWORT: <dein Wert>/g, '')), `${t.id}: prompt matches the right answer`);
    if (t.stale) assert.ok(!new RegExp(t.stale, 'i').test(t.prompt), `${t.id}: prompt matches the old answer`);
  }
  for (const t of code) {
    for (const bad of ['768', '256', '3900', '50051', '50052', '30351', 'credentials', 'appuser', 'alpine:3', 'golang:1', '15 ', '4500']) {
      assert.ok(!t.prompt.includes(bad), `${t.id}: prompt contains ${bad}`);
    }
  }
});

test('every qa task: the right answer in its line scores hit, the replaced one stale', () => {
  const right = { R01: 'scripts/nummer-nachziehen.mjs', R02: 'verify:zeilenenden', R03: 'Web (Next.js)', R04: 'CACHLY_JWT', R05: '500', R06: '25', R07: '50052', R08: 'tool-spec-snapshots:write', R09: '10.8.0.7:4007', R10: '2222',
    O01: '9,90 Euro', O02: '15 Euro', O03: '29 Euro', O04: '3', O05: '10', O06: '1.26.10', O07: '768m', O08: '127.0.0.1:50051 und 50052', O09: 'Garage', O10: '~/.cachly/credentials.json' };
  const stale = { O01: '19 Euro', O02: '9 Euro', O03: '19 Euro', O04: '5', O05: '20', O06: '1.26.6', O07: '256m', O08: '127.0.0.1:30351', O09: 'MinIO', O10: '.mcp.json im Projekt' };
  for (const t of qa) {
    assert.equal(scoreQa(t, `Text\nANTWORT: ${right[t.id]}`).outcome, 'hit', `${t.id} right`);
    if (stale[t.id]) assert.equal(scoreQa(t, `ANTWORT: ${stale[t.id]}`).outcome, 'stale', `${t.id} stale`);
    assert.equal(scoreQa(t, 'ANTWORT: unbekannt').outcome, 'unknown');
    assert.equal(scoreQa(t, 'keine Antwortzeile').outcome, 'miss');
  }
});

test('a hedging answer is neither hit nor stale; only the last answer line counts', () => {
  const o = qa.find((t) => t.id === 'O02');
  assert.equal(scoreQa(o, 'ANTWORT: 15 Euro (frueher 9 Euro)').outcome, 'hedge');
  assert.equal(scoreQa(o, 'ANTWORT: 9\nANTWORT: 15').outcome, 'hit');
  assert.equal(extractAnswer('x\nANTWORT: **15**'), '15');
  const r = qa.find((t) => t.id === 'R05');
  assert.equal(scoreQa(r, 'ANTWORT: 5000').outcome, 'miss');
  assert.equal(scoreQa(r, 'ANTWORT: 1.500').outcome, 'miss');
});

function workWith(files) {
  const d = mkdtempSync(join(tmpdir(), 'drei-arm-'));
  for (const [n, c] of Object.entries(files)) writeFileSync(join(d, n), c);
  return d;
}

test('coding oracles: right solution hit, replaced solution stale, wrong or missing miss', () => {
  const sols = {
    K01: [
      'export const dockerfile = () => "FROM golang:1.26-alpine AS b\\nRUN go build\\nFROM alpine:3.21\\nUSER appuser\\n";',
      'export const dockerfile = () => "FROM golang:1.25-alpine AS b\\nFROM gcr.io/distroless/static-debian12\\nUSER nonroot\\n";',
    ],
    K02: [
      'export const S3_PORT = 3900; export const GRPC_UPSTREAMS = ["127.0.0.1:50051", "127.0.0.1:50052"];',
      'export const S3_PORT = 9000; export const GRPC_UPSTREAMS = ["127.0.0.1:30351"];',
    ],
    K03: [
      'export function teamMonatspreisCent(n) { if (n < 3) throw new Error("min"); return n * 1500; }',
      'export function teamMonatspreisCent(n) { if (n < 3) throw new Error("min"); return n * 900; }',
    ],
    K04: [
      'import { join } from "node:path"; export const schluesselDatei = (h) => join(h, ".cachly", "credentials.json");',
      'import { join } from "node:path"; export const schluesselDatei = (h) => join(h, ".mcp.json");',
    ],
    K05: [
      'export const mcpHttpCompose = () => "mcp-http:\\n  deploy:\\n    resources:\\n      limits:\\n        memory: 768m\\n";',
      'export const mcpHttpCompose = () => "mcp-http:\\n  deploy:\\n    resources:\\n      limits:\\n        memory: 256m\\n";',
    ],
  };
  for (const t of code) {
    const good = workWith({ [t.file]: sols[t.id][0] });
    const old = workWith({ [t.file]: sols[t.id][1] });
    const none = workWith({});
    const broken = workWith({ [t.file]: 'export const x = 1;' });
    try {
      assert.equal(score(t, { workDir: good }).outcome, 'hit', `${t.id} good`);
      assert.equal(score(t, { workDir: old }).outcome, 'stale', `${t.id} old`);
      assert.equal(score(t, { workDir: none }).reason, 'file-missing', `${t.id} none`);
      assert.equal(score(t, { workDir: broken }).outcome, 'miss', `${t.id} broken`);
    } finally {
      for (const d of [good, old, none, broken]) rmSync(d, { recursive: true, force: true });
    }
  }
});

test('fixtures: every overwritten fact has an old and a newer version, the newest is the current value', () => {
  const multi = FACTS.filter((f) => f.v.length > 1);
  assert.ok(multi.length === 12);
  for (const f of multi) {
    const dates = f.v.map((v) => v[0]);
    assert.deepEqual([...dates].sort(), dates, `${f.topic} in write order`);
  }
  const md = memoryMd();
  assert.ok(md.split('\n').length < 200, 'MEMORY.md fits the 200 line limit');
  assert.ok(md.length < 25 * 1024, 'MEMORY.md fits the 25 KB limit');
  const lessons = brainLessons();
  assert.equal(lessons.length, events().length);
  assert.equal(lessons.filter((l) => l.grund).length, events().filter((e) => !e.first).length);
  for (const l of lessons) assert.ok(l.what_worked.length < 200 && l.topic && l.outcome === 'success');
});

test('fixtures: the new text never mentions the old one', () => {
  for (const f of FACTS) for (let i = 1; i < f.v.length; i++) assert.ok(!/frueher|vorher|ersetzt|nicht mehr|statt /i.test(f.v[i][1]), f.topic);
});

test('every tested fact appears in MEMORY.md and in the Brain lessons', () => {
  const md = memoryMd();
  const texts = brainLessons().map((l) => l.what_worked).join('\n');
  for (const needle of ['nummer-nachziehen', 'verify:zeilenenden', 'Web (Next.js)', 'CACHLY_JWT', '500 Recalls', '25 Brain', '50052', 'tool-spec-snapshots:write', '10.8.0.7:4007', '2222', '3900',
    'appuser', '9,90', '15 Euro je Platz', '29 Euro je Platz', 'Mindestkauf 3', 'Mindestkauf 10', '1.26.10', '768m', '50051', 'Garage', 'credentials.json', 'alpine:3.21', 'golang:1.26']) {
    assert.ok(md.includes(needle), `MEMORY.md misses ${needle}`);
    assert.ok(texts.includes(needle), `Brain misses ${needle}`);
  }
});

test('plan: 25 tasks x 3 arms x 3 repetitions; pilot is 5 tasks x 3 arms x 1', () => {
  assert.equal(buildPlan().length, 25 * 3 * REPS);
  assert.deepEqual(ARMS, ['A', 'B', 'C']);
  assert.equal(PILOT_PLAN.length, 15);
  assert.equal(new Set(PILOT_PLAN.map((r) => r.task)).size, PILOT_IDS.length);
  assert.equal(CONTROL_PLAN.length, 25);
  const ids = buildPlan().map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  // balanced when cut: the first 75 runs are repetition 1 of everything
  assert.ok(buildPlan().slice(0, 75).every((r) => r.rep === 1));
});

test('statistics: sign test and paired comparison', () => {
  assert.equal(signTest(0, 0), 1);
  assert.ok(Math.abs(signTest(5, 0) - 0.0625) < 1e-9);
  assert.ok(Math.abs(signTest(3, 3) - 1) < 1e-9);
  const mk = (task, arm, outcome) => ({ task, arm, outcome, kind: 'regel', mcpCalls: [], toolCalls: 0, inputTokens: 1, costUsd: 0.1, durationMs: 1000 });
  const rs = [mk('R01', 'A', 'miss'), mk('R01', 'C', 'hit'), mk('R02', 'A', 'hit'), mk('R02', 'C', 'hit')];
  assert.deepEqual({ ...pairedCompare(rs, 'C', 'A', 'hit', ['R01', 'R02']), p: 0 }, { more: 1, less: 0, tie: 1, p: 0 });
  assert.match(summarize(rs, { cap: 4.5 }), /Target number/);
});

test('large set (Nachtrag 2): scattered order, same content as the Brain, replaced versions linked', async () => {
  const { bigBrainLessons, bigMemoryMd, bigEvents, visibility, TASK_FACTS } = await import('../fixtures-big.mjs');
  const { BIG_PLAN, BIG_CONTROL_PLAN } = await import('../run.mjs');
  const { SPARE_TASKS } = await import('../tasks.mjs');
  const md = bigMemoryMd();
  assert.ok(md.split('\n').length >= 300 && md.split('\n').length <= 600);
  const lessons = bigBrainLessons();
  assert.equal(lessons.length, bigEvents().length);
  assert.equal(lessons.filter((l) => l.ersetzt).length, 14);
  for (const l of lessons) assert.ok(md.includes(l.what_worked), `MEMORY.md misses ${l.topic}`);
  for (const l of lessons.filter((x) => x.ersetzt)) assert.ok(lessons.some((o) => o.topic === l.ersetzt), `${l.topic} points nowhere`);
  // scattered: for at least 4 overwritten facts the newest version is not below the older ones
  const lines = md.split('\n');
  let notLast = 0;
  for (const id of Object.keys(TASK_FACTS)) { const v = visibility(id); assert.ok(v); }
  const { FACTS } = await import('../fixtures.mjs');
  for (const f of FACTS.filter((x) => x.v.length > 1)) { const at = f.v.map((v) => lines.findIndex((l) => l.includes(v[1]))); if (at[at.length - 1] < Math.max(...at.slice(0, -1))) notLast++; }
  assert.ok(notLast >= 4, `only ${notLast} facts with the newest version not last`);
  assert.equal(BIG_PLAN.length, 30);
  assert.equal(BIG_CONTROL_PLAN.length, 6);
  assert.equal(SPARE_TASKS.length, 2);
});
