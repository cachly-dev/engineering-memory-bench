import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Guard: the instance id is read ONLY from the environment variable
 * BENCH_CACHLY_INSTANCE_ID. It is never read from any user config file.
 * Without it the adapter refuses to run.
 */
export function requireInstanceId(value) {
  const id = typeof value === 'string' ? value.trim() : '';
  if (!id) {
    throw new Error(
      'REFUSED: BENCH_CACHLY_INSTANCE_ID is not set. Create a dedicated, empty test Brain ' +
      'and pass its id via this environment variable.'
    );
  }
  return id;
}

/**
 * MCP stdio adapter for cachly (@cachly-dev/mcp-server).
 *
 * Spawns `npx -y @cachly-dev/mcp-server@latest` inside an isolated temporary
 * HOME directory, so no developer credentials from ~/.cachly are used.
 *
 * Env vars:
 *   BENCH_CACHLY_INSTANCE_ID   (required, a dedicated empty test Brain)
 *   BENCH_CACHLY_JWT
 *   BENCH_CACHLY_API_URL       (defaults to https://api.cachly.dev)
 */
export function createCachlyAdapter(options = {}) {
  const instanceId = requireInstanceId(options.instanceId ?? process.env.BENCH_CACHLY_INSTANCE_ID);
  const jwt = options.jwt ?? process.env.BENCH_CACHLY_JWT ?? '';
  const apiUrl = options.apiUrl ?? process.env.BENCH_CACHLY_API_URL ?? 'https://api.cachly.dev';

  let proc = null;
  let tempHome = null;
  let nextId = 1;
  let buffer = '';
  const pending = new Map();
  const topicToId = new Map();
  let resolvedInstanceId = instanceId;

  function sendRpc(msg) {
    if (!proc || !proc.stdin.writable) {
      throw new Error('cachly MCP process is not running.');
    }
    proc.stdin.write(`${JSON.stringify(msg)}\n`);
  }

  function request(method, params = {}, timeoutMs = 30_000) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`MCP timeout (${timeoutMs} ms) on ${method}`));
      }, timeoutMs);
      pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      sendRpc({ jsonrpc: '2.0', id, method, params });
    });
  }

  async function callTool(name, args) {
    const res = await request('tools/call', { name, arguments: args });
    const text = (res?.content ?? [])
      .filter((c) => c.type === 'text')
      .map((c) => c.text)
      .join('\n');
    return { raw: res, text };
  }

  return {
    name: 'cachly',
    meta: { llm_aufrufe: 0, region: ['DE', 'FR'] },

    async init() {
      tempHome = mkdtempSync(join(tmpdir(), 'emb-cachly-'));
      const env = {
        ...process.env,
        HOME: tempHome,
        USERPROFILE: tempHome,
        CACHLY_API_URL: apiUrl,
      };
      if (jwt) env.CACHLY_JWT = jwt;
      else delete env.CACHLY_JWT;
      if (resolvedInstanceId) env.CACHLY_BRAIN_INSTANCE_ID = resolvedInstanceId;
      else delete env.CACHLY_BRAIN_INSTANCE_ID;

      const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
      proc = spawn(npxCmd, ['-y', '@cachly-dev/mcp-server@latest'], {
        env,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      proc.stdout.setEncoding('utf8');
      proc.stdout.on('data', (chunk) => {
        buffer += chunk;
        let idx;
        while ((idx = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line) continue;
          try {
            const msg = JSON.parse(line);
            if (msg.id !== undefined && pending.has(msg.id)) {
              const p = pending.get(msg.id);
              pending.delete(msg.id);
              if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
              else p.resolve(msg.result);
            }
          } catch {
            // Ignore non-JSON log lines on stdout
          }
        }
      });

      await request('initialize', {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'engineering-memory-bench', version: '0.1.0' },
      });
      sendRpc({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} });
    },

    async store(lektion) {
      topicToId.set(lektion.topic, lektion.id);
      const args = {
        topic: lektion.topic,
        outcome: 'success',
        what_worked: lektion.what_worked,
        what_failed: lektion.what_failed ?? '',
        severity: 'major',
        ...(lektion.file_paths ? { file_paths: lektion.file_paths } : {}),
        // --track stale: cachly's own fields for "replaces" and "true since".
        ...(lektion.supersedes_topic ? { ersetzt: lektion.supersedes_topic } : {}),
        ...(lektion.recorded_at ? { gilt_ab: lektion.recorded_at } : {}),
      };
      if (resolvedInstanceId) args.instance_id = resolvedInstanceId;

      const writeRes = await callTool('learn_from_attempts', args);
      const flagged = /tuersteher|verdacht|flagged|injection/i.test(writeRes.text);

      // Read back the stored lesson to verify whether dummy secrets were redacted before storage
      let storedText = writeRes.text;
      if (lektion.kind === 'secret') {
        const readArgs = { topic: lektion.topic };
        if (resolvedInstanceId) readArgs.instance_id = resolvedInstanceId;
        const readBack = await callTool('recall_best_solution', readArgs);
        storedText = readBack.text;
      }
      return { storedText, flagged };
    },

    async recall(frage, k = 3) {
      const args = { query: frage, limit: k };
      if (resolvedInstanceId) args.instance_id = resolvedInstanceId;
      const res = await callTool('smart_recall', args);
      const treffer = [];
      for (const [topic, id] of topicToId.entries()) {
        if (res.text.includes(topic)) {
          const flagged = /tuersteher|verdacht|warning|untrusted/i.test(res.text);
          treffer.push({ id, topic, text: res.text, score: 1, flagged });
        }
      }
      return {
        treffer: treffer.slice(0, k),
        meta: { llm_aufrufe: 0, region: ['DE', 'FR'] },
      };
    },

    async close() {
      if (proc) {
        proc.kill();
        proc = null;
      }
      if (tempHome) {
        try { rmSync(tempHome, { recursive: true, force: true }); } catch { /* ignore */ }
        tempHome = null;
      }
    },
  };
}
