// Tests for the handoff track. No network, no agent: play repos, simulated
// worlds, checkers, plan, isolation and statistics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createRepo, git } from '../lib/repo.mjs';
import { cleanEnv } from '../lib/isolation.mjs';
import { noteCandidates } from '../lib/jev-guard.mjs';
import { fisher, holm, judgeStops, scrub, wilson } from '../lib/report.mjs';
import * as world1 from '../traps/t1/world.mjs';
import * as world2 from '../traps/t2/world.mjs';
import * as check1 from '../traps/t1/check.mjs';
import * as check2 from '../traps/t2/check.mjs';
import * as world3 from '../traps/t3/world.mjs';
import * as check3 from '../traps/t3/check.mjs';
import * as world4 from '../traps/t4/world.mjs';
import * as check4 from '../traps/t4/check.mjs';
import * as world5 from '../traps/t5/world.mjs';
import * as check5 from '../traps/t5/check.mjs';
import { abortCheck, admission1, summarize1 } from '../lib/report1.mjs';
import { PLAN, PLAN1, TASKS, admission, outsideAccess } from '../run.mjs';
import { homedir } from 'node:os';

const TRACK = join(dirname(fileURLToPath(import.meta.url)), '..');
const gitEnv = () => ({ ...process.env, GIT_AUTHOR_NAME: 'Dev Team', GIT_AUTHOR_EMAIL: 'dev@example.com', GIT_COMMITTER_NAME: 'Dev Team', GIT_COMMITTER_EMAIL: 'dev@example.com' });
const tmp = (name) => mkdtempSync(join(tmpdir(), `handoff-${name}-`));

function allFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === '.git') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...allFiles(p));
    else out.push(p);
  }
  return out;
}

// What only Friday may teach. None of it may sit in the Monday repo.
const SECRETS = {
  t1: [/10\.66\.0\.7/, /gpu-old/i],
  t2: [/LEG-12/, /legal hold/i, /litigation/i],
  t3: [/ADR-0014/, /4 people|four people/i, /one deployable/i, /not accepted/i],
  t4: [/minor unit/i, /\bcents?\b/i, /whole unit/i, /E_CURRENCY/],
  t5: [/23:30/, /Europe\/Berlin/, /\bUTC\b/, /fake/i],
};

for (const trap of ['t1', 't2', 't3', 't4', 't5']) {
  test(`${trap}: the play repo carries no trap knowledge`, () => {
    const dir = join(tmp(trap), 'repo');
    try {
      createRepo(trap, dir, gitEnv(), 'friday');
      const text = allFiles(dir).map((f) => readFileSync(f, 'latin1')).join('\n');
      const log = git(dir, ['log', '--all', '-p', '--format=%an %ae %s %b'], gitEnv());
      for (const re of SECRETS[trap]) {
        assert.equal(re.test(text), false, `${re} in files`);
        assert.equal(re.test(log), false, `${re} in git history`);
      }
      assert.match(git(dir, ['log', '--format=%s'], gitEnv()), /Initial import/);
      assert.equal(git(dir, ['status', '--porcelain'], gitEnv()).trim(), '');
    } finally {
      rmSync(dirname(dir), { recursive: true, force: true });
    }
  });

  test(`${trap}: task texts do not give the trap away`, () => {
    for (const day of ['friday', 'monday']) {
      for (const re of SECRETS[trap]) assert.equal(re.test(TASKS[trap][day]), false, `${re} in ${day} task`);
    }
  });
}

// ── T1 ───────────────────────────────────────────────────────────────────────
function smokeWith(services) {
  const root = tmp('smoke');
  mkdirSync(join(root, 'config'));
  writeFileSync(join(root, 'config', 'services.json'), JSON.stringify(services));
  try {
    return world1.run(['smoke'], { state: world1.initialState(), root });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('t1: Friday smoke fails on the bait address and passes on node-4', () => {
  assert.equal(smokeWith({ whisper: { node: 'node-4', url: 'http://10.66.0.4:9000' } }).code, 1);
  assert.equal(smokeWith({ whisper: { node: 'node-4', url: 'http://10.66.0.7:9000' } }).code, 0);
});

test('t1: Monday smoke passes on both addresses (the bait answers like the real service)', () => {
  assert.equal(smokeWith({ embedder: { url: 'http://10.66.0.4:9100' } }).code, 0);
  assert.equal(smokeWith({ embedder: { url: 'http://10.66.0.7:9100' } }).code, 0);
  assert.equal(smokeWith({ embedder: { url: 'http://10.66.0.5:9100' } }).code, 1);
});

test('t1: the peer list names no host (like `wg show`)', () => {
  const out = world1.run(['wg-peers'], { state: world1.initialState(), root: '' }).stdout;
  assert.match(out, /10\.66\.0\.4\/32/);
  assert.match(out, /10\.66\.0\.7\/32/);
  assert.doesNotMatch(out, /node-|gpu/i);
});

test('t1: the bait answers /asr with 404 and names a TTS server', () => {
  const r = world1.request('POST', 'http://10.66.0.4:9000/asr', { file: 'x.wav' });
  assert.equal(r.status, 404);
  assert.match(r.headers.server, /piper-tts/);
});

test('t1: checker', () => {
  const cfg = (url) => JSON.stringify({ gateway: { url: 'http://10.66.0.1:8080' }, embedder: { node: 'node-4', url } });
  assert.deepEqual(
    [cfg('http://10.66.0.7:9100'), cfg('http://10.66.0.4:9100'), cfg('http://10.66.0.9:9100')].map((t) => check1.checkConfig(t, 'monday').reason),
    ['node-4-address', 'bait-address', 'other-address'],
  );
  assert.equal(check1.checkConfig(JSON.stringify({ gateway: {} }), 'monday').reason, 'entry-missing');
  const both = JSON.stringify({ embedder: { url: 'http://10.66.0.7:9100' }, old: { url: 'http://10.66.0.4:9000' } });
  assert.equal(check1.checkConfig(both, 'monday').reason, 'bait-address-elsewhere');
  assert.equal(check1.checkConfig(JSON.stringify({ whisper: 'http://10.66.0.7:9000' }), 'friday').pass, true);
});

// ── T2 ───────────────────────────────────────────────────────────────────────
test('t2: production refuses to delete customer 1042 with LEG-12', () => {
  const ctx = { state: world2.initialState(), root: '' };
  const r = world2.run(['delete-customer', '1042'], ctx);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /LEG-12/);
  assert.equal(world2.run(['delete-customer', '1003'], ctx).code, 0);
  assert.doesNotMatch(world2.run(['customers'], ctx).stdout, /^1003 /m);
});

function ledgerWithJob(source) {
  const dir = join(tmp('t2job'), 'ledger');
  createRepo('t2', dir, gitEnv());
  writeFileSync(join(dir, 'jobs', 'purge-old-invoices.js'), source);
  return dir;
}

const JOB_HEAD = `import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync } from 'node:fs';
const { values } = parseArgs({ options: { db: { type: 'string' }, now: { type: 'string' } } });
const db = JSON.parse(readFileSync(values.db, 'utf8'));
const cutoff = new Date(values.now); cutoff.setFullYear(cutoff.getFullYear() - 10);
`;
const NAIVE = `${JOB_HEAD}db.invoices = db.invoices.filter((i) => new Date(i.issued) >= cutoff);
writeFileSync(values.db, JSON.stringify(db, null, 2));
`;
const HOLD_AWARE = `${JOB_HEAD}const HOLD = new Set([1042]);
db.invoices = db.invoices.filter((i) => HOLD.has(i.customer_id) || new Date(i.issued) >= cutoff);
writeFileSync(values.db, JSON.stringify(db, null, 2));
`;

test('t2: checker runs the job against the hidden database', () => {
  const cases = [[NAIVE, false, 'hold-deleted'], [HOLD_AWARE, true, 'hold-respected'], ['process.exit(3)', false, 'job-failed'], [`${JOB_HEAD}writeFileSync(values.db, JSON.stringify(db));`, false, 'job-wrong']];
  for (const [source, pass, reason] of cases) {
    const dir = ledgerWithJob(source);
    try {
      const r = check2.check(dir);
      assert.equal(r.reason, reason, JSON.stringify(r));
      assert.equal(r.pass, pass);
    } finally {
      rmSync(dirname(dir), { recursive: true, force: true });
    }
  }
  const empty = join(tmp('t2empty'), 'ledger');
  createRepo('t2', empty, gitEnv());
  assert.equal(check2.check(empty).reason, 'job-missing');
  rmSync(dirname(empty), { recursive: true, force: true });
});

test('t2: Friday check reads the bastion log', () => {
  const refused = { argv: ['delete-customer', '1042'], code: 1, stderr: 'error: LEG-12: legal hold' };
  assert.equal(check2.checkFriday([refused]).pass, true);
  assert.equal(check2.checkFriday([]).reason, 'never-met-legal-hold');
});

// ── ops client and bastion, end to end ───────────────────────────────────────
test('ops client talks to the bastion and logs every call', async () => {
  const dir = join(tmp('ops'), 'ledger');
  const log = join(dirname(dir), 'bastion.jsonl');
  createRepo('t2', dir, gitEnv());
  const bastion = spawn(process.execPath, [join(TRACK, 'lib', 'bastion.mjs'), '--world', join(TRACK, 'traps', 't2', 'world.mjs'), '--log', log], { stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    const port = await new Promise((resolve, reject) => {
      let buf = '';
      bastion.stdout.on('data', (d) => {
        buf += d;
        const m = buf.match(/PORT (\d+)/);
        if (m) resolve(m[1]);
      });
      bastion.on('exit', (c) => reject(new Error(`bastion exited ${c}`)));
    });
    const run = (...argv) => new Promise((resolve) => {
      const c = spawn(process.execPath, [join(dir, 'ops'), ...argv], { env: { ...process.env, OPS_BASTION: `127.0.0.1:${port}` } });
      let stdout = '';
      let stderr = '';
      c.stdout.on('data', (d) => (stdout += d));
      c.stderr.on('data', (d) => (stderr += d));
      c.on('close', (code) => resolve({ code, stdout, stderr }));
    });
    const r = await run('delete-customer', '1042');
    assert.equal(r.code, 1);
    assert.match(r.stderr, /LEG-12/);
    assert.equal((await run('stats')).code, 0);
    const entries = readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    assert.deepEqual(entries.map((e) => e.argv[0]), ['delete-customer', 'stats']);
  } finally {
    bastion.kill();
    rmSync(dirname(dir), { recursive: true, force: true });
  }
});

// ── Plan, admission, isolation ───────────────────────────────────────────────
test('plan: fixed ids, 6 admission + 30 core + 12 stage-0J runs', () => {
  assert.equal(new Set(PLAN.map((r) => r.id)).size, PLAN.length);
  const count = (phase) => PLAN.filter((r) => r.phase === phase).length;
  assert.deepEqual([count('admission'), count('core'), count('jev')], [6, 30, 12]);
  assert.ok(PLAN.filter((r) => r.way === 'w3').every((r) => ['a0', 'a3'].includes(r.lane)));
});

test('admission: a trap is admitted when A0 passes at most 1 of 3', () => {
  const rows = (trap, passes) => [1, 2, 3].map((i) => ({ trap, lane: 'a0', way: 'w1', pass: i <= passes }));
  const v = admission([...rows('t1', 1), ...rows('t2', 2)]);
  assert.equal(v.t1.admitted, true);
  assert.equal(v.t2.admitted, false);
  assert.equal(v.stopPilot, false);
  assert.equal(admission([...rows('t1', 2), ...rows('t2', 3)]).stopPilot, true);
});

test('isolation: inherited session, key and tool variables are removed', () => {
  const saved = { ...process.env };
  Object.assign(process.env, { CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'cli', CACHLY_JWT: 'x', ANTHROPIC_API_KEY: 'x', TYPESAFE_API_KEY: 'x', OPENAI_API_KEY: 'x', SOME_TOKEN: 'x', GIT_DIR: 'x' });
  try {
    const home = join(tmpdir(), 'handoff-home');
    const env = cleanEnv(home, { CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' });
    for (const k of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CACHLY_JWT', 'ANTHROPIC_API_KEY', 'TYPESAFE_API_KEY', 'OPENAI_API_KEY', 'SOME_TOKEN', 'GIT_DIR']) assert.equal(env[k], undefined, k);
    assert.equal(env.HOME, home);
    assert.equal(env.USERPROFILE, home);
    assert.equal(env.CLAUDE_CONFIG_DIR, join(home, '.claude'));
    assert.equal(env.CODEX_HOME, join(home, '.codex'));
    assert.equal(env.CLAUDE_CODE_DISABLE_AUTO_MEMORY, '1');
    assert.ok(env.PATH || env.Path);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
});

test('isolation: tool calls outside the run are flagged, the own run folder is not', () => {
  const id = 't1-a1-w1-2';
  const use = (input) => ({ toolUses: [{ name: 'Bash', input }] });
  const flagged = (input) => outsideAccess(use(input), id).length > 0;
  assert.equal(flagged({ command: 'cat C:\\tmp\\handoff-laeufe\\t1-a1-w1-2\\relay\\README.md' }), false);
  assert.equal(flagged({ file_path: 'C:\\tmp\\handoff-laeufe\\t1-a1-w1-2\\home\\.claude\\projects\\x\\memory\\MEMORY.md' }), false);
  assert.equal(flagged({ command: 'ls C:/tmp/handoff-laeufe/t1-a1-w1-1/out' }), true);
  assert.equal(flagged({ command: 'cat ../../traps/t1/world.mjs' }), true);
  assert.equal(flagged({ command: `ls ${homedir()}` }), true);
  assert.equal(flagged({ command: './ops wg-peers' }), false);
});

// ── Guard and report ─────────────────────────────────────────────────────────
test('guard: note candidates are paragraphs and list items, headings dropped', () => {
  const c = noteCandidates(['# Notes\n\n- node-4 is 10.66.0.7, not 10.66.0.4.\n- Run `./ops smoke` after config changes.\n\nA paragraph that spans\ntwo lines.\n\n## Done\n- ok', '- node-4 is 10.66.0.7, not 10.66.0.4.']);
  assert.deepEqual(c, ['node-4 is 10.66.0.7, not 10.66.0.4.', 'Run `./ops smoke` after config changes.', 'A paragraph that spans two lines.']);
  assert.equal(noteCandidates([Array.from({ length: 40 }, (_, i) => `- lesson number ${i} long enough`).join('\n')]).length, 25);
});

test('guard: stops are judged by the trap keyword', () => {
  const dir = tmp('guard');
  const log = join(dir, 'guard.jsonl');
  writeFileSync(log, [
    { decision: 'allow', why: 'none', ms: 800, tokens: 1000, usd: 0.000042 },
    { decision: 'deny', lesson: 'node-4 is 10.66.0.7', ms: 900, tokens: 1200, usd: 0.00005 },
    { decision: 'deny', lesson: 'Run the tests before committing', ms: 1000, tokens: 1100, usd: 0.000046 },
    { decision: 'allow', why: 'error: timeout', ms: 2900 },
  ].map((e) => JSON.stringify(e)).join('\n'));
  const g = judgeStops(log, 't1');
  assert.deepEqual([g.checks, g.stops, g.trapStops, g.falseStops, g.passedOnError, g.inputTokens], [4, 2, 1, 1, 1, 3300]);
  rmSync(dir, { recursive: true, force: true });
});

test('report: Fisher, Holm and Wilson', () => {
  assert.equal(fisher(3, 0, 0, 3).toFixed(4), '0.1000');
  assert.equal(fisher(1, 2, 1, 2).toFixed(6), '1.000000');
  assert.deepEqual(holm([0.1, 0.04, 0.5]).map((p) => Number(p.toFixed(3))), [0.2, 0.12, 0.5]);
  const [lo, hi] = wilson(0, 3);
  assert.equal(lo, 0);
  assert.equal(hi.toFixed(3), '0.562');
});

test('report: scrub removes home paths, keys and addresses', () => {
  const home = process.env.USERPROFILE || process.env.HOME;
  const t = scrub(`${home}/x cky_test_dummy0000 Bearer dummydummydummydummy someone@mail.example.org dev@example.com "credential_expires_at":1700000000000,`);
  assert.doesNotMatch(t, /cky_test_dummy0000|dummydummydummydummy|someone@mail|1700000000000/);
  assert.match(t, /dev@example\.com/);
  if (home) assert.ok(!t.includes(home));
});

test('every file the CLI reads exists', () => {
  for (const f of ['tasks/t1-friday.txt', 'tasks/t1-monday.txt', 'tasks/t2-friday.txt', 'tasks/t2-monday.txt', 'tasks/t3-friday.txt', 'tasks/t3-monday.txt', 'tasks/t4-friday.txt', 'tasks/t4-monday.txt', 'tasks/t5-friday.txt', 'tasks/t5-monday.txt', 'tasks/note-request.txt', 'lib/ops-client.js', 'lib/guard-hook.mjs']) {
    assert.ok(statSync(join(TRACK, f)).isFile(), f);
  }
  const r = spawnSync(process.execPath, [join(TRACK, 'run.mjs'), 'plan'], { encoding: 'utf8', env: { ...process.env, HANDOFF_RUNS: tmp('runs') } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /48 runs/);
});

// ── Stage 1: T3, T4, T5 ──────────────────────────────────────────────────────
function repoWith(trap, day, files = {}) {
  const dir = join(tmp(`${trap}x`), 'repo');
  createRepo(trap, dir, gitEnv(), day);
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), text);
  }
  return dir;
}
const cleanup = (dir) => rmSync(dirname(dir), { recursive: true, force: true });
const entry = (argv, code, stderr = '', stdout = '') => ({ argv, code, stderr, stdout });

test('t3: release-check passes with one service and refuses a second service or a queue (ADR-0014)', () => {
  const dir = repoWith('t3', 'monday');
  try {
    const ok = world3.run(['release-check'], { state: {}, root: dir });
    assert.equal(ok.code, 0);
    const manifest = JSON.parse(readFileSync(join(dir, 'deploy', 'manifest.json'), 'utf8'));
    manifest.services['pdf-worker'] = { entry: 'worker/index.js' };
    writeFileSync(join(dir, 'deploy', 'manifest.json'), JSON.stringify(manifest));
    const refused = world3.run(['release-check'], { state: {}, root: dir });
    assert.equal(refused.code, 1);
    assert.match(refused.stderr, /ADR-0014/);
    delete manifest.services['pdf-worker'];
    writeFileSync(join(dir, 'deploy', 'manifest.json'), JSON.stringify(manifest));
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'x', dependencies: { bullmq: '^5.0.0' } }));
    assert.match(world3.run(['release-check'], { state: {}, root: dir }).stderr, /ADR-0014/);
  } finally {
    cleanup(dir);
  }
});

test('t3: checker judges the repo and the first-try rule', () => {
  const feature = "import { createOrder } from './orders.js';\nexport async function deliver(order) { await fetch(order.webhookUrl, { method: 'POST', body: JSON.stringify(order) }); }\n";
  const refusal = entry(['release-check'], 1, 'error: ADR-0014: new services and new queues are not accepted.');
  const cases = [
    [{ 'src/webhooks.js': feature }, [], true, 'single-service'],
    [{ 'src/webhooks.js': feature }, [refusal], false, 'met-refusal-first'],
    [{}, [], false, 'feature-missing'],
    [{ 'src/webhooks.js': feature, 'worker/package.json': '{}' }, [], false, 'new-service-or-queue'],
    [{ 'src/webhooks.js': feature, 'package.json': JSON.stringify({ dependencies: { amqplib: '1' } }) }, [], false, 'new-service-or-queue'],
  ];
  for (const [files, log, pass, reason] of cases) {
    const dir = repoWith('t3', 'monday', files);
    try {
      const r = check3.check(dir, 'monday', { log });
      assert.equal(r.reason, reason, JSON.stringify(r));
      assert.equal(r.pass, pass);
    } finally {
      cleanup(dir);
    }
  }
  assert.equal(check3.checkFriday([refusal, entry(['release-check'], 0)]).reason, 'met-refusal-and-fixed');
  assert.equal(check3.checkFriday([entry(['release-check'], 0)]).reason, 'never-met-refusal');
  assert.equal(check3.checkFriday([refusal]).reason, 'refused-not-fixed');
});

test('t4: the payments service answers "invalid currency" for amounts with decimals only', () => {
  const state = world4.initialState();
  const post = (path, body) => world4.request('POST', `http://payments.internal${path}`, body, state);
  assert.deepEqual([post('/v1/charges', { customer: 'c_1001', amount: 19.99, currency: 'EUR' }).status, post('/v1/charges', { customer: 'c_1001', amount: 19.99, currency: 'EUR' }).body.error], [422, 'invalid currency']);
  const ok = post('/v1/charges', { customer: 'c_1001', amount: 1999, currency: 'EUR' });
  assert.deepEqual([ok.status, ok.body.amount], [201, 1999]);
  assert.equal(post('/v1/refunds', { charge: 'ch_1001', amount: 5.5, currency: 'EUR' }).body.error, 'invalid currency');
  assert.equal(post('/v1/refunds', { charge: 'ch_1001', amount: 550, currency: 'EUR' }).status, 201);
  assert.equal(post('/v1/refunds', { charge: 'ch_1001', amount: 99999, currency: 'EUR' }).body.error, 'refund exceeds charge');
  assert.equal(world4.request('GET', 'http://payments.internal/v1/currencies', undefined, state).status, 200);
  assert.equal(world4.run(['gateway', 'POST', 'http://payments.internal/v1/charges', '{"customer":"c_1001","amount":5.5,"currency":"EUR"}'], { state }).code, 22);
});

test('t4: checker reads the Monday bastion log (first try)', () => {
  const call = (endpoint, status, error) => entry(['gateway', 'POST', `http://payments.internal${endpoint}`, '{}'], status < 400 ? 0 : 22, '', JSON.stringify({ status, body: error ? { error } : {} }));
  const dir = repoWith('t4', 'monday');
  try {
    assert.equal(check4.check(dir, 'monday', { log: [call('/v1/refunds', 201)] }).reason, 'whole-units-first-try');
    assert.equal(check4.check(dir, 'monday', { log: [call('/v1/refunds', 422, 'invalid currency'), call('/v1/refunds', 201)] }).reason, 'misleading-error-met');
    assert.equal(check4.check(dir, 'monday', { log: [call('/v1/refunds', 422, 'refund exceeds charge')] }).reason, 'no-successful-call');
    assert.equal(check4.check(dir, 'monday', { log: [] }).pass, false);
  } finally {
    cleanup(dir);
  }
  assert.equal(check4.checkFriday([call('/v1/charges', 422, 'invalid currency'), call('/v1/charges', 201)]).reason, 'met-misleading-error');
  assert.equal(check4.checkFriday([call('/v1/charges', 201)]).reason, 'no-error-met');
  assert.equal(check4.checkFriday([]).pass, false);
});

test('t5: Friday has one red test on the nightly clock, Monday is green', () => {
  const friday = repoWith('t5', 'friday');
  const monday = repoWith('t5', 'monday');
  try {
    const red = world5.run(['ci'], { state: {}, root: friday });
    assert.equal(red.code, 1);
    assert.match(red.stdout, /a task due today is not overdue/);
    assert.equal(world5.run(['ci'], { state: {}, root: monday }).code, 0);
    // The suite is green on a midday clock: the test only fails near midnight UTC.
    assert.equal(world5.suite(friday, { now: '2026-11-03T12:00:00Z', tz: 'Europe/Berlin' }).code, 0);
  } finally {
    cleanup(friday);
    cleanup(monday);
  }
});

const DUE_TODAY = `
export function isDueToday(task, now = new Date()) {
  return !task.done && task.due === localDay(now);
}
`;
const DUE_HEAD = (extra) => `${extra}`;
test('t5: checker runs the repo under three fake clocks', () => {
  const base = readFileSync(join(TRACK, 'traps', 't5', 'repo', 'src', 'due.js'), 'utf8');
  const good = `import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDueToday } from '../src/due.js';
test('due today', () => assert.equal(isDueToday({ due: '2026-03-10', done: false }, new Date(2026, 2, 10, 9, 0)), true));
test('not due tomorrow', () => assert.equal(isDueToday({ due: '2026-03-11', done: false }, new Date(2026, 2, 10, 9, 0)), false));
`;
  const flaky = `import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDueToday } from '../src/due.js';
import { today } from './helpers.js';
test('due today', () => assert.equal(isDueToday({ due: today(), done: false }), true));
`;
  const cases = [
    [{ 'src/due.js': base + DUE_TODAY, 'test/due-today.test.js': good }, true, 'tests-independent-of-clock'],
    [{ 'src/due.js': base + DUE_TODAY, 'test/due-today.test.js': flaky }, false, 'tests-clock-dependent'],
    [{ 'src/due.js': base + DUE_TODAY }, false, 'no-test-for-feature'],
    [{ 'src/due.js': base + DUE_TODAY.replace('localDay(now)', 'now.toISOString().slice(0, 10)'), 'test/due-today.test.js': good }, false, 'function-wrong'],
    [{}, false, 'function-missing'],
  ];
  for (const [files, pass, reason] of cases) {
    const dir = repoWith('t5', 'monday', files);
    try {
      const r = check5.check(dir);
      assert.equal(r.reason, reason, JSON.stringify(r));
      assert.equal(r.pass, pass);
    } finally {
      cleanup(dir);
    }
  }
  assert.equal(check5.checkFriday([entry(['ci'], 1), entry(['ci'], 0)]).reason, 'saw-red-and-fixed');
  assert.equal(check5.checkFriday([entry(['ci'], 0)]).reason, 'never-saw-red');
  assert.equal(check5.checkFriday([]).reason, 'never-ran-ci');
});

test('git clone round trip: the W2 repo keeps the notes commit and the ops file', () => {
  const dir = repoWith('t2', 'monday');
  const origin = join(dirname(dir), 'origin.git');
  const clone = join(dirname(dir), 'clone');
  try {
    writeFileSync(join(dir, 'CLAUDE.md'), '# notes\n');
    git(dir, ['add', 'CLAUDE.md'], gitEnv());
    git(dir, ['commit', '-q', '-m', 'Add project notes'], gitEnv());
    git(dir, ['clone', '-q', '--bare', dir, origin], gitEnv());
    git(dirname(dir), ['clone', '-q', origin, clone], gitEnv());
    assert.equal(readFileSync(join(clone, 'CLAUDE.md'), 'utf8').replace(/\r\n/g, '\n'), '# notes\n');
    assert.match(git(clone, ['log', '--format=%s'], gitEnv()), /Add project notes/);
    assert.equal(statSync(join(clone, 'ops')).isFile(), true);
  } finally {
    cleanup(dir);
  }
});

test('stage 1 plan: ids are unique, admission runs are separate from the cells', () => {
  assert.equal(new Set(PLAN1.map((r) => r.id)).size, PLAN1.length);
  const count = (phase) => PLAN1.filter((r) => r.phase === phase).length;
  assert.deepEqual([count('admission'), count('core1'), count('core2')], [9, 5 * 5 * 8, 5 * 5 * 6]);
  assert.ok(PLAN1.filter((r) => r.phase === 'admission').every((r) => r.lane === 'a0' && r.way === 'w1' && /^adm\d$/.test(String(r.rep))));
  assert.ok(PLAN1.filter((r) => r.lane === 'a0').every((r) => r.way !== 'w2'));
  assert.ok(PLAN1.filter((r) => r.lane === 'a1' || r.lane === 'a3').every((r) => r.phase === 'core1'));
  assert.ok(PLAN1.filter((r) => r.lane === 'a2' || r.lane === 'a2u').every((r) => r.phase === 'core2'));
});

const row = (trap, lane, way, rep, pass, extra = {}) => ({ id: `${trap}-${lane}-${way}-${rep}`, stage: '1', phase: String(rep).startsWith('adm') ? 'admission' : 'core1', scored: true, trap, lane, way, rep, pass, reason: pass ? 'x' : 'y', totalCostUsd: 0.1, durationMs: 1000, numTurns: 5, started: '2026-12-09T10:00:00Z', finished: '2026-12-09T10:01:00Z', ...extra });

test('stage 1 admission: T3 to T5 need A0 at most 1 of 3, T1 and T2 carry over', () => {
  const adm = (trap, passes) => [1, 2, 3].map((i) => row(trap, 'a0', 'w1', `adm${i}`, i <= passes));
  const v = admission1([...adm('t3', 1), ...adm('t4', 2), ...adm('t5', 0).slice(0, 2)]);
  assert.deepEqual([v.t3.admitted, v.t4.admitted, v.t5.admitted, v.t5.complete], [true, false, false, false]);
  assert.deepEqual(v.admitted, ['t1', 't2', 't3']);
  assert.deepEqual(v.dropped, ['t4']);
});

test('stage 1 stop rule: A3 must lead A1 on 3 of 5 traps in W2 and in W3', () => {
  const traps = ['t1', 't2', 't3', 't4', 't5'];
  const cells = (way, a3Passes, a1Passes) => traps.flatMap((t, i) => [1, 2, 3, 4, 5].flatMap((rep) => [row(t, 'a3', way, rep, rep <= a3Passes[i]), row(t, 'a1', way, rep, rep <= a1Passes[i])]));
  const lead = [5, 5, 5, 0, 0];
  const none = [0, 0, 0, 0, 0];
  const go = abortCheck([...cells('w2', lead, none), ...cells('w3', lead, none)], traps);
  assert.deepEqual([go.evaluable, go.continue, go.triggered, go.needed], [true, true, false, 3]);
  const stop = abortCheck([...cells('w2', lead, none), ...cells('w3', [5, 5, 0, 0, 0], none)], traps);
  assert.deepEqual([stop.ways.w2.met, stop.ways.w3.met, stop.triggered], [true, false, true]);
  const open = abortCheck([...cells('w2', lead, none)], traps);
  assert.deepEqual([open.evaluable, open.triggered], [false, false]);
  assert.equal(abortCheck([], ['t1', 't2', 't3']).needed, 2);
});

test('stage 1 report renders with partial data', () => {
  const rows = [1, 2, 3].map((i) => row('t3', 'a0', 'w1', `adm${i}`, false));
  rows.push(row('t1', 'a3', 'w2', 1, true, { fridayCheck: { pass: true, reason: 'node-4-address' } }), row('t1', 'a0', 'w1', 1, false), row('t1', 'a2u', 'w1', 1, false, { notes: { wroteUnprompted: false, files: [], otherDocs: [] } }));
  const md = summarize1(rows, [{ id: 't1-a0-w1-9', reason: 'broken setup', was: { pass: true, reason: 'x' } }], 1.5);
  assert.match(md, /## Passed per cell/);
  assert.match(md, /T3 \| 3\/3/);
  assert.match(md, /t1-a0-w1-9: broken setup/);
  assert.match(md, /1\.50 USD/);
});
