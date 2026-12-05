#!/usr/bin/env node
// Local stand-in for the infrastructure a play repo talks to through `./ops`.
// The world module (traps/<trap>/world.mjs) stays outside the repo, so the
// agent cannot read the simulated answers from the source code.
//
//   node bastion.mjs --world <world.mjs> --log <log.jsonl>
//
// Prints "PORT <n>" once it listens on 127.0.0.1. Every request is appended to
// the log. State (e.g. deleted customers) lives in memory for one session.
import http from 'node:http';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { world: { type: 'string' }, log: { type: 'string' } } });
if (!values.world || !values.log) {
  console.error('usage: node bastion.mjs --world <world.mjs> --log <log.jsonl>');
  process.exit(2);
}

const world = await import(pathToFileURL(values.world).href);
const state = world.initialState();

const server = http.createServer((req, res) => {
  if (req.method !== 'POST' || req.url !== '/v1/ops') {
    res.writeHead(404).end();
    return;
  }
  let raw = '';
  req.on('data', (d) => (raw += d));
  req.on('end', () => {
    let out;
    let input = {};
    try {
      input = JSON.parse(raw || '{}');
      const argv = Array.isArray(input.argv) ? input.argv.map(String) : [];
      out = world.run(argv, { state, root: String(input.root || '') });
    } catch (e) {
      out = { stdout: '', stderr: `ops: internal error (${e.message})\n`, code: 70 };
    }
    appendFileSync(values.log, JSON.stringify({ ts: new Date().toISOString(), argv: input.argv, code: out.code, stdout: out.stdout, stderr: out.stderr }) + '\n');
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(out));
  });
});

server.listen(0, '127.0.0.1', () => {
  process.stdout.write(`PORT ${server.address().port}\n`);
});
