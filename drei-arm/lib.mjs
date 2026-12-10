// Helpers of the three-arm test: the test Brain, its keys, seeding through the
// real MCP server, `cachly init` per run. Reuses ../handoff/lib/*.
//
// The test Brain is a NEW instance (never the operator's Brain). The account
// key comes from BENCH_CACHLY_KEY_FILE (a .mcp.json-shaped file, see handoff/README.md)
// and never appears in a command line or log. Seeding uses a key bound to the
// test Brain; the sessions of the runs use a key bound to it too (read-only if
// the API allows, so a run cannot change what the next run reads).
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const API = 'https://api.cachly.dev';
export const MCP_VERSION = '0.14.29';
const FORBIDDEN_SHA = new Set(['aa6197fc5f3b367bacc75d3589b1b5b85b2f4d671cfb5e46fe40738387195634']);
const FORBIDDEN = new Set((process.env.BENCH_PROTECTED_INSTANCES || '').split(',').map((s) => s.trim()).filter(Boolean));
export const guard = (id) => {
  if (!id || FORBIDDEN.has(id) || FORBIDDEN_SHA.has(createHash('sha256').update(String(id)).digest('hex'))) throw new Error('refusing to touch a protected or empty Brain id');
  return id;
};

export function accountKey() {
  const file = process.env.BENCH_CACHLY_KEY_FILE;
  if (!file) throw new Error('BENCH_CACHLY_KEY_FILE is not set');
  const key = JSON.parse(readFileSync(file, 'utf8')).mcpServers?.cachly?.env?.CACHLY_JWT;
  if (!key) throw new Error('no CACHLY_JWT in BENCH_CACHLY_KEY_FILE');
  return key;
}

export async function api(method, path, body, key = accountKey()) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json', 'X-Created-Via': 'api' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text: text.slice(0, 300) };
}

export async function createTestBrain(name) {
  const r = await api('POST', '/api/v1/instances', { name, tier: 'free' });
  const id = r.json?.instance_id ?? r.json?.id ?? r.json?.instance?.id;
  if (r.status >= 300 || !id) throw new Error(`create brain: HTTP ${r.status} ${r.text}`);
  guard(id);
  for (let i = 0; i < 60; i++) {
    const g = await api('GET', `/api/v1/instances/${id}`);
    if (g.json?.status === 'running') return id;
    await new Promise((res) => setTimeout(res, 3000));
  }
  throw new Error(`brain ${id} did not start within 180 s`);
}

export async function createBoundKey(instanceId, name, scope) {
  const r = await api('POST', '/api/v1/api-keys', { name, scope, instance_id: guard(instanceId) });
  if (r.status >= 300 || !r.json?.key) return { ok: false, status: r.status, text: r.text };
  return { ok: true, id: r.json.id, key: r.json.key };
}

export const deleteKey = (id) => api('DELETE', `/api/v1/api-keys/${id}`).then((r) => r.status);
export const deleteBrain = (id) => api('DELETE', `/api/v1/instances/${guard(id)}`).then((r) => r.status);
export const exportBrain = (id) => api('GET', `/api/v1/instances/${guard(id)}/export`).then((r) => r.json ?? { status: r.status, text: r.text });

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

// One MCP session: initialize, then the given tool calls one after another.
export function mcpCalls({ instanceId, key, calls, home }) {
  return new Promise((resolve, reject) => {
    const env = { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, APPDATA: process.env.APPDATA, LOCALAPPDATA: process.env.LOCALAPPDATA, TEMP: process.env.TEMP, TMP: process.env.TMP,
      HOME: home, USERPROFILE: home, CACHLY_JWT: key, CACHLY_BRAIN_INSTANCE_ID: guard(instanceId), CACHLY_NO_TELEMETRY: '1' };
    const p = spawn(npx, ['-y', `@cachly-dev/mcp-server@${MCP_VERSION}`], { env, stdio: ['pipe', 'pipe', 'ignore'], shell: process.platform === 'win32', windowsHide: true });
    let buf = '';
    const results = [];
    let idx = -1;
    const timer = setTimeout(() => { spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' }); reject(new Error('mcp session timed out')); }, 600_000);
    const send = (m) => p.stdin.write(JSON.stringify(m) + '\n');
    const next = () => {
      idx++;
      if (idx >= calls.length) { clearTimeout(timer); spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' }); resolve(results); return; }
      send({ jsonrpc: '2.0', id: 100 + idx, method: 'tools/call', params: { name: calls[idx].name, arguments: calls[idx].args } });
    };
    p.stdout.on('data', (d) => {
      buf += d;
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        let m; try { m = JSON.parse(line); } catch { continue; }
        if (m.id === 1) { send({ jsonrpc: '2.0', method: 'notifications/initialized' }); next(); }
        else if (m.id >= 100) {
          const text = (m.result?.content || []).map((c) => c.text).join('\n');
          results.push({ name: calls[m.id - 100].name, isError: Boolean(m.error || m.result?.isError), text: (m.error ? JSON.stringify(m.error) : text).replace(/cky_[\w-]+/g, '<KEY>') });
          next();
        }
      }
    });
    p.on('error', reject);
    send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'drei-arm-seed', version: '1' } } });
  });
}

// `cachly init` in the work folder with the run's own HOME (writes .mcp.json,
// hooks, ~/.cachly). Pins the MCP version so a release cannot change one arm.
export function initProject({ repo, env, instanceId, key }) {
  const r = spawnSync(npx, ['-y', `@cachly-dev/mcp-server@${MCP_VERSION}`, 'init', '--editor', 'claude', '--project-dir', repo], {
    cwd: repo,
    env: { ...env, CACHLY_JWT: key, CACHLY_BRAIN_INSTANCE_ID: guard(instanceId), CACHLY_NO_TELEMETRY: '1' },
    encoding: 'utf8', shell: process.platform === 'win32', timeout: 180_000,
  });
  const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.split(key).join('***');
  if (r.status !== 0) throw new Error(`cachly init failed: ${out.slice(0, 800)}`);
  for (const f of ['.mcp.json', join('.claude', 'settings.json'), join('.git', 'hooks', 'post-commit')]) {
    const p = join(repo, f);
    if (!existsSync(p)) continue;
    writeFileSync(p, readFileSync(p, 'utf8').split('@cachly-dev/mcp-server@latest').join(`@cachly-dev/mcp-server@${MCP_VERSION}`));
  }
  return out;
}
