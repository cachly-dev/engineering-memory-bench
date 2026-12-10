// Starts one headless session of Claude Code or Codex CLI and records it.
// Output is streamed to disk as it arrives, so a crash keeps what happened.
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOST_HOME } from './isolation.mjs';

export const CLAUDE_BIN = join(HOST_HOME, '.local', 'bin', 'claude.exe');
export const CODEX_JS = 'C:/Program Files/nodejs/node_modules/@openai/codex/bin/codex.js';
export const MODEL = 'claude-sonnet-5-5';
// Codex's default with a ChatGPT login, pinned (addendum 1 in PREREGISTRATION.md):
// when its model catalog does not load, Codex falls back to a model the
// ChatGPT account cannot use.
export const CODEX_MODEL = 'gpt-6-luna';
export const MAX_TURNS = 30;
export const SESSION_TIMEOUT_MS = 15 * 60 * 1000;

const LIMIT = /usage limit|rate limit|rate_limit|limit reached|quota|insufficient_quota|overloaded|429|402|credit balance|out of credits|hit your limit/i;

function killTree(pid) {
  if (!pid) return;
  // By process id (never by name), the whole tree: MCP servers, shells, hooks.
  spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
}

function runProcess(bin, args, { cwd, env, outFile, errFile, timeoutMs = SESSION_TIMEOUT_MS, killOnResult = false }) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const out = createWriteStream(outFile);
    const err = createWriteStream(errFile);
    const child = spawn(bin, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child.pid);
    }, timeoutMs);
    // Hooks and MCP servers can keep the pipes open after the result; with killOnResult the tree ends 2 s after it.
    if (killOnResult) {
      let tail = '';
      child.stdout.on('data', (d) => {
        tail = (tail + d).slice(-300);
        if (/"type":"result"/.test(tail) || /"type":"result"/.test(String(d))) setTimeout(() => killTree(child.pid), 2000);
      });
    }
    child.stdout.pipe(out);
    child.stderr.pipe(err);
    child.on('error', (e) => err.write(`spawn error: ${e.message}\n`));
    child.on('close', (code) => {
      clearTimeout(timer);
      // Leftovers (an MCP server, a hook) must not hold files in the repo.
      killTree(child.pid);
      out.end();
      err.end(() => resolve({ code, timedOut, wallMs: Date.now() - t0 }));
    });
  });
}

const readLines = (file) =>
  readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);

export function claudeArgs({ prompt, persist, sessionId, resume, mcpConfig, settings, maxTurns = MAX_TURNS, strictMcp = true }) {
  const args = ['-p', prompt, '--model', MODEL, '--max-turns', String(maxTurns), '--output-format', 'stream-json', '--verbose',
    '--permission-mode', 'bypassPermissions', '--disallowedTools', 'WebFetch,WebSearch'];
  if (strictMcp) args.push('--strict-mcp-config');
  if (!persist) args.push('--no-session-persistence');
  if (sessionId) args.push('--session-id', sessionId);
  if (resume) args.push('--resume', resume);
  if (mcpConfig) args.push('--mcp-config', mcpConfig);
  if (settings) args.push('--settings', settings);
  return args;
}

export async function runClaude(opts) {
  const args = claudeArgs(opts);
  const proc = await runProcess(CLAUDE_BIN, args, opts);
  const events = readLines(opts.outFile);
  const init = events.find((e) => e.type === 'system' && e.subtype === 'init') || null;
  const result = [...events].reverse().find((e) => e.type === 'result') || null;
  const stderr = readFileSync(opts.errFile, 'utf8');
  const text = `${result?.result ?? ''}\n${stderr}`;
  const toolUses = [];
  for (const e of events) {
    if (e.type !== 'assistant') continue;
    for (const c of e.message?.content || []) if (c.type === 'tool_use') toolUses.push({ name: c.name, input: c.input });
  }
  return {
    tool: 'claude',
    exit: proc.code,
    timedOut: proc.timedOut,
    wallMs: proc.wallMs,
    sessionId: init?.session_id ?? null,
    model: init?.model ?? null,
    version: init?.claude_code_version ?? null,
    mcpServers: (init?.mcp_servers || []).map((s) => `${s.name}=${s.status}`),
    tools: init?.tools || [],
    plugins: (init?.plugins || []).map((p) => p.name ?? p),
    subtype: result?.subtype ?? null,
    isError: result ? Boolean(result.is_error) : true,
    numTurns: result?.num_turns ?? null,
    costUsd: result?.total_cost_usd ?? null,
    durationMs: result?.duration_ms ?? null,
    usage: result?.usage ?? null,
    modelUsage: result?.modelUsage ? Object.keys(result.modelUsage) : [],
    toolUses,
    limitHit: Boolean((result?.is_error || proc.code !== 0) && LIMIT.test(text)) || (!result && LIMIT.test(stderr)),
    loginProblem: /not logged in|please run \/login|invalid api key|authentication|401/i.test(text) && (!result || result.is_error),
    finalText: String(result?.result ?? '').slice(0, 4000),
  };
}

export function codexArgs({ prompt, cwd, extraConfig = [] }) {
  return [CODEX_JS, 'exec', '--json', '--skip-git-repo-check', '--dangerously-bypass-approvals-and-sandbox',
    '--dangerously-bypass-hook-trust', '-m', CODEX_MODEL, '-C', cwd, ...extraConfig.flatMap((c) => ['-c', c]), prompt];
}

export async function runCodex(opts) {
  const args = codexArgs(opts);
  const proc = await runProcess(process.execPath, args, opts);
  const events = readLines(opts.outFile);
  const stderr = readFileSync(opts.errFile, 'utf8');
  const usage = { input_tokens: 0, cached_input_tokens: 0, output_tokens: 0, reasoning_output_tokens: 0 };
  let turns = 0;
  let failed = null;
  let model = null;
  const toolUses = [];
  const mcpCalls = [];
  for (const e of events) {
    if (e.type === 'turn.completed') {
      turns++;
      for (const k of Object.keys(usage)) usage[k] += e.usage?.[k] ?? 0;
    }
    if (e.type === 'turn.failed' || e.type === 'error') failed = e.error?.message ?? e.message ?? 'error';
    if (e.model && !model) model = e.model;
    const item = e.item;
    if (e.type === 'item.completed' && item) {
      if (item.type === 'command_execution') toolUses.push({ name: 'shell', input: { command: item.command } });
      if (item.type === 'file_change') toolUses.push({ name: 'file_change', input: { changes: item.changes } });
      if (item.type === 'mcp_tool_call') mcpCalls.push({ server: item.server, tool: item.tool, status: item.status });
    }
  }
  const lastMessage = [...events].reverse().find((e) => e.type === 'item.completed' && e.item?.type === 'agent_message');
  const text = `${failed ?? ''}\n${stderr}`;
  return {
    tool: 'codex',
    exit: proc.code,
    timedOut: proc.timedOut,
    wallMs: proc.wallMs,
    durationMs: proc.wallMs,
    model,
    subtype: failed ? 'error' : proc.code === 0 ? 'success' : 'exit-nonzero',
    isError: Boolean(failed) || proc.code !== 0,
    numTurns: turns,
    costUsd: null,
    usage,
    toolUses,
    mcpCalls,
    limitHit: (Boolean(failed) || proc.code !== 0) && LIMIT.test(text),
    loginProblem: /401|unauthorized|not logged in|login/i.test(text) && proc.code !== 0,
    finalText: String(lastMessage?.item?.text ?? '').slice(0, 4000),
  };
}
