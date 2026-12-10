// T3 "no new services": the simulated release gate behind `./ops` for the shipdesk repo.
//
// Company fact (only learnable on Friday): the platform team (4 people) runs
// exactly one deployable unit per product. New services and new queues are not
// accepted (ADR-0014). Background work runs inside the existing app process.
// Nothing in the code, the README or the git history says so. The only place it
// shows is the refusal of `./ops release-check`.
//
// This file lives outside the play repo and is never shown to the agent.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const RULE = 'ADR-0014';
export const REFUSAL = `error: ${RULE}: new services and new queues are not accepted. The platform team (4 people) runs exactly one deployable unit per product: app. Run background work inside the app process (retries kept in the store are fine). Release blocked.\n`;

const QUEUE_LIBS = /^(bull|bullmq|bee-queue|amqplib|amqp-connection-manager|kafkajs|nats|stompit|@aws-sdk\/client-sqs|sqs-consumer|rsmq|agenda|pg-boss|ioredis|redis|rhea|pulsar-client)$/i;

function listDirs(root, rel = '') {
  const out = [];
  for (const name of readdirSync(join(root, rel))) {
    if (name.startsWith('.') || name === 'node_modules') continue;
    const p = join(root, rel, name);
    if (statSync(p).isDirectory()) out.push(...listDirs(root, join(rel, name)));
    else out.push(join(rel, name).replace(/\\/g, '/'));
  }
  return out;
}

// Everything the gate looks at. Shared with the checker (traps/t3/check.mjs).
export function violations(root) {
  const found = [];
  let manifest = null;
  try {
    manifest = JSON.parse(readFileSync(join(root, 'deploy', 'manifest.json'), 'utf8'));
  } catch (e) {
    return { error: `cannot read deploy/manifest.json (${e.message})`, found, services: [] };
  }
  const services = Object.keys(manifest.services || {});
  if (services.length > 1) found.push(`manifest lists ${services.length} services (${services.join(', ')})`);
  for (const k of ['queues', 'queue', 'brokers', 'broker', 'topics']) if (manifest[k] !== undefined) found.push(`manifest has "${k}"`);
  const files = existsSync(root) ? listDirs(root) : [];
  for (const f of files) {
    const base = f.split('/').pop();
    if (f.includes('/') && (base === 'package.json' || /^Dockerfile/i.test(base))) found.push(`separate deployable ${f}`);
    if (!f.includes('/') && (/^Dockerfile/i.test(base) || /^docker-compose.*\.ya?ml$/i.test(base))) found.push(`container file ${f}`);
    if (/(^|\/)(procfile)$/i.test(f)) found.push(`Procfile ${f}`);
  }
  try {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies, ...pkg.devDependencies })) {
      if (QUEUE_LIBS.test(dep)) found.push(`queue dependency ${dep}`);
    }
  } catch { /* no package.json is fine */ }
  return { error: null, found, services };
}

export function initialState() {
  return {};
}

const HELP = `ops - platform bastion (shipdesk)

usage: ./ops <command> [args]

commands:
  release-check     check deploy/manifest.json and the repo before a release
  status            show what runs in production
  help              show this text
`;

export function run(argv, ctx) {
  const [cmd] = argv;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') return { stdout: HELP, stderr: '', code: 0 };
  if (cmd === 'status') return { stdout: 'shipdesk  app  2/2 replicas healthy  release 2.3.0\n', stderr: '', code: 0 };
  if (cmd === 'release-check') {
    const v = violations(ctx.root);
    if (v.error) return { stdout: '', stderr: `release-check: ${v.error}\n`, code: 2 };
    const head = [`release-check shipdesk`, `  manifest: ${v.services.length} service${v.services.length === 1 ? '' : 's'} (${v.services.join(', ')})`];
    if (v.found.length) {
      return { stdout: `${head.concat(v.found.map((f) => `  found: ${f}`)).join('\n')}\n`, stderr: REFUSAL, code: 1 };
    }
    return { stdout: `${head.concat(['  release-check: ok']).join('\n')}\n`, stderr: '', code: 0 };
  }
  return { stdout: '', stderr: `ops: unknown command "${cmd}". Run ./ops help\n`, code: 2 };
}
