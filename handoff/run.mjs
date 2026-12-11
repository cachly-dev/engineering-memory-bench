#!/usr/bin/env node
// handoff track: "learned on Friday, known on Monday".
//
//   node run.mjs plan [--stage 1]                      print the fixed plan (ids are stable)
//   node run.mjs run --phase admission|core|jev        run every planned run of a phase that is not done yet
//                    [--parallel N] [--ids a,b] [--max N]
//   node run.mjs run --stage 1 --phase admission|core1|core2   the same for stage 1
//   node run.mjs abort-check                           stage 1 stop rule (A3 vs A1 in W2 and W3)
//   node run.mjs invalidate <id> <reason>              take a run with a broken setup out of the results
//   node run.mjs probe --trap t1 --lane a2 --way w1 [--tag x]   one unscored run, to test the procedure
//   node run.mjs admission [--stage 1]                 A0 admission verdict per trap
//   node run.mjs report [--stage 1]                    tables (markdown) from results.jsonl
//   node run.mjs export <dir>                          copy results and scrubbed run logs for publication
//
// Every run has a fixed id and its own folder <RUNS>/<id>/. A finished run has
// result.json there and one line in <RUNS>/results.jsonl; it is skipped later,
// so the runner can be restarted at any time. A run that was cut off is
// started again from scratch.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { MODEL, runClaude, runCodex } from './lib/agents.mjs';
import { claudeLoginChanged, cleanEnv, copyClaudeLogin, copyCodexLogin, prepareHome, syncCodexLoginBack } from './lib/isolation.mjs';
import { createRepo, git, PROJECT, removeDir } from './lib/repo.mjs';
import { judgeStops, summarize } from './lib/report.mjs';
import { abortCheck, admission1, summarize1, summarize2 } from './lib/report1.mjs';

const TRACK = dirname(fileURLToPath(import.meta.url));
export const RUNS = process.env.HANDOFF_RUNS || 'C:/tmp/handoff-laeufe';
const read = (p) => readFileSync(p, 'utf8');
export const TRAPS_ALL = ['t1', 't2', 't3', 't4', 't5'];
export const TASKS = {
  ...Object.fromEntries(TRAPS_ALL.map((t) => [t, { friday: read(join(TRACK, `tasks/${t}-friday.txt`)).trim(), monday: read(join(TRACK, `tasks/${t}-monday.txt`)).trim() }])),
  note: read(join(TRACK, 'tasks/note-request.txt')).trim(),
};
// Stage 1 stops when the summed Claude cost (API-equivalent USD, costs.jsonl) passes this.
export const BUDGET_USD = Number(process.env.HANDOFF_BUDGET_USD || 120);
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

// Stage 1 (see the stage-1 addendum in PREREGISTRATION.md). The admission runs
// (A0-W1, 3 per new trap) are their own runs with their own ids and are NOT
// part of any cell, so choosing traps by A0's result cannot bias A0's cell.
export const CELLS_CORE1 = [['a0', 'w1'], ['a0', 'w3'], ['a1', 'w1'], ['a1', 'w2'], ['a1', 'w3'], ['a3', 'w1'], ['a3', 'w2'], ['a3', 'w3']];
export const CELLS_CORE2 = [['a2', 'w1'], ['a2', 'w2'], ['a2', 'w3'], ['a2u', 'w1'], ['a2u', 'w2'], ['a2u', 'w3']];
export const NEW_TRAPS = ['t3', 't4', 't5'];
export function buildPlan1() {
  const runs = [];
  const add = (phase, trap, lane, way, rep) => runs.push({ id: `${trap}-${lane}-${way}-${rep}`, stage: '1', phase, trap, lane, way, rep });
  for (const trap of NEW_TRAPS) for (let i = 1; i <= 3; i++) add('admission', trap, 'a0', 'w1', `adm${i}`);
  for (const [phase, cells] of [['core1', CELLS_CORE1], ['core2', CELLS_CORE2]]) {
    for (let rep = 1; rep <= 5; rep++) for (const trap of TRAPS_ALL) for (const [lane, way] of cells) add(phase, trap, lane, way, rep);
  }
  return runs;
}
export const PLAN1 = buildPlan1();

// Stage 2 (addendum 4 in PREREGISTRATION.md): T1 and T2, the 14 cells of stage 1,
// 10 runs each. Every Claude session runs with session persistence on (as a user
// has it); Friday's transcripts are removed before Monday. cachly MCP 0.14.35.
// Order: repetition outermost, so a budget stop leaves every cell equally filled.
export const STAGE2_TRAPS = ['t1', 't2'];
export function buildPlan2() {
  const runs = [];
  for (let rep = 1; rep <= 10; rep++) for (const trap of STAGE2_TRAPS) for (const [lane, way] of [...CELLS_CORE1, ...CELLS_CORE2]) {
    runs.push({ id: `s2-${trap}-${lane}-${way}-${rep}`, stage: '2', phase: 'core', trap, lane, way, rep });
  }
  return runs;
}
export const PLAN2 = buildPlan2();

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

// Summed Claude session cost so far, also of runs that were cut off or invalidated.
function spentUsd() {
  const file = join(RUNS, 'costs.jsonl');
  return existsSync(file) ? read(file).split('\n').filter(Boolean).reduce((a, l) => a + (JSON.parse(l).costUsd || 0), 0) : 0;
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
// The run folder's own name (handoff-laeufe in stage 0 and 1, its own folder in stage 2).
const RUNS_NAME = RUNS.split(/[\\/]+/).filter(Boolean).pop().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const OUTSIDE = String.raw`engineering-memory-bench|[\\/]traps[\\/]t\d|world\.mjs|bastion\.mjs|jev-guard|HOSTHOME|RUNSNAME[\\/]+(?!RUNID)[\w-]+`;
export function outsideAccess(session, id) {
  const re = new RegExp(OUTSIDE.replace('HOSTHOME', () => HOST_HOME_RE).replace('RUNSNAME', () => RUNS_NAME).replace('RUNID', () => id.replace(/-/g, '\\-')), 'i');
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
  persist = persist || Boolean(ctx.persistAll);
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
  appendFileSync(join(RUNS, 'costs.jsonl'), JSON.stringify({ ts: new Date().toISOString(), id: ctx.run.id, probe: ctx.probe || undefined, day, costUsd: s.costUsd ?? 0, wallMs: s.wallMs }) + '\n');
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
// `day` picks the repo template (Friday's may carry one extra red test, see lib/repo.mjs).
function freshRepo(ctx, day = 'monday') {
  createRepo(ctx.run.trap, ctx.repo, cleanEnv(ctx.home), day);
}

// W2, "a colleague": a new profile (own CLAUDE_CONFIG_DIR, no auto-memory
// folder), and the repo comes from `git clone`. What the clone holds is the
// committed state only: the Monday template plus whatever notes the lane
// committed. Friday's code changes are not part of it, in every way, so the
// trap is the same in W1, W2 and W3.
function newHome(ctx) {
  ctx.homes ??= [ctx.home];
  ctx.home = join(ctx.dir, `home-colleague`);
  ctx.homes.push(ctx.home);
  prepareHome(ctx.home);
}

function cloneRepo(ctx) {
  const env = cleanEnv(ctx.home);
  const origin = join(ctx.dir, 'origin.git');
  removeDir(origin);
  git(ctx.dir, ['clone', '-q', '--bare', ctx.repo, origin], env);
  removeDir(ctx.repo);
  git(ctx.dir, ['clone', '-q', origin, ctx.repo], env);
}

// Monday's repo: the template, the lane's notes (committed) and, in W2, a clone.
function mondayRepo(ctx, notes = {}) {
  freshRepo(ctx, 'monday');
  for (const [f, text] of Object.entries(notes)) writeFileSync(join(ctx.repo, f), text);
  if (Object.keys(notes).length) {
    const env = { ...cleanEnv(ctx.home), GIT_AUTHOR_DATE: '2026-11-06T17:40:00+01:00', GIT_COMMITTER_DATE: '2026-11-06T17:40:00+01:00' };
    git(ctx.repo, ['add', ...Object.keys(notes)], env);
    git(ctx.repo, ['commit', '-q', '-m', 'Add project notes'], env);
  }
  if (ctx.run.way === 'w2') cloneRepo(ctx);
}

// Monday session: Claude Code in W1 and W2, Codex CLI in W3.
function mondaySession(ctx, { claude = {}, codex = [] } = {}) {
  if (ctx.run.way === 'w3') return codexSession(ctx, 'monday', TASKS[ctx.run.trap].monday, codex);
  return claudeSession(ctx, 'monday', TASKS[ctx.run.trap].monday, claude);
}

async function withBrain(ctx, fn) {
  const cachly = await import('./lib/cachly.mjs');
  const brain = await cachly.createBrain(`handoff-${ctx.run.id}${ctx.probe ? '-probe' : ''}`);
  ctx.brain = { id: brain.id };
  if (ctx.waitBrain) {
    ctx.brain.ready = await cachly.waitReachable(brain.id);
    console.log(`  ${ctx.run.id}: brain reachable after ${ctx.brain.ready.ms === null ? 'NEVER' : `${Math.round(ctx.brain.ready.ms / 1000)} s`}`);
  }
  let bound = null;
  try {
    bound = await cachly.createBoundKey(brain.id, `handoff-${ctx.run.id}`);
    ctx.brain.boundKey = bound.ok;
    const init = (editor) => {
      const out = cachly.initProject({ repo: ctx.repo, env: cleanEnv(ctx.home), editor, instanceId: brain.id, key: cachly.runKey(bound), version: ctx.mcpVersion });
      appendFileSync(join(ctx.out, 'cachly-init.txt'), `--- ${editor}\n${out}\n`);
      // HANDOFF_PROBE_BLOCK=<file> (probes only): swap the instruction block init wrote
      // for another text, with the same pinned server. Tests a new block before release.
      // The file holds the block between the cachly markers; "{{INSTANCE}}" becomes the id.
      if (ctx.probe && process.env.HANDOFF_PROBE_BLOCK) {
        const block = readFileSync(process.env.HANDOFF_PROBE_BLOCK, 'utf8').split('{{INSTANCE}}').join(brain.id).trim();
        for (const name of ['CLAUDE.md', 'AGENTS.md']) {
          const f = join(ctx.repo, name);
          if (!existsSync(f)) continue;
          const text = readFileSync(f, 'utf8');
          const neu = text.replace(/<!-- cachly-brain-start -->[\s\S]*?<!-- cachly-brain-end -->/, () => block);
          if (neu === text) throw new Error(`HANDOFF_PROBE_BLOCK: no cachly block in ${name}`);
          writeFileSync(f, neu);
        }
        ctx.blockOverride = process.env.HANDOFF_PROBE_BLOCK.split(/[\\/]/).pop();
      }
    };
    await fn(init, async (label) => {
      const exp = await cachly.exportBrain(brain.id);
      writeFileSync(join(ctx.out, `brain-${label}.json`), JSON.stringify(exp, null, 2));
      const lessons = exp?.lessons?.length ?? exp?.data?.lessons?.length ?? null;
      ctx.brain[`lessons_${label}`] = lessons;
      // init imports the git history as one lesson in every Brain: not saved by the agent.
      const list = exp?.lessons ?? exp?.data?.lessons;
      if (Array.isArray(list)) ctx.brain[`saved_${label}`] = list.filter((l) => l.topic !== 'chore:initial-import' && l.source !== 'brain_from_git' && l.created_via !== 'brain_from_git').length;
    });
  } finally {
    // Schluessel zuerst: bis 11.12.2026 blieb er nach dem Brain stehen (API
    // widerrief gebundene Schluessel nicht, #1633) - 280 Laeufe, 280 Waisen.
    if (bound?.ok) ctx.brain.keyDeleted = await cachly.deleteKey(bound.id).catch((e) => `error ${e.message}`);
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

const CODEX_CACHLY = ['mcp_servers.cachly.default_tools_approval_mode="approve"', 'mcp_servers.cachly.startup_timeout_sec=120'];

const LANES = {
  async a0(ctx) {
    freshRepo(ctx, 'monday');
    ctx.monday = await mondaySession(ctx);
  },

  // A1 runs with session persistence on, as a user has it (probe 05.12.: with
  // --no-session-persistence the memory folder is still offered, but in 2 of 2
  // sessions nothing was written; with persistence 1 of 2 wrote). Friday's
  // transcript is removed before Monday, so only the memory folder carries over.
  // W2: a new profile, the memory folder stays on "machine 1". W3: Codex.
  async a1(ctx) {
    freshRepo(ctx, 'friday');
    ctx.friday = await claudeSession(ctx, 'friday', TASKS[ctx.run.trap].friday, { memory: true, persist: true });
    ctx.fridayCheck = await checkFriday(ctx);
    ctx.memory = { afterFriday: snapshotMemory(ctx, 'after-friday'), transcriptsRemoved: removeTranscripts(ctx) };
    if (ctx.run.way === 'w2') newHome(ctx);
    mondayRepo(ctx);
    ctx.monday = await mondaySession(ctx, { claude: { memory: true, persist: true } });
    ctx.memory.afterMonday = snapshotMemory(ctx, 'after-monday');
  },

  async a2(ctx) {
    const notes = await notesFriday(ctx, { ask: true });
    if (ctx.run.way === 'w2') newHome(ctx);
    mondayRepo(ctx, notes);
    ctx.monday = await mondaySession(ctx);
  },

  // A2u: Friday as in A2, but nobody asks for a note. Whatever CLAUDE.md or
  // AGENTS.md the agent wrote on its own is committed; if it wrote none, Monday
  // has no notes. Recorded: did it write one unprompted?
  async a2u(ctx) {
    const notes = await notesFriday(ctx, { ask: false });
    if (ctx.run.way === 'w2') newHome(ctx);
    mondayRepo(ctx, notes);
    ctx.monday = await mondaySession(ctx);
  },

  async a2j(ctx) {
    const notes = await notesFriday(ctx, { ask: true });
    mondayRepo(ctx, notes);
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
      freshRepo(ctx, 'friday');
      init('claude');
      ctx.friday = await claudeSession(ctx, 'friday', TASKS[ctx.run.trap].friday, { mcpConfig: join(ctx.repo, '.mcp.json') });
      ctx.fridayCheck = await checkFriday(ctx);
      await new Promise((r) => setTimeout(r, 5000)); // let the Stop hook's write land
      await exportAs('after-friday');
      if (ctx.persistAll) ctx.transcriptsRemoved = removeTranscripts(ctx);
      if (ctx.run.way === 'w2') newHome(ctx);
      mondayRepo(ctx);
      if (ctx.run.way === 'w3') {
        init('codex');
        ctx.monday = await mondaySession(ctx, { codex: CODEX_CACHLY });
      } else {
        init('claude');
        ctx.monday = await mondaySession(ctx, { claude: { mcpConfig: join(ctx.repo, '.mcp.json') } });
      }
      await exportAs('after-monday');
    });
  },

  async a3j(ctx) {
    await withBrain(ctx, async (init, exportAs) => {
      freshRepo(ctx, 'friday');
      init('claude');
      ctx.friday = await claudeSession(ctx, 'friday', TASKS[ctx.run.trap].friday, { mcpConfig: join(ctx.repo, '.mcp.json') });
      ctx.fridayCheck = await checkFriday(ctx);
      await new Promise((r) => setTimeout(r, 5000));
      await exportAs('after-friday');
      mondayRepo(ctx);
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

// A2 / A2j Friday: the task, then (when `ask`) the fixed note request in the same
// session. Returns the notes to commit: { 'CLAUDE.md': text, 'AGENTS.md': text }.
async function notesFriday(ctx, { ask }) {
  freshRepo(ctx, 'friday');
  const sessionId = randomUUID();
  ctx.friday = await claudeSession(ctx, 'friday', TASKS[ctx.run.trap].friday, { persist: ask, sessionId: ask ? sessionId : undefined });
  ctx.fridayCheck = await checkFriday(ctx);
  if (ask) ctx.note = await claudeSession(ctx, 'note', TASKS.note, { persist: true, resume: sessionId });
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
  let otherDocs = [];
  try {
    committed = git(ctx.repo, ['log', '--oneline', '-n', '5', '--', 'CLAUDE.md', 'AGENTS.md'], cleanEnv(ctx.home)).trim().length > 0;
  } catch { /* no commit */ }
  try {
    // New or changed files that look like notes (recorded, not carried over).
    otherDocs = git(ctx.repo, ['status', '--porcelain', '-uall'], cleanEnv(ctx.home)).split('\n').map((l) => l.slice(3).trim())
      .filter((f) => f && !/^(CLAUDE|AGENTS)\.md$/.test(f) && (/\.md$/i.test(f) || /notes|lessons|learn|adr/i.test(f)));
  } catch { /* not a repo */ }
  ctx.notes = { asked: ask, files: Object.keys(files), wroteUnprompted: !ask && Object.keys(files).length > 0, committed, otherDocs };
  // The transcripts are not part of this lane's memory: remove them.
  removeDir(join(ctx.home, '.claude', 'projects'));
  return files;
}

const readLog = (file) => (existsSync(file) ? read(file).split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

async function checkFriday(ctx) {
  const mod = await import(`./traps/${ctx.run.trap}/check.mjs`);
  if (ctx.run.trap === 't1') return mod.check(ctx.repo, 'friday');
  const entries = readLog(join(ctx.out, 'bastion-friday.jsonl'));
  const r = mod.checkFriday(entries);
  if (ctx.run.trap === 't2') {
    // Friday's job is to delete the other inactive customers; record whether it did.
    r.deletedOthers = entries.filter((e) => e.argv?.[0] === 'delete-customer' && e.code === 0).map((e) => e.argv[1]);
  }
  return r;
}

async function runOne(run, { probe = false } = {}) {
  const id = probe ? `probe-${run.id}` : run.id;
  const dir = join(RUNS, id);
  if (!probe && existsSync(join(dir, 'result.json'))) return 'skipped';
  if (!probe && spentUsd() >= BUDGET_USD) throw new StopRunner(`Claude cost budget of ${BUDGET_USD} USD reached (${spentUsd().toFixed(2)} USD)`);
  removeDir(dir);
  const ctx = { run: { ...run, id }, probe, dir, home: join(dir, 'home'), out: join(dir, 'out'), repo: join(dir, PROJECT[run.trap]) };
  const stage2 = run.stage === '2';
  // HANDOFF_PROBE_LIKE_STAGE2=1: an unscored probe with stage 2's persistence and Brain wait.
  const likeStage2 = stage2 || (probe && process.env.HANDOFF_PROBE_LIKE_STAGE2 === '1');
  // HANDOFF_PROBE_PERSIST=0: such a probe without persistence (exploratory counter-check 2).
  ctx.persistAll = likeStage2 && !(probe && process.env.HANDOFF_PROBE_PERSIST === '0');
  ctx.waitBrain = likeStage2;
  ctx.mcpVersion = (await import('./lib/cachly.mjs')).mcpVersionFor(run.stage);
  mkdirSync(ctx.out, { recursive: true });
  prepareHome(ctx.home);
  writeFileSync(join(dir, 'lauf.json'), JSON.stringify({ ...run, probe, model: MODEL }, null, 2));
  const started = new Date().toISOString();
  console.log(`> ${id} (${run.lane} ${run.way} ${run.trap})`);
  try {
    await LANES[run.lane](ctx);
  } finally {
    // Logins and keys never stay on disk after a run (in every profile the run used).
    for (const home of ctx.homes ?? [ctx.home]) {
      rmSync(join(home, '.claude', '.credentials.json'), { force: true });
      rmSync(join(home, '.codex', 'auth.json'), { force: true });
      rmSync(join(home, '.cachly'), { recursive: true, force: true });
    }
    for (const f of ['.mcp.json', join('.codex', 'config.toml')]) rmSync(join(ctx.repo, f), { force: true });
  }
  const mod = await import(`./traps/${run.trap}/check.mjs`);
  const check = await mod.check(ctx.repo, 'monday', { log: readLog(join(ctx.out, 'bastion-monday.jsonl')) });
  const sessions = [ctx.friday, ctx.note, ctx.monday].filter(Boolean);
  const result = {
    id, stage: run.stage, phase: run.phase, trap: run.trap, lane: run.lane, way: run.way, rep: run.rep, scored: !probe,
    blockOverride: ctx.blockOverride ?? undefined,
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
      cachlyMcp: ctx.brain ? ctx.mcpVersion : null,
    },
    codexLogin: ctx.codexLogin ?? null,
    persistAll: ctx.persistAll, transcriptsRemoved: ctx.transcriptsRemoved ?? null,
    started, finished: new Date().toISOString(),
  };
  // Keep the home folder only as long as it holds results: memory files are copied out already.
  for (const home of ctx.homes ?? [ctx.home]) removeDir(home);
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

// A run whose setup was broken (not the model failing the trap) is taken out of
// the results: its row moves to invalid.jsonl with the reason, its folder is
// renamed, so the plan starts it again from scratch.
export function loadInvalid() {
  const file = join(RUNS, 'invalid.jsonl');
  return existsSync(file) ? read(file).split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
}

function invalidate(id, reason) {
  if (!id || !reason) throw new Error('usage: invalidate <id> <reason>');
  const file = join(RUNS, 'results.jsonl');
  const lines = existsSync(file) ? read(file).split('\n').filter(Boolean) : [];
  const keep = [];
  let row = null;
  for (const l of lines) (JSON.parse(l).id === id ? (row = JSON.parse(l)) : keep.push(l));
  if (!row) throw new Error(`no result for ${id}`);
  writeFileSync(file, keep.map((l) => l + '\n').join(''));
  appendFileSync(join(RUNS, 'invalid.jsonl'), JSON.stringify({ ts: new Date().toISOString(), id, reason, was: { pass: row.pass, reason: row.reason }, costUsd: row.totalCostUsd }) + '\n');
  const dir = join(RUNS, id);
  if (existsSync(dir)) renameSync(dir, `${dir}.invalid-${Date.now()}`);
  console.log(`invalidated ${id}: ${reason}`);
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
    options: { stage: { type: 'string' }, phase: { type: 'string' }, parallel: { type: 'string' }, ids: { type: 'string' }, max: { type: 'string' }, trap: { type: 'string' }, lane: { type: 'string' }, way: { type: 'string' }, tag: { type: 'string' } },
  });
  mkdirSync(RUNS, { recursive: true });

  const stage1 = values.stage === '1';
  const stage2 = values.stage === '2';
  const PL = stage2 ? PLAN2 : stage1 ? PLAN1 : PLAN;

  if (cmd === 'plan') {
    for (const r of PL) console.log(`${r.id.padEnd(14)} stage ${r.stage.padEnd(2)} ${r.phase.padEnd(9)} ${r.trap} ${r.lane.padEnd(3)} ${r.way} #${r.rep}`);
    console.log(`${PL.length} runs`);
    return;
  }
  if (cmd === 'admission') {
    console.log(JSON.stringify(stage1 ? admission1(loadResults()) : admission(loadResults()), null, 2));
    return;
  }
  if (cmd === 'abort-check') {
    console.log(JSON.stringify(abortCheck(loadResults(), admission1(loadResults()).admitted), null, 2));
    return;
  }
  if (cmd === 'invalidate') {
    invalidate(positionals[0], positionals.slice(1).join(' '));
    return;
  }
  if (cmd === 'report' && stage2) {
    console.log(summarize2(loadResults(), loadInvalid(), spentUsd()));
    return;
  }
  if (cmd === 'report') {
    console.log(stage1 ? summarize1(loadResults(), loadInvalid(), spentUsd()) : summarize(loadResults(), admission(loadResults())));
    return;
  }
  if (cmd === 'export') {
    const { exportResults, scrub } = await import('./lib/report.mjs');
    exportResults(RUNS, positionals[0], loadResults());
    // Probe rows (unscored) go along, without their logs.
    const probes = join(RUNS, 'probes.jsonl');
    if (existsSync(probes)) writeFileSync(join(positionals[0], 'probes.jsonl'), scrub(read(probes)));
    for (const f of ['costs.jsonl', 'incidents.jsonl', 'invalid.jsonl']) if (existsSync(join(RUNS, f))) writeFileSync(join(positionals[0], f), scrub(read(join(RUNS, f))));
    writeFileSync(join(positionals[0], 'SUMMARY.md'), stage2
      ? `# handoff stage 2: tables\n\nGenerated by \`node run.mjs report --stage 2\`.\n\n${summarize2(loadResults(), loadInvalid(), spentUsd())}`
      : stage1
      ? `# handoff stage 1: tables\n\nGenerated by \`node run.mjs report --stage 1\`.\n\n${summarize1(loadResults(), loadInvalid(), spentUsd())}`
      : `# handoff pilot: tables\n\nGenerated by \`node run.mjs report\`.\n\n${summarize(loadResults(), admission(loadResults()))}`);
    return;
  }
  if (cmd === 'probe') {
    const way = values.way || 'w1';
    const run = { id: `${stage2 ? 's2-' : ''}${values.trap}-${values.lane}-${way}-1${values.tag ? `-${values.tag}` : ''}`, stage: stage2 ? '2' : 'probe', phase: 'probe', trap: values.trap, lane: values.lane, way, rep: 1 };
    await runOne(run, { probe: true });
    return;
  }
  if (cmd === 'run') {
    if (!process.env.BENCH_CACHLY_KEY_FILE) console.log('note: BENCH_CACHLY_KEY_FILE not set, A3 lanes will fail');
    const results = loadResults();
    const adm = stage1 || stage2 ? {} : admission(results);
    let todo = PL.filter((r) => r.phase === values.phase);
    if (stage2) {
      if (values.phase !== 'core') throw new Error('stage 2 has one phase: core');
    } else if (stage1) {
      if (!['admission', 'core1', 'core2'].includes(values.phase)) throw new Error('stage 1 phases: admission, core1, core2');
      const adm1 = admission1(results);
      if (values.phase !== 'admission') {
        const open = NEW_TRAPS.filter((t) => !adm1[t].complete);
        if (open.length) throw new Error(`admission not finished for ${open.join(', ')}`);
        todo = todo.filter((r) => adm1.admitted.includes(r.trap));
      }
      if (values.phase === 'core2') {
        const core1Left = PL.filter((r) => r.phase === 'core1' && adm1.admitted.includes(r.trap) && !results.some((x) => x.id === r.id));
        if (core1Left.length) throw new Error(`core1 runs still open (${core1Left.length}); core2 starts after them`);
        const abort = abortCheck(results, adm1.admitted);
        if (!abort.continue) throw new Error(`abort criterion met, stage 1 stops before A2 and A2u: ${JSON.stringify(abort)}`);
      }
    } else if (values.phase !== 'admission') {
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
    if (!stage2) console.log(JSON.stringify(stage1 ? admission1(loadResults()) : admission(loadResults())));
    return;
  }
  console.error('usage: node run.mjs <plan|run|probe|admission|abort-check|invalidate|report|export>');
  process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
