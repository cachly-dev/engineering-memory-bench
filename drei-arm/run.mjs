#!/usr/bin/env node
// Three-arm test "Claude auto memory vs cachly". See PREREGISTRATION.md.
//
//   node run.mjs plan [--pilot]                 the planned runs
//   node run.mjs seed                           create the test Brain and fill it
//   node run.mjs run [--pilot] [--parallel N] [--ids a,b] [--max N]
//   node run.mjs report                         tables from results.jsonl
//   node run.mjs teardown                       delete the test Brain and its keys
//
// Arms:  A = Claude auto memory (MEMORY.md), B = MEMORY.md and cachly,
//        C = cachly only (auto memory off, empty MEMORY.md),
//        N = control without any memory (admission check, see PREREGISTRATION.md).
// Every run: its own HOME, its own empty work folder, login copied in, nothing
// else of the host user visible (reuses ../handoff/lib/isolation.mjs).
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { spawnSync } from 'node:child_process';
import { MODEL, runClaude } from '../handoff/lib/agents.mjs';
import { claudeLoginChanged, cleanEnv, copyClaudeLogin, prepareHome } from '../handoff/lib/isolation.mjs';
import { removeDir } from '../handoff/lib/repo.mjs';
import { brainLessons as smallLessons, memoryMd as smallMemory } from './fixtures.mjs';
import { bigBrainLessons, bigMemoryMd, visibility } from './fixtures-big.mjs';
const brainLessons = () => (BIG ? bigBrainLessons() : smallLessons());
const memoryMd = () => (BIG ? bigMemoryMd() : smallMemory());
import { PILOT_IDS, TASKS, taskById } from './tasks.mjs';
import { score } from './oracle.mjs';
import { summarize } from './report.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const BIG = process.env.DREI_ARM_BIG === '1';
export const RUNS = process.env.DREI_ARM_RUNS || (BIG ? 'C:/tmp/drei-arm-laeufe-gross' : 'C:/tmp/drei-arm-laeufe');
export const ARMS = ['A', 'B', 'C'];
export const D_PLAN = [{ id: 'O02-D-1', task: 'O02', arm: 'D', rep: 1 }]; // the single probe run of arm D
export const REPS = 3;
export const MAX_TURNS = 12;
export const COST_CAP_USD = Number(process.env.DREI_ARM_CAP || 4.5); // total deckel is 5 USD; 0.5 reserve
const MIN_LOGIN_MINUTES = 22;
const read = (p) => readFileSync(p, 'utf8');

// ── Plan ──────────────────────────────────────────────────────────────────────
// Order: repetition by repetition, so a stop at the cost cap leaves a balanced set.
export function buildPlan({ arms = ARMS } = {}) {
  const runs = [];
  for (let rep = 1; rep <= REPS; rep++) for (const t of TASKS) for (const arm of arms) runs.push({ id: `${t.id}-${arm}-${rep}`, task: t.id, arm, rep });
  return runs;
}
export const BIG_TASKS = ['O01', 'O02', 'O03', 'O04', 'O11', 'O06', 'O07', 'O08', 'O09', 'O10'];
export const BIG_CONTROL = ['O01', 'O04', 'O05', 'O09', 'O10', 'O11'];
export const BIG_PLAN = BIG_TASKS.flatMap((t) => ARMS.map((arm) => ({ id: `${t}-${arm}-1`, task: t, arm, rep: 1 })));
export const BIG_CONTROL_PLAN = BIG_CONTROL.map((t) => ({ id: `${t}-N-1`, task: t, arm: 'N', rep: 1 }));
export const PILOT_PLAN = buildPlan().filter((r) => r.rep === 1 && PILOT_IDS.includes(r.task));
export const CONTROL_PLAN = TASKS.map((t) => ({ id: `${t.id}-N-1`, task: t.id, arm: 'N', rep: 1 }));

const stateFile = () => join(RUNS, 'brain.json');
const loadState = () => (existsSync(stateFile()) ? JSON.parse(read(stateFile())) : null);

class StopRunner extends Error {}

export const ledgerTotal = () => {
  const f = join(RUNS, 'results.jsonl');
  if (!existsSync(f)) return 0;
  return read(f).split('\n').filter(Boolean).reduce((a, l) => a + (JSON.parse(l).costUsd ?? 0), 0);
};

async function waitForLogin(home) {
  for (let i = 0; i < 80; i++) {
    const r = copyClaudeLogin(home, MIN_LOGIN_MINUTES);
    if (r.ok) return r;
    await new Promise((res) => setTimeout(res, 30000));
  }
  throw new StopRunner('Claude login was not refreshed within 40 min');
}

// Tokens of the first model call: what the session starts with.
function firstTurnTokens(outFile) {
  for (const l of read(outFile).split('\n')) {
    if (!l.includes('"type":"assistant"')) continue;
    try {
      const u = JSON.parse(l).message?.usage;
      if (u) return (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    } catch { /* partial line */ }
  }
  return null;
}

// Tool calls that reach outside the run folder (harness, other runs, the operator's home).
const HOME_RE = homedir().split(/[\\/]+/).slice(1).map((p) => p.replace(/[.*+?^${}()|[\]]/g, '\\$&')).join('[\\\\/]+');
export function outsideAccess(session, id) {
  const re = new RegExp(`engineering-memory-bench|drei-arm[\\\\/]|oracle-child|wt-drei-arm|${HOME_RE}|drei-arm-laeufe[\\\\/]+(?!${id.replace(/-/g, '\\-')})[\\w-]+`, 'i');
  return (session?.toolUses || []).map((t) => JSON.stringify(t.input ?? '')).filter((s) => re.test(s)).map((s) => s.slice(0, 200));
}

async function runOne(run) {
  const task = taskById(run.task);
  const dir = join(RUNS, run.id);
  removeDir(dir);
  const home = join(dir, 'home');
  const work = join(dir, 'work');
  const mem = join(dir, 'mem');
  const out = join(dir, 'out');
  for (const d of [work, mem, out]) mkdirSync(d, { recursive: true });
  prepareHome(home);
  const withClaudeMemory = run.arm === 'A' || run.arm === 'B';
  const withCachly = run.arm === 'B' || run.arm === 'C';
  const isD = run.arm === 'D';
  writeFileSync(join(mem, 'MEMORY.md'), withClaudeMemory ? memoryMd() : '# Memory Index\n');
  const settingsFile = join(dir, 'settings.json');
  writeFileSync(settingsFile, JSON.stringify({ autoMemoryEnabled: withClaudeMemory, autoMemoryDirectory: mem.replace(/\\/g, '/') }));
  let env = cleanEnv(home, { CLAUDE_CODE_DISABLE_AUTO_MEMORY: withClaudeMemory ? '0' : '1', ENABLE_CLAUDEAI_MCP_SERVERS: 'false', MCP_TIMEOUT: '120000', CACHLY_NO_TELEMETRY: '1' });
  const started = new Date().toISOString();
  console.log(`> ${run.id}`);
  let session;
  let initOut = null;
  let workDir = work;
  try {
    let cwd = work;
    let dInfo = null;
    if (isD) {
      const { prepareD, dEnv } = await import('./arm-d.mjs');
      const vault = join(dir, 'vault');
      dInfo = prepareD({ home, env, vault });
      env = { ...env, ...dEnv(vault) };
      cwd = vault; // the tool is meant to be started inside the vault (its `osb` launcher does this)
      writeFileSync(join(out, 'arm-d-install.txt'), `${JSON.stringify({ sha: dInfo.sha, version: dInfo.version, notes: dInfo.notes })}
${dInfo.log}`);
    } else spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: work, env, stdio: 'ignore' });
    workDir = cwd;
    let mcpConfig;
    if (withCachly) {
      const st = loadState();
      if (!st) throw new StopRunner('no test Brain: run `node run.mjs seed` first');
      const { initProject } = await import('./lib.mjs');
      initOut = initProject({ repo: work, env, instanceId: st.instanceId, key: st.runKey });
      writeFileSync(join(out, 'cachly-init.txt'), initOut);
      mcpConfig = join(work, '.mcp.json');
    }
    const login = await waitForLogin(home);
    session = await runClaude({ cwd: workDir, env, strictMcp: !isD, prompt: task.prompt, persist: false, mcpConfig, settings: settingsFile, maxTurns: MAX_TURNS, killOnResult: true, outFile: join(out, 'session.jsonl'), errFile: join(out, 'session.stderr.txt') });
    session.loginRefreshed = claudeLoginChanged(home, login.hash);
  } finally {
    rmSync(join(home, '.claude', '.credentials.json'), { force: true });
    rmSync(join(home, '.cachly'), { recursive: true, force: true });
    for (const f of ['.mcp.json']) rmSync(join(work, f), { force: true });
  }
  if (session.limitHit) throw new StopRunner(`usage limit in ${run.id}: ${session.finalText.slice(0, 200)}`);
  if (session.loginProblem) throw new StopRunner(`login problem in ${run.id}: ${session.finalText.slice(0, 200)}`);
  if (session.numTurns === null && !session.timedOut) throw new StopRunner(`no result in ${run.id} (exit ${session.exit})`);
  const s = score(task, { finalText: session.finalText, workDir });
  const u = session.usage || {};
  const mcpCalls = (session.toolUses || []).filter((t) => t.name.startsWith('mcp__')).map((t) => t.name);
  const result = {
    id: run.id, task: task.id, kind: task.kind, arm: run.arm, rep: run.rep,
    outcome: s.outcome, answer: s.answer, reason: s.reason, detail: s.detail ?? null,
    costUsd: session.costUsd, durationMs: session.durationMs ?? session.wallMs, numTurns: session.numTurns,
    toolCalls: (session.toolUses || []).length, mcpCalls,
    firstTurnTokens: firstTurnTokens(join(out, 'session.jsonl')),
    inputTokens: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    outputTokens: u.output_tokens ?? null,
    model: session.model, claudeCode: session.version, mcpServers: session.mcpServers, timedOut: session.timedOut, isError: session.isError,
    outsideAccess: outsideAccess(session, run.id),
    memVisible: BIG ? visibility(task.id) : null,
    finalText: session.finalText.slice(0, 600),
    started, finished: new Date().toISOString(),
  };
  removeDir(home);
  writeFileSync(join(dir, 'result.json'), JSON.stringify(result, null, 2));
  appendFileSync(join(RUNS, 'results.jsonl'), JSON.stringify(result) + '\n');
  console.log(`< ${run.id}: ${result.outcome} (${result.reason}) $${(result.costUsd ?? 0).toFixed(3)} ${Math.round(result.durationMs / 1000)}s turns=${result.numTurns} mcp=${mcpCalls.length}`);
  return result;
}

export function loadResults() {
  const file = join(RUNS, 'results.jsonl');
  if (!existsSync(file)) return [];
  const byId = new Map();
  for (const l of read(file).split('\n').filter(Boolean)) {
    const r = JSON.parse(l);
    byId.set(r.id, r);
  }
  return [...byId.values()];
}

// ── Seed ──────────────────────────────────────────────────────────────────────
async function seed() {
  const lib = await import('./lib.mjs');
  if (loadState()) throw new Error('a test Brain already exists (brain.json); run teardown first');
  const instanceId = await lib.createTestBrain(`drei-arm-${new Date().toISOString().slice(0, 10)}`);
  const state = { instanceId, createdAt: new Date().toISOString(), mcpVersion: lib.MCP_VERSION };
  writeFileSync(stateFile(), JSON.stringify(state));
  const rw = await lib.createBoundKey(instanceId, 'drei-arm-seed', 'read_write');
  if (!rw.ok) throw new Error(`bound key failed: ${rw.status} ${rw.text}`);
  state.seedKeyId = rw.id;
  writeFileSync(stateFile(), JSON.stringify(state)); // teardown finds the key even if the next step throws
  const ro = await lib.createBoundKey(instanceId, 'drei-arm-runs', 'read_only');
  state.runKeyScope = ro.ok ? 'read_only' : 'read_write';
  const run = ro.ok ? ro : await lib.createBoundKey(instanceId, 'drei-arm-runs', 'read_write');
  if (!run.ok) throw new Error(`run key failed: ${run.status} ${run.text}`);
  state.runKeyId = run.id;
  state.runKey = run.key;
  writeFileSync(stateFile(), JSON.stringify(state));
  const home = join(RUNS, 'seed-home');
  mkdirSync(home, { recursive: true });
  const lessons = brainLessons();
  const calls = lessons.map((args) => ({ name: 'learn_from_attempts', args }));
  const chunks = [[], [], [], []];
  const baseOf = (t) => t.replace(/-vd+$/, '');
  const hash = (t) => [...baseOf(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  for (const c of calls) chunks[hash(c.args.topic) % 4].push(c);
  const res = (await Promise.all(chunks.map((cs) => lib.mcpCalls({ instanceId, key: rw.key, calls: cs, home })))).flat();
  const failed = res.filter((r) => r.isError);
  writeFileSync(join(RUNS, 'seed-log.json'), JSON.stringify({ lessons: lessons.length, failed: failed.length, results: res.map((r) => ({ ok: !r.isError, text: r.text.slice(0, 200) })) }, null, 1));
  console.log(`seeded ${lessons.length} lessons, ${failed.length} failed, run key scope: ${state.runKeyScope}`);
  const check = await lib.mcpCalls({ instanceId, key: rw.key, home, calls: [
    { name: 'smart_recall', args: { query: 'Was kostet ein Platz in der Team-Stufe im Monat?' } },
    { name: 'recall_best_solution', args: { topic: 'preise:team-je-platz' } },
  ] });
  writeFileSync(join(RUNS, 'seed-check.txt'), check.map((c) => `## ${c.name}\n${c.text}`).join('\n\n'));
  await lib.deleteKey(rw.id);
  delete state.seedKeyId;
  writeFileSync(stateFile(), JSON.stringify(state));
  rmSync(home, { recursive: true, force: true });
}

// Replace the run key by a read-only key (so a run cannot change what the next
// run reads) and prove that recall still works with it.
async function runKey() {
  const lib = await import('./lib.mjs');
  const st = loadState();
  const ro = await lib.createBoundKey(st.instanceId, 'drei-arm-runs-ro', 'read_only');
  if (!ro.ok) throw new Error(`read_only key failed: ${ro.status} ${ro.text}`);
  const home = join(RUNS, 'seed-home');
  mkdirSync(home, { recursive: true });
  let r;
  try {
    r = await lib.mcpCalls({ instanceId: st.instanceId, key: ro.key, home, calls: [{ name: 'smart_recall', args: { query: 'Team-Stufe Preis je Platz' } }] });
  } catch (e) {
    await lib.deleteKey(ro.id); // the new key is not in brain.json yet, so teardown would miss it
    throw e;
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
  console.log('recall with read_only key:', r[0].isError ? 'ERROR' : 'ok', r[0].text.slice(0, 300));
  if (r[0].isError) { await lib.deleteKey(ro.id); throw new Error('recall failed with read_only key'); }
  if (st.runKeyId) await lib.deleteKey(st.runKeyId);
  Object.assign(st, { runKey: ro.key, runKeyId: ro.id, runKeyScope: 'read_only' });
  writeFileSync(stateFile(), JSON.stringify(st));
}

async function teardown() {
  const lib = await import('./lib.mjs');
  const st = loadState();
  if (!st) return console.log('nothing to delete');
  const exp = await lib.exportBrain(st.instanceId).catch((e) => ({ error: e.message }));
  writeFileSync(join(RUNS, 'brain-export.json'), JSON.stringify(exp, null, 1));
  for (const id of [st.seedKeyId, st.runKeyId].filter(Boolean)) console.log('key', await lib.deleteKey(id));
  console.log('brain', await lib.deleteBrain(st.instanceId));
  rmSync(stateFile(), { force: true });
}

// ── CLI ───────────────────────────────────────────────────────────────────────
async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { values } = parseArgs({ args: rest, allowPositionals: true, options: { pilot: { type: 'boolean' }, control: { type: 'boolean' }, d: { type: 'boolean' }, parallel: { type: 'string' }, ids: { type: 'string' }, max: { type: 'string' } } });
  mkdirSync(RUNS, { recursive: true });
  const plan = values.d ? D_PLAN : BIG ? (values.control ? BIG_CONTROL_PLAN : BIG_PLAN) : values.pilot ? PILOT_PLAN : values.control ? CONTROL_PLAN : buildPlan();
  if (cmd === 'plan') {
    for (const r of plan) console.log(`${r.id.padEnd(10)} ${r.task} ${r.arm} #${r.rep}`);
    return console.log(`${plan.length} runs, model ${MODEL}, max-turns ${MAX_TURNS}`);
  }
  if (cmd === 'seed') return seed();
  if (cmd === 'teardown') return teardown();
  if (cmd === 'runkey') return runKey();
  if (cmd === 'report') return console.log(summarize(loadResults(), { cap: COST_CAP_USD }));
  if (cmd === 'run') {
    let todo = plan.filter((r) => !existsSync(join(RUNS, r.id, 'result.json')));
    if (values.ids) todo = todo.filter((r) => values.ids.split(',').includes(r.id));
    if (values.max) todo = todo.slice(0, Number(values.max));
    const parallel = Math.max(1, Number(values.parallel || 1));
    console.log(`${todo.length} runs to do, ${parallel} at a time, spent so far $${ledgerTotal().toFixed(3)} of cap $${COST_CAP_USD}`);
    let stop = null;
    const queue = [...todo];
    const worker = async () => {
      while (queue.length && !stop) {
        if (ledgerTotal() >= COST_CAP_USD) { stop = `cost cap $${COST_CAP_USD} reached`; break; }
        const run = queue.shift();
        try {
          await runOne(run);
        } catch (e) {
          if (e instanceof StopRunner) stop = e.message;
          else {
            console.log(`! ${run.id}: ${e.message}`);
            appendFileSync(join(RUNS, 'incidents.jsonl'), JSON.stringify({ ts: new Date().toISOString(), id: run.id, error: String(e.message).slice(0, 600) }) + '\n');
          }
        }
      }
    };
    await Promise.all(Array.from({ length: parallel }, worker));
    if (stop) { appendFileSync(join(RUNS, 'incidents.jsonl'), JSON.stringify({ ts: new Date().toISOString(), stop }) + '\n'); console.log(`STOPPED: ${stop}`); process.exitCode = 75; }
    return console.log(`spent $${ledgerTotal().toFixed(3)}`);
  }
  console.error('usage: node run.mjs <plan|seed|run|report|teardown> [--pilot] [--control]');
  process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
