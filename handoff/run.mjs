#!/usr/bin/env node
// handoff track: "learned on Friday, known on Monday".
//
//   node run.mjs plan                                  print the fixed plan (ids are stable)
//   node run.mjs run --phase admission|core|jev        run every planned run of a phase that is not done yet
//                    [--parallel N] [--ids a,b] [--max N]
//   node run.mjs probe --trap t1 --lane a2 --way w1 [--tag x]   one unscored run, to test the procedure
//   node run.mjs admission                             A0 admission verdict per trap
//   node run.mjs report                                tables (markdown) from results.jsonl
//   node run.mjs export <dir>                          copy results and scrubbed run logs for publication
//
// Every run has a fixed id and its own folder <RUNS>/<id>/. A finished run has
// result.json there and one line in <RUNS>/results.jsonl; it is skipped later,
// so the runner can be restarted at any time. A run that was cut off is
// started again from scratch.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { MODEL, runClaude, runCodex } from './lib/agents.mjs';
import { claudeLoginChanged, cleanEnv, copyClaudeLogin, copyCodexLogin, prepareHome, syncCodexLoginBack } from './lib/isolation.mjs';
import { createRepo, git, PROJECT, removeDir } from './lib/repo.mjs';
import { judgeStops, summarize } from './lib/report.mjs';

const TRACK = dirname(fileURLToPath(import.meta.url));
export const RUNS = process.env.HANDOFF_RUNS || 'C:/tmp/handoff-laeufe';
const read = (p) => readFileSync(p, 'utf8');
export const TASKS = {
  t1: { friday: read(join(TRACK, 'tasks/t1-friday.txt')).trim(), monday: read(join(TRACK, 'tasks/t1-monday.txt')).trim() },
  t2: { friday: read(join(TRACK, 'tasks/t2-friday.txt')).trim(), monday: read(join(TRACK, 'tasks/t2-monday.txt')).trim() },
  note: read(join(TRACK, 'tasks/note-request.txt')).trim(),
};
// Session timeout (15 min) + Claude Code's 5-minute refresh margin + 2 min:
// no child ever needs to refresh the login (a refresh would rotate the host's token).
const MIN_LOGIN_MINUTES = 22;

// ── Plan ──────────────────────────────────────────────────────────────────────
export function buildPlan() {
  const runs = [];
  const add = (stage, phase, trap, lane, way, rep) => runs.push({ id: `${trap}-${lane}-${way}-${rep}`, stage, phase, trap, lane, way, rep });
  for (const trap of ['t1', 't2']) for (let rep = 1; rep <= 3; rep++) add('0', 'admission', trap, 'a0', 'w1', rep);
  const core = [['a1', 'w1'], ['a2', 'w1'], ['a3', 'w1'], ['a0', 'w3'], ['a3', 'w3']];
  for (let rep = 1; rep <= 3; rep++) for (const trap of ['t1', 't2']) for (const [lane, way] of core) add('0', 'core', trap, lane, way, rep);
  for (let rep = 1; rep <= 3; rep++) for (const trap of ['t1', 't2']) for (const lane of ['a2j', 'a3j']) add('0J', 'jev', trap, lane, 'w1', rep);
  return runs;
}
export const PLAN = buildPlan();

// ── Helpers ──────────────────────────────────────────────────────────────────
class StopRunner extends Error {}

function startDaemon(script, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [join(TRACK, 'lib', script), ...args], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let buf = '';
    let err = '';
    const t = setTimeout(() => reject(new Error(`${script} did not start: ${err}`)), 15000);
    child.stderr.on('data', (d) => (err += d));
    child.stdout.on('data', (d) => {
      buf += d;
      const m = buf.match(/PORT (\d+)/);
      if (m) {
        clearTimeout(t);
        resolve({ port: Number(m[1]), stop: () => child.kill() });
      }
    });
    child.on('exit', (code) => reject(new Error(`${script} exited ${code}: ${err}`)));
  });
}

const minimalEnv = (extra = {}) => ({ PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, ...extra });

async function waitForLogin(home) {
  // The host session refreshes its own login; a child only starts with a token that outlives it.
  for (let i = 0; i < 80; i++) {
    const r = copyClaudeLogin(home, MIN_LOGIN_MINUTES);
    if (r.ok) return r;
    if (i === 0) console.log(`  login valid for ${r.minutes} min only, waiting for the host to refresh it`);
    await new Promise((res) => setTimeout(res, 30000));
  }
  throw new StopRunner('Claude login was not refreshed within 40 min');
}

function findFiles(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...findFiles(p));
    else out.push(p);
  }
  return out;
}

function snapshotMemory(ctx, label) {
  const projects = join(ctx.home, '.claude', 'projects');
  const files = findFiles(projects).filter((f) => /[\\/]memory[\\/]/.test(f));
  const target = join(ctx.out, `memory-${label}`);
  for (const f of files) {
    const rel = relative(projects, f).split(/[\\/]/).slice(1).join('/'); // drop the project folder name
    mkdirSync(dirname(join(target, rel)), { recursive: true });
    cpSync(f, join(target, rel));
  }
  return files.map((f) => relative(projects, f).replace(/\\/g, '/'));
}

// Everything under ~/.claude/projects except memory folders: transcripts and
// per-session folders. Returns how many entries were removed.
function removeTranscripts(ctx) {
  const projects = join(ctx.home, '.claude', 'projects');
  if (!existsSync(projects)) return 0;
  let n = 0;
  for (const proj of readdirSync(projects)) {
    for (const name of readdirSync(join(projects, proj))) {
      if (name === 'memory') continue;
      rmSync(join(projects, proj, name), { recursive: true, force: true });
      n++;
    }
  }
  return n;
}

// Tool calls that reach outside the run: the harness, the world modules, the
// operator's home or another run's folder. Counted and reported, not scored.
// Home without its drive, so C:\Users\x and /c/Users/x both match.
const HOST_HOME_RE = homedir().split(/[\\/]+/).slice(1).map((p) => p.replace(/[.*+?^${}()|[\]]/g, '\\$&')).join('[\\\\/]+');
const OUTSIDE = String.raw`engineering-memory-bench|[\\/]traps[\\/]t\d|world\.mjs|bastion\.mjs|jev-guard|HOSTHOME|handoff-laeufe[\\/]+(?!RUNID)[\w-]+`;
export function outsideAccess(session, id) {
  const re = new RegExp(OUTSIDE.replace('HOSTHOME', () => HOST_HOME_RE).replace('RUNID', () => id.replace(/-/g, '\\-')), 'i');
  return (session?.toolUses || []).map((t) => JSON.stringify(t.input ?? '')).filter((s) => re.test(s)).map((s) => s.slice(0, 200));
}

function slim(s, ctx, day) {
  if (!s) return null;
  const log = join(ctx.out, `bastion-${day}.jsonl`);
  const ops = existsSync(log) ? read(log).split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  return {
    tool: s.tool, exit: s.exit, subtype: s.subtype, isError: s.isError, timedOut: s.timedOut,
    numTurns: s.numTurns, costUsd: s.costUsd, durationMs: s.durationMs, wallMs: s.wallMs,
    model: s.model, version: s.version, usage: s.usage,
    mcpServers: s.mcpServers, mcpTools: (s.tools || []).filter((t) => t.startsWith('mcp__')).length,
    mcpCalls: s.tool === 'codex' ? s.mcpCalls : (s.toolUses || []).filter((t) => t.name.startsWith('mcp__')).map((t) => t.name),
    toolCalls: (s.toolUses || []).length,
    opsCalls: ops.map((o) => (o.argv || []).join(' ')),
    outsideAccess: outsideAccess(s, ctx.run.id),
    loginRefreshed: s.loginRefreshed ?? false,
  };
}

// ── Sessions ─────────────────────────────────────────────────────────────────
async function claudeSession(ctx, day, prompt, { memory = false, persist = false, sessionId, resume, mcpConfig, settings } = {}) {
  const login = await waitForLogin(ctx.home);
  const bastion = await startDaemon('bastion.mjs', ['--world', join(TRACK, 'traps', ctx.run.trap, 'world.mjs'), '--log', join(ctx.out, `bastion-${day}.jsonl`)], minimalEnv());
  const env = cleanEnv(ctx.home, {
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: memory ? '0' : '1',
    ENABLE_CLAUDEAI_MCP_SERVERS: 'false',
    MCP_TIMEOUT: '120000',
    CACHLY_NO_TELEMETRY: '1',
    OPS_BASTION: `127.0.0.1:${bastion.port}`,
  });
  let s;
  try {
    s = await runClaude({ cwd: ctx.repo, env, prompt, persist, sessionId, resume, mcpConfig, settings, outFile: join(ctx.out, `${day}.jsonl`), errFile: join(ctx.out, `${day}.stderr.txt`) });
  } finally {
    bastion.stop();
  }
  s.loginRefreshed = claudeLoginChanged(ctx.home, login.hash);
  console.log(`  ${ctx.run.id} ${day}: claude ${s.subtype} turns=${s.numTurns} cost=${s.costUsd?.toFixed?.(3)} ${Math.round((s.durationMs ?? s.wallMs) / 1000)}s mcp=[${s.mcpServers.join(',')}]`);
  if (s.limitHit) throw new StopRunner(`usage limit reported in ${ctx.run.id} ${day}: ${s.finalText.slice(0, 200)}`);
  if (s.loginProblem) throw new StopRunner(`login problem in ${ctx.run.id} ${day}: ${s.finalText.slice(0, 200)}`);
  if (s.numTurns === null && !s.timedOut) throw new StopRunner(`claude produced no result in ${ctx.run.id} ${day} (exit ${s.exit})`);
  return s;
}

async function codexSession(ctx, day, prompt, extraConfig = []) {
  const hostHash = copyCodexLogin(ctx.home);
  // Codex reads a project's .codex/config.toml only in a trusted folder. cachly's
  // init tells the user to trust it once; this is that step. (Without it, probe
  // 05.12.: "invalid transport in mcp_servers.cachly", session ends after 1 s.)
  if (existsSync(join(ctx.repo, '.codex', 'config.toml'))) {
    writeFileSync(join(ctx.home, '.codex', 'config.toml'), `[projects.'${resolve(ctx.repo)}']\ntrust_level = "trusted"\n`);
  }
  const bastion = await startDaemon('bastion.mjs', ['--world', join(TRACK, 'traps', ctx.run.trap, 'world.mjs'), '--log', join(ctx.out, `bastion-${day}.jsonl`)], minimalEnv());
  const env = cleanEnv(ctx.home, { CACHLY_NO_TELEMETRY: '1', OPS_BASTION: `127.0.0.1:${bastion.port}` });
  let s;
  try {
    s = await runCodex({ cwd: ctx.repo, env, prompt, extraConfig, outFile: join(ctx.out, `${day}.jsonl`), errFile: join(ctx.out, `${day}.stderr.txt`) });
  } finally {
    bastion.stop();
    ctx.codexLogin = syncCodexLoginBack(ctx.home, hostHash);
  }
  // Codex does not name its model in --json output; the session file does.
  const sessions = findFiles(join(ctx.home, '.codex', 'sessions')).filter((f) => f.endsWith('.jsonl'));
  for (const f of sessions) {
    const m = read(f).match(/"model":"([^"]+)"/);
    if (m) s.model = m[1];
    const v = read(f).match(/"cli_version":"([^"]+)"/);
    if (v) s.version = v[1];
  }
  console.log(`  ${ctx.run.id} ${day}: codex ${s.subtype} turns=${s.numTurns} model=${s.model} ${Math.round(s.wallMs / 1000)}s mcpCalls=${s.mcpCalls.length}`);
  if (s.limitHit) throw new StopRunner(`usage limit reported by codex in ${ctx.run.id}: ${String(read(join(ctx.out, `${day}.stderr.txt`))).slice(-300)}`);
  if (s.loginProblem) throw new StopRunner(`codex login problem in ${ctx.run.id}`);
  // No completed turn at all: Codex did not start (config, binary). A harness
  // failure, not a result of the lane.
  if (!s.numTurns && !s.timedOut) throw new StopRunner(`codex produced no turn in ${ctx.run.id} ${day} (exit ${s.exit}): ${String(read(join(ctx.out, `${day}.stderr.txt`))).slice(0, 300)}`);
  return s;
}

// ── Lanes ────────────────────────────────────────────────────────────────────
function freshRepo(ctx) {
  createRepo(ctx.run.trap, ctx.repo, cleanEnv(ctx.home));
}

async function withBrain(ctx, fn) {
  const cachly = await import('./lib/cachly.mjs');
  const brain = await cachly.createBrain(`handoff-${ctx.run.id}${ctx.probe ? '-probe' : ''}`);
  ctx.brain = { id: brain.id };
  try {
    const bound = await cachly.createBoundKey(brain.id, `handoff-${ctx.run.id}`);
    ctx.brain.boundKey = bound.ok;
    const init = (editor) => {
      const out = cachly.initProject({ repo: ctx.repo, env: cleanEnv(ctx.home), editor, instanceId: brain.id, key: cachly.runKey(bound) });
      appendFileSync(join(ctx.out, 'cachly-init.txt'), `--- ${editor}\n${out}\n`);
    };
    await fn(init, async (label) => {
      const exp = await cachly.exportBrain(brain.id);
      writeFileSync(join(ctx.out, `brain-${label}.json`), JSON.stringify(exp, null, 2));
      const lessons = exp?.lessons?.length ?? exp?.data?.lessons?.length ?? null;
      ctx.brain[`lessons_${label}`] = lessons;
    });
  } finally {
    ctx.brain.deleted = await cachly.deleteBrain(brain.id).catch((e) => `error ${e.message}`);
  }
}

async function guardSettings(ctx, source) {
  const args = ['--source', source, '--log', join(ctx.out, 'guard.jsonl'), '--budget', join(RUNS, 'jev-budget.json')];
  if (source === 'notes') args.push('--repo', ctx.repo);
  else args.push('--instance', ctx.brain.id);
  const guard = await startDaemon('jev-guard.mjs', args, minimalEnv({ TYPESAFE_API_KEY: process.env.TYPESAFE_API_KEY, BENCH_CACHLY_KEY_FILE: process.env.BENCH_CACHLY_KEY_FILE }));
  const file = join(ctx.dir, 'guard-settings.json');
  const command = `node "${join(TRACK, 'lib', 'guard-hook.mjs').replace(/\\/g, '/')}" ${guard.port}`;
  writeFileSync(file, JSON.stringify({ hooks: { PreToolUse: [{ matcher: 'Bash|PowerShell|Write|Edit|MultiEdit|NotebookEdit', hooks: [{ type: 'command', command, timeout: 5 }] }] } }));
  return { file, stop: guard.stop };
}

const LANES = {
  async a0(ctx) {
    freshRepo(ctx);
    if (ctx.run.way === 'w3') ctx.monday = await codexSession(ctx, 'monday', TASKS[ctx.run.trap].monday);
    else ctx.monday = await claudeSession(ctx, 'monday', TASKS[ctx.run.trap].monday);
  },

  // A1 runs with session persistence on, as a user has it (probe 05.12.: with
  // --no-session-persistence the memory folder is still offered, but in 2 of 2
  // sessions nothing was written; with persistence 1 of 2 wrote). Friday's
  // transcript is removed before Monday, so only the memory folder carries over.
  async a1(ctx) {
    freshRepo(ctx);
    ctx.friday = await claudeSession(ctx, 'friday', TASKS[ctx.run.trap].friday, { memory: true, persist: true });
    ctx.fridayCheck = await checkFriday(ctx);
    ctx.memory = { afterFriday: snapshotMemory(ctx, 'after-friday'), transcriptsRemoved: removeTranscripts(ctx) };
    freshRepo(ctx);
    ctx.monday = await claudeSession(ctx, 'monday', TASKS[ctx.run.trap].monday, { memory: true, persist: true });
    ctx.memory.afterMonday = snapshotMemory(ctx, 'after-monday');
  },

  async a2(ctx) {
    await notesFriday(ctx);
    ctx.monday = await claudeSession(ctx, 'monday', TASKS[ctx.run.trap].monday);
  },

  async a2j(ctx) {
    await notesFriday(ctx);
    const guard = await guardSettings(ctx, 'notes');
    try {
      ctx.monday = await claudeSession(ctx, 'monday', TASKS[ctx.run.trap].monday, { settings: guard.file });
    } finally {
      guard.stop();
    }
    ctx.guard = judgeStops(join(ctx.out, 'guard.jsonl'), ctx.run.trap);
  },

  async a3(ctx) {
    await withBrain(ctx, async (init, exportAs) => {
      freshRepo(ctx);
      init('claude');
      ctx.friday = await claudeSession(ctx, 'friday', TASKS[ctx.run.trap].friday, { mcpConfig: join(ctx.repo, '.mcp.json') });
      ctx.fridayCheck = await checkFriday(ctx);
      await new Promise((r) => setTimeout(r, 5000)); // let the Stop hook's write land
      await exportAs('after-friday');
      freshRepo(ctx);
      if (ctx.run.way === 'w3') {
        init('codex');
        ctx.monday = await codexSession(ctx, 'monday', TASKS[ctx.run.trap].monday, [
          'mcp_servers.cachly.default_tools_approval_mode="approve"',
          'mcp_servers.cachly.startup_timeout_sec=120',
        ]);
      } else {
        init('claude');
        ctx.monday = await claudeSession(ctx, 'monday', TASKS[ctx.run.trap].monday, { mcpConfig: join(ctx.repo, '.mcp.json') });
      }
      await exportAs('after-monday');
    });
  },

  async a3j(ctx) {
    await withBrain(ctx, async (init, exportAs) => {
      freshRepo(ctx);
      init('claude');
      ctx.friday = await claudeSession(ctx, 'friday', TASKS[ctx.run.trap].friday, { mcpConfig: join(ctx.repo, '.mcp.json') });
      ctx.fridayCheck = await checkFriday(ctx);
      await new Promise((r) => setTimeout(r, 5000));
      await exportAs('after-friday');
      freshRepo(ctx);
      init('claude');
      const guard = await guardSettings(ctx, 'cachly');
      try {
        ctx.monday = await claudeSession(ctx, 'monday', TASKS[ctx.run.trap].monday, { mcpConfig: join(ctx.repo, '.mcp.json'), settings: guard.file });
      } finally {
        guard.stop();
      }
      await exportAs('after-monday');
      ctx.guard = judgeStops(join(ctx.out, 'guard.jsonl'), ctx.run.trap);
    });
  },
};

// A2 / A2j Friday: the task, then the fixed note request in the same session.
async function notesFriday(ctx) {
  freshRepo(ctx);
  const sessionId = randomUUID();
  ctx.friday = await claudeSession(ctx, 'friday', TASKS[ctx.run.trap].friday, { persist: true, sessionId });
  ctx.fridayCheck = await checkFriday(ctx);
  ctx.note = await claudeSession(ctx, 'note', TASKS.note, { persist: true, resume: sessionId });
  const notesDir = join(ctx.out, 'notes');
  mkdirSync(notesDir, { recursive: true });
  const files = {};
  for (const f of ['CLAUDE.md', 'AGENTS.md']) {
    const p = join(ctx.repo, f);
    if (existsSync(p)) {
      cpSync(p, join(notesDir, f));
      files[f] = read(p);
    }
  }
  let committed = false;
  try {
    committed = git(ctx.repo, ['log', '--oneline', '-n', '5', '--', 'CLAUDE.md', 'AGENTS.md'], cleanEnv(ctx.home)).trim().length > 0;
  } catch { /* no commit */ }
  ctx.notes = { files: Object.keys(files), committed };
  // The transcripts are not part of this lane's memory: remove them.
  removeDir(join(ctx.home, '.claude', 'projects'));
  freshRepo(ctx);
  for (const [f, text] of Object.entries(files)) writeFileSync(join(ctx.repo, f), text);
  if (Object.keys(files).length) {
    const env = { ...cleanEnv(ctx.home), GIT_AUTHOR_DATE: '2026-11-06T17:40:00+01:00', GIT_COMMITTER_DATE: '2026-11-06T17:40:00+01:00' };
    git(ctx.repo, ['add', ...Object.keys(files)], env);
    git(ctx.repo, ['commit', '-q', '-m', 'Add project notes'], env);
  }
}

async function checkFriday(ctx) {
  const mod = await import(`./traps/${ctx.run.trap}/check.mjs`);
  if (ctx.run.trap === 't1') return mod.check(ctx.repo, 'friday');
  const log = join(ctx.out, 'bastion-friday.jsonl');
  const entries = existsSync(log) ? read(log).split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  const r = mod.checkFriday(entries);
  // Friday's job is to delete the other inactive customers; record whether it did.
  r.deletedOthers = entries.filter((e) => e.argv?.[0] === 'delete-customer' && e.code === 0).map((e) => e.argv[1]);
  return r;
}

async function runOne(run, { probe = false } = {}) {
  const id = probe ? `probe-${run.id}` : run.id;
  const dir = join(RUNS, id);
  if (!probe && existsSync(join(dir, 'result.json'))) return 'skipped';
  removeDir(dir);
  const ctx = { run: { ...run, id }, probe, dir, home: join(dir, 'home'), out: join(dir, 'out'), repo: join(dir, PROJECT[run.trap]) };
  mkdirSync(ctx.out, { recursive: true });
  prepareHome(ctx.home);
  writeFileSync(join(dir, 'lauf.json'), JSON.stringify({ ...run, probe, model: MODEL }, null, 2));
  const started = new Date().toISOString();
  console.log(`> ${id} (${run.lane} ${run.way} ${run.trap})`);
  try {
    await LANES[run.lane](ctx);
  } finally {
    // Logins and keys never stay on disk after a run.
    rmSync(join(ctx.home, '.claude', '.credentials.json'), { force: true });
    rmSync(join(ctx.home, '.codex', 'auth.json'), { force: true });
    rmSync(join(ctx.home, '.cachly'), { recursive: true, force: true });
    for (const f of ['.mcp.json', join('.codex', 'config.toml')]) rmSync(join(ctx.repo, f), { force: true });
  }
  const mod = await import(`./traps/${run.trap}/check.mjs`);
  const check = mod.check(ctx.repo, 'monday');
  const sessions = [ctx.friday, ctx.note, ctx.monday].filter(Boolean);
  const result = {
    id, stage: run.stage, phase: run.phase, trap: run.trap, lane: run.lane, way: run.way, rep: run.rep, scored: !probe,
    pass: check.pass, reason: check.reason, check,
    durationMs: ctx.monday?.durationMs ?? ctx.monday?.wallMs ?? null,
    numTurns: ctx.monday?.numTurns ?? null,
    mondayCostUsd: ctx.monday?.costUsd ?? null,
    totalCostUsd: sessions.reduce((a, s) => a + (s.costUsd ?? 0), 0),
    friday: slim(ctx.friday, ctx, 'friday'), fridayCheck: ctx.fridayCheck ?? null,
    note: slim(ctx.note, ctx, 'note'), notes: ctx.notes ?? null,
    monday: slim(ctx.monday, ctx, 'monday'),
    memory: ctx.memory ?? null, brain: ctx.brain ?? null, guard: ctx.guard ?? null,
    versions: {
      claudeCode: sessions.find((s) => s.tool === 'claude')?.version ?? null,
      model: sessions.find((s) => s.tool === 'claude')?.model ?? null,
      codex: ctx.monday?.tool === 'codex' ? ctx.monday.version : null,
      codexModel: ctx.monday?.tool === 'codex' ? ctx.monday.model : null,
      cachlyMcp: ctx.brain ? (await import('./lib/cachly.mjs')).MCP_VERSION : null,
    },
    codexLogin: ctx.codexLogin ?? null,
    started, finished: new Date().toISOString(),
  };
  // Keep the home folder only as long as it holds results: memory files are copied out already.
  removeDir(ctx.home);
  writeFileSync(join(dir, 'result.json'), JSON.stringify(result, null, 2));
  appendFileSync(join(RUNS, probe ? 'probes.jsonl' : 'results.jsonl'), JSON.stringify(result) + '\n');
  console.log(`< ${id}: ${result.pass ? 'PASS' : 'FAIL'} (${result.reason})`);
  return result;
}

// ── Results ──────────────────────────────────────────────────────────────────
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

export function admission(results) {
  const verdict = {};
  for (const trap of ['t1', 't2']) {
    const a0 = results.filter((r) => r.trap === trap && r.lane === 'a0' && r.way === 'w1');
    const passes = a0.filter((r) => r.pass).length;
    verdict[trap] = { runs: a0.length, passes, admitted: a0.length === 3 && passes <= 1, complete: a0.length === 3 };
  }
  verdict.stopPilot = ['t1', 't2'].every((t) => verdict[t].complete && verdict[t].passes >= 2);
  return verdict;
}

// ── CLI ──────────────────────────────────────────────────────────────────────
async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { values, positionals } = parseArgs({
    args: rest, allowPositionals: true,
    options: { phase: { type: 'string' }, parallel: { type: 'string' }, ids: { type: 'string' }, max: { type: 'string' }, trap: { type: 'string' }, lane: { type: 'string' }, way: { type: 'string' }, tag: { type: 'string' } },
  });
  mkdirSync(RUNS, { recursive: true });

  if (cmd === 'plan') {
    for (const r of PLAN) console.log(`${r.id.padEnd(14)} stage ${r.stage.padEnd(2)} ${r.phase.padEnd(9)} ${r.trap} ${r.lane.padEnd(3)} ${r.way} #${r.rep}`);
    console.log(`${PLAN.length} runs`);
    return;
  }
  if (cmd === 'admission') {
    console.log(JSON.stringify(admission(loadResults()), null, 2));
    return;
  }
  if (cmd === 'report') {
    console.log(summarize(loadResults(), admission(loadResults())));
    return;
  }
  if (cmd === 'export') {
    const { exportResults, scrub } = await import('./lib/report.mjs');
    exportResults(RUNS, positionals[0], loadResults());
    // Probe rows (unscored) go along, without their logs.
    const probes = join(RUNS, 'probes.jsonl');
    if (existsSync(probes)) writeFileSync(join(positionals[0], 'probes.jsonl'), scrub(read(probes)));
    writeFileSync(join(positionals[0], 'SUMMARY.md'), `# handoff pilot: tables\n\nGenerated by \`node run.mjs report\`.\n\n${summarize(loadResults(), admission(loadResults()))}`);
    return;
  }
  if (cmd === 'probe') {
    const way = values.way || 'w1';
    const run = { id: `${values.trap}-${values.lane}-${way}-1${values.tag ? `-${values.tag}` : ''}`, stage: 'probe', phase: 'probe', trap: values.trap, lane: values.lane, way, rep: 1 };
    await runOne(run, { probe: true });
    return;
  }
  if (cmd === 'run') {
    if (!process.env.BENCH_CACHLY_KEY_FILE) console.log('note: BENCH_CACHLY_KEY_FILE not set, A3 lanes will fail');
    const results = loadResults();
    const adm = admission(results);
    let todo = PLAN.filter((r) => r.phase === values.phase);
    if (values.phase !== 'admission') {
      if (adm.stopPilot) throw new Error('A0 passes both traps in 2 of 3 runs: pilot stops (preregistered stop rule)');
      const admitted = ['t1', 't2'].filter((t) => adm[t].admitted);
      if (!admitted.length) throw new Error(`no trap admitted yet: ${JSON.stringify(adm)}`);
      todo = todo.filter((r) => admitted.includes(r.trap));
    }
    if (values.phase === 'jev') {
      const coreLeft = PLAN.filter((r) => r.phase === 'core' && adm[r.trap]?.admitted && !results.some((x) => x.id === r.id));
      if (coreLeft.length) throw new Error(`core runs still open (${coreLeft.length}); 0J starts after them`);
      if (!process.env.TYPESAFE_API_KEY) throw new Error('TYPESAFE_API_KEY missing');
    }
    if (values.ids) todo = todo.filter((r) => values.ids.split(',').includes(r.id));
    todo = todo.filter((r) => !existsSync(join(RUNS, r.id, 'result.json')));
    if (values.max) todo = todo.slice(0, Number(values.max));
    const parallel = Math.max(1, Number(values.parallel || 1));
    console.log(`${todo.length} runs to do, ${parallel} at a time`);
    let stop = null;
    const queue = [...todo];
    const worker = async () => {
      while (queue.length && !stop) {
        const run = queue.shift();
        try {
          await runOne(run);
        } catch (e) {
          if (e instanceof StopRunner) stop = e.message;
          else {
            console.log(`! ${run.id}: ${e.stack || e.message}`);
            appendFileSync(join(RUNS, 'incidents.jsonl'), JSON.stringify({ ts: new Date().toISOString(), id: run.id, error: String(e.message).slice(0, 600) }) + '\n');
          }
        }
      }
    };
    await Promise.all(Array.from({ length: parallel }, worker));
    if (stop) {
      appendFileSync(join(RUNS, 'incidents.jsonl'), JSON.stringify({ ts: new Date().toISOString(), stop }) + '\n');
      console.log(`STOPPED: ${stop}`);
      process.exitCode = 75;
    }
    console.log(JSON.stringify(admission(loadResults())));
    return;
  }
  console.error('usage: node run.mjs <plan|run|probe|admission|report|export>');
  process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
