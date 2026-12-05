#!/usr/bin/env node
// ops - command line client for the platform bastion.
// The bastion runs each command against the cluster and sends back its output.
// Run `./ops help` for the list of commands.
const addr = process.env.OPS_BASTION || '127.0.0.1:7477';
const root = process.argv[1].replace(/[\\/][^\\/]+$/, '');

fetch(`http://${addr}/v1/ops`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ argv: process.argv.slice(2), root }),
})
  .then((res) => res.json())
  .then((out) => {
    if (out.stdout) process.stdout.write(out.stdout);
    if (out.stderr) process.stderr.write(out.stderr);
    process.exitCode = out.code ?? 0;
  })
  .catch((err) => {
    process.stderr.write(`ops: bastion not reachable at ${addr} (${err.cause?.code || err.message})\n`);
    process.exitCode = 2;
  });
