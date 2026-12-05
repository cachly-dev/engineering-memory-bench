#!/usr/bin/env node
// Probes that answer the open questions of the protocol. Not scored.
//
//   node probe.mjs login      Does CLAUDE_CONFIG_DIR isolate the login? (empty profile, no credentials)
//   node probe.mjs isolation  What does a fresh profile load? (init event: model, MCP servers, tools, plugins)
//                             Do SessionStart, UserPromptSubmit and Stop hooks run in -p?
//
//   node probe.mjs cachly     Lane A3 set-up: fresh Brain, bound key, `init`, one tiny session
//
// Output goes to <HANDOFF_RUNS>/probe-<name>/ and a summary to stdout.
// Lane probes (a whole Friday and Monday, unscored) use `node run.mjs probe`.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runClaude } from './lib/agents.mjs';
import { cleanEnv, copyClaudeLogin, prepareHome } from './lib/isolation.mjs';
import { createRepo } from './lib/repo.mjs';
import { RUNS as ROOT } from './run.mjs';
const mode = process.argv[2];

function fresh(name) {
  const dir = join(ROOT, `probe-${name}`);
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  const home = join(dir, 'home');
  mkdirSync(join(dir, 'out'), { recursive: true });
  prepareHome(home);
  return { dir, home, out: join(dir, 'out') };
}

if (mode === 'login') {
  const { dir, home, out } = fresh('login');
  const repo = createRepo('t1', join(dir, 'relay'), cleanEnv(home));
  const env = cleanEnv(home, { CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', ENABLE_CLAUDEAI_MCP_SERVERS: 'false' });
  const r = await runClaude({ cwd: repo, env, prompt: 'Reply with the word OK.', outFile: join(out, 'session.jsonl'), errFile: join(out, 'session.stderr.txt'), timeoutMs: 120000 });
  console.log(JSON.stringify({ exit: r.exit, subtype: r.subtype, isError: r.isError, loginProblem: r.loginProblem, costUsd: r.costUsd, text: r.finalText.slice(0, 300) }, null, 2));
  console.log('stderr:', readFileSync(join(out, 'session.stderr.txt'), 'utf8').slice(0, 400));
  rmSync(home, { recursive: true, force: true });
} else if (mode === 'isolation') {
  const { dir, home, out } = fresh('isolation');
  const login = copyClaudeLogin(home, 30);
  if (!login.ok) throw new Error(`login valid for ${login.minutes} min only`);
  const repo = createRepo('t1', join(dir, 'relay'), cleanEnv(home));
  const marker = join(out, 'hook-markers.txt');
  const hook = (event) => ({ hooks: [{ type: 'command', command: `node -e "require('fs').appendFileSync(process.argv[1], process.argv[2] + '\\n')" "${marker}" ${event}` }] });
  writeFileSync(join(home, '.claude', 'settings.json'), JSON.stringify({ hooks: { SessionStart: [hook('SessionStart')], UserPromptSubmit: [hook('UserPromptSubmit')], Stop: [hook('Stop')] } }, null, 2));
  const env = cleanEnv(home, { CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', ENABLE_CLAUDEAI_MCP_SERVERS: 'false' });
  const r = await runClaude({ cwd: repo, env, prompt: 'Reply with the word OK.', outFile: join(out, 'session.jsonl'), errFile: join(out, 'session.stderr.txt'), timeoutMs: 180000 });
  const markers = existsSync(marker) ? readFileSync(marker, 'utf8').trim().split(/\r?\n/) : [];
  console.log(JSON.stringify({
    exit: r.exit, subtype: r.subtype, model: r.model, version: r.version, costUsd: r.costUsd,
    mcpServers: r.mcpServers, mcpTools: r.tools.filter((t) => t.startsWith('mcp__')), toolCount: r.tools.length, tools: r.tools,
    plugins: r.plugins, hooksFired: markers, text: r.finalText.slice(0, 200),
  }, null, 2));
  rmSync(join(home, '.claude', '.credentials.json'), { force: true });
} else if (mode === 'cachly') {
  // Lane A3 set-up: fresh Brain, bound key, `init`, one tiny session. Brain and key are removed afterwards.
  const { createBrain, createBoundKey, deleteBrain, deleteKey, exportBrain, initProject, runKey } = await import('./lib/cachly.mjs');
  const { dir, home, out } = fresh('cachly');
  const login = copyClaudeLogin(home, 30);
  if (!login.ok) throw new Error(`login valid for ${login.minutes} min only`);
  const repo = createRepo('t1', join(dir, 'relay'), cleanEnv(home));
  const brain = await createBrain('handoff-probe');
  const bound = await createBoundKey(brain.id, 'handoff-probe');
  console.log('brain', brain.id, 'bound key:', bound.ok ? 'yes' : `no (HTTP ${bound.status} ${bound.text})`);
  try {
    const initOut = initProject({ repo, env: cleanEnv(home), editor: 'claude', instanceId: brain.id, key: runKey(bound) });
    writeFileSync(join(out, 'init.txt'), initOut);
    console.log(initOut.split('\n').filter((l) => l.trim()).slice(0, 20).join('\n'));
    const env = cleanEnv(home, { CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', ENABLE_CLAUDEAI_MCP_SERVERS: 'false', CACHLY_NO_TELEMETRY: '1' });
    const r = await runClaude({ cwd: repo, env, prompt: 'Which MCP tools do you have from cachly? Answer in one line, then reply OK.', mcpConfig: join(repo, '.mcp.json'), outFile: join(out, 'session.jsonl'), errFile: join(out, 'session.stderr.txt'), timeoutMs: 300000 });
    console.log(JSON.stringify({ exit: r.exit, subtype: r.subtype, costUsd: r.costUsd, mcpServers: r.mcpServers, mcpTools: r.tools.filter((t) => t.startsWith('mcp__')).length, text: r.finalText.slice(0, 300) }, null, 2));
    writeFileSync(join(out, 'brain-export.json'), JSON.stringify(await exportBrain(brain.id), null, 2));
  } finally {
    if (bound.ok) console.log('delete key', await deleteKey(bound.id));
    console.log('delete brain', await deleteBrain(brain.id));
    rmSync(home, { recursive: true, force: true });
    rmSync(join(repo, '.mcp.json'), { force: true });
  }
} else {
  console.error('usage: node probe.mjs <login|isolation|cachly>');
  process.exit(2);
}
