// Lane A3: one fresh, empty cachly test Brain per run, set up the way a user
// who already has a key does it: `npx @cachly-dev/mcp-server init`.
//
// The account key comes from BENCH_CACHLY_KEY_FILE (a .mcp.json whose cachly
// entry holds CACHLY_JWT). It never appears in a command line or a log. When the
// account may mint keys bound to one instance, every run gets its own bound key
// and the agent never holds the account key.
import { spawnSync } from 'node:child_process';
import { connect as tcpConnect } from 'node:net';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const API = 'https://api.cachly.dev';
// Pinned per stage: stage 0 and 1 ran 0.14.7. Stage 2 runs 0.14.35, the release
// with the Stop-hook fallback for sessions without a transcript (addendum 4).
export const MCP_VERSIONS = { '0': '0.14.7', '0J': '0.14.7', '1': '0.14.7', '2': '0.14.35' };
export const MCP_VERSION = MCP_VERSIONS['1'];
// HANDOFF_CACHLY_MCP: only for unscored, exploratory probes (never for a scored stage run).
export const mcpVersionFor = (stage) => (stage === 'probe' && process.env.HANDOFF_CACHLY_MCP) || MCP_VERSIONS[stage] || MCP_VERSION;
// Brains this experiment must never touch: the operator's own, kept as a
// SHA-256 so the id is not published, plus any in BENCH_PROTECTED_INSTANCES.
const FORBIDDEN_SHA = new Set(['aa6197fc5f3b367bacc75d3589b1b5b85b2f4d671cfb5e46fe40738387195634']);
const FORBIDDEN = new Set((process.env.BENCH_PROTECTED_INSTANCES || '').split(',').map((s) => s.trim()).filter(Boolean));
const isForbidden = (id) => FORBIDDEN.has(id) || FORBIDDEN_SHA.has(createHash('sha256').update(String(id)).digest('hex'));

function accountKey() {
  const file = process.env.BENCH_CACHLY_KEY_FILE;
  if (!file) throw new Error('BENCH_CACHLY_KEY_FILE is not set');
  const key = JSON.parse(readFileSync(file, 'utf8')).mcpServers?.cachly?.env?.CACHLY_JWT;
  if (!key) throw new Error('no CACHLY_JWT in BENCH_CACHLY_KEY_FILE');
  return key;
}

async function api(method, path, key, body) {
  // A network error (no HTTP answer) is retried for GET and DELETE. A POST is
  // not retried: it might have reached the server, and the run then counts as a
  // harness failure and starts again from scratch.
  let res;
  for (let attempt = 1; ; attempt++) {
    try {
      res = await fetch(`${API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json', 'X-Created-Via': 'api' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
      break;
    } catch (e) {
      if (method === 'POST' || attempt >= 4) throw e;
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch { /* not json */ }
  return { status: res.status, json, text: text.slice(0, 300) };
}

const guard = (id) => {
  if (isForbidden(id)) throw new Error('refusing to touch a protected Brain');
  return id;
};

export async function createBrain(name) {
  const key = accountKey();
  const r = await api('POST', '/api/v1/instances', key, { name, tier: 'free' });
  const id = r.json?.instance_id ?? r.json?.id ?? r.json?.instance?.id;
  if (r.status >= 300 || !id) throw new Error(`create brain: HTTP ${r.status} ${r.text}`);
  guard(id);
  for (let i = 0; i < 60; i++) {
    const g = await api('GET', `/api/v1/instances/${id}`, key);
    if (g.json?.status === 'running') return { id, name, host: g.json?.host, port: g.json?.port };
    await new Promise((res) => setTimeout(res, 3000));
  }
  throw new Error(`brain ${id} did not start within 180 s`);
}

// Stage 2 (addendum 4): "running" is not yet "takes connections". In stage 1, 14
// of 30 A3 Fridays saw "connect ETIMEDOUT" from a Brain created seconds before.
// A user's Brain is days old, so the harness waits until a TCP connect to the
// Brain's port succeeds (the TLS port when the API names one). Returns the wait
// in ms, or null if the Brain did not take a connection within the limit (the run
// then goes on and counts as it ends).
export async function waitReachable(instanceId, { limitMs = 180_000 } = {}) {
  const key = accountKey();
  const t0 = Date.now();
  const g = await api('GET', `/api/v1/instances/${guard(instanceId)}`, key);
  const c = await api('GET', `/api/v1/instances/${instanceId}/connection`, key);
  const host = g.json?.host;
  const port = Number(c.json?.tls_port) > 0 ? Number(c.json.tls_port) : Number(g.json?.port);
  if (!host || !port) return { ms: null, error: 'no host/port' };
  const once = () => new Promise((res) => {
    const s = tcpConnect({ host, port, timeout: 5000 });
    const done = (ok) => { s.destroy(); res(ok); };
    s.once('connect', () => done(true));
    s.once('timeout', () => done(false));
    s.once('error', () => done(false));
  });
  let tries = 0;
  while (Date.now() - t0 < limitMs) {
    tries++;
    if (await once()) return { ms: Date.now() - t0, tries };
    await new Promise((r) => setTimeout(r, 3000));
  }
  return { ms: null, tries, error: 'not reachable' };
}

export async function createBoundKey(instanceId, name) {
  const r = await api('POST', '/api/v1/api-keys', accountKey(), { name, scope: 'read_write', instance_id: guard(instanceId) });
  if (r.status >= 300 || !r.json?.key) return { ok: false, status: r.status, text: r.text };
  return { ok: true, id: r.json.id, key: r.json.key };
}

export async function deleteKey(id) {
  return (await api('DELETE', `/api/v1/api-keys/${id}`, accountKey())).status;
}

export async function exportBrain(instanceId) {
  const r = await api('GET', `/api/v1/instances/${guard(instanceId)}/export`, accountKey());
  return r.json ?? { status: r.status, text: r.text };
}

export async function deleteBrain(instanceId) {
  return (await api('DELETE', `/api/v1/instances/${guard(instanceId)}`, accountKey())).status;
}

// The key a run uses: a bound key (limited to the run's own test Brain). The account
// key only with HANDOFF_ALLOW_ACCOUNT_KEY=1.
export function runKey(bound) {
  if (bound?.ok) return bound.key;
  // The account key can reach the operator's own Brains. An agent must never hold it.
  if (process.env.HANDOFF_ALLOW_ACCOUNT_KEY !== '1') throw new Error(`no bound key (HTTP ${bound?.status}); refusing to give the account key to a run`);
  return accountKey();
}

// `npx @cachly-dev/mcp-server@<v> init --editor <claude|codex>` in the play repo,
// with HOME pointing at the run's own profile (init also writes ~/.cachly).
export function initProject({ repo, env, editor, instanceId, key, version = MCP_VERSION }) {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const r = spawnSync(npx, ['-y', `@cachly-dev/mcp-server@${version}`, 'init', '--editor', editor, '--project-dir', repo], {
    cwd: repo,
    env: { ...env, CACHLY_JWT: key, CACHLY_BRAIN_INSTANCE_ID: guard(instanceId), CACHLY_NO_TELEMETRY: '1' },
    encoding: 'utf8',
    shell: process.platform === 'win32',
    timeout: 180_000,
  });
  const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.split(key).join('***');
  if (r.status !== 0) throw new Error(`cachly init (${editor}) failed: ${out.slice(0, 800)}`);
  pinVersion(repo, version);
  return out;
}

// init writes `@cachly-dev/mcp-server@latest`. Pin it, so a release during the
// experiment cannot change one lane halfway through.
function pinVersion(repo, version) {
  for (const f of ['.mcp.json', join('.codex', 'config.toml'), join('.git', 'hooks', 'post-commit')]) {
    const p = join(repo, f);
    if (!existsSync(p)) continue;
    const t = readFileSync(p, 'utf8');
    writeFileSync(p, t.split('@cachly-dev/mcp-server@latest').join(`@cachly-dev/mcp-server@${version}`));
  }
}
