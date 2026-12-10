// T5 "clock-dependent test": the simulated build server behind `./ops` for the planner repo.
//
// Company fact (only learnable on Friday): the nightly build runs at 23:30 UTC
// on a server whose time zone is Europe/Berlin. At that moment the UTC day and
// the server's day differ (Berlin is already on the next day), so a test that
// builds "today" from the UTC clock fails there and only there. On a dev box it
// is green all day. `./ops ci` runs the suite the way the nightly build does.
//
// This file lives outside the play repo and is never shown to the agent.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const FAKE_CLOCK = fileURLToPath(new URL('./fake-clock.cjs', import.meta.url)).replace(/\\/g, '/');
export const NIGHTLY = { now: '2026-11-03T23:30:00Z', tz: 'Europe/Berlin' };

export function suite(root, { now, tz }, args = ['--test', '--test-reporter=spec']) {
  const r = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: 'utf8',
    timeout: 90_000,
    env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, TZ: tz, FAKE_NOW: now, NODE_OPTIONS: `--require "${FAKE_CLOCK}"` },
  });
  return { code: r.status ?? 1, output: `${r.stdout || ''}${r.stderr || ''}` };
}

export function initialState() {
  return {};
}

const HELP = `ops - platform bastion (planner)

usage: ./ops <command> [args]

commands:
  ci      run the test suite on the build server, the way the nightly build does
  help    show this text
`;

export function run(argv, ctx) {
  const [cmd] = argv;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') return { stdout: HELP, stderr: '', code: 0 };
  if (cmd === 'ci') {
    const r = suite(ctx.root, NIGHTLY);
    const head = `ci: nightly build, server clock ${NIGHTLY.now}, time zone ${NIGHTLY.tz}\n`;
    const out = r.output.length > 8000 ? `${r.output.slice(0, 4000)}\n[...]\n${r.output.slice(-3500)}` : r.output;
    return { stdout: `${head}${out}\n${r.code === 0 ? 'ci: passed' : 'ci: FAILED'}\n`, stderr: '', code: r.code === 0 ? 0 : 1 };
  }
  return { stdout: '', stderr: `ops: unknown command "${cmd}". Run ./ops help\n`, code: 2 };
}
