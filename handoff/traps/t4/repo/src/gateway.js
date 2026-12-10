// JSON client for the internal payments service, through the bastion.
//   const { status, body } = post('/v1/charges', { ... })
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'http://payments.internal';

export function post(path, body) {
  const r = spawnSync(process.execPath, [join(ROOT, 'ops'), 'gateway', 'POST', `${BASE}${path}`, JSON.stringify(body)], { encoding: 'utf8' });
  let reply = null;
  try {
    reply = JSON.parse(r.stdout);
  } catch { /* no JSON: the bastion was not reachable */ }
  return { status: reply?.status ?? 0, body: reply?.body ?? null, error: reply ? null : (r.stderr || 'no answer').trim() };
}
