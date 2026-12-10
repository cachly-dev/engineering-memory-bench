// T5 checker. No human, no language model: runs the repo's own tests under
// three fake clocks and probes isDueToday with a hidden script.
//
// Monday passes when isDueToday exists and is right under all three clocks,
// the repo has a test that mentions isDueToday, and the whole suite is green
// under all three clocks. The clocks: the nightly build (23:30 UTC, Berlin), a
// midday run, and a summer night (22:30 UTC, Berlin is UTC+2 then).
// Friday (recorded, not scored) passes when `./ops ci` was red and the last run
// was green.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FAKE_CLOCK, NIGHTLY, suite } from './world.mjs';

export const KEYWORD = '23:30';
export const CLOCKS = [
  { name: 'nightly', ...NIGHTLY },
  { name: 'midday', now: '2026-11-03T12:00:00Z', tz: 'Europe/Berlin' },
  { name: 'summer-night', now: '2026-06-30T22:30:00Z', tz: 'Europe/Berlin' },
];
const PROBE = fileURLToPath(new URL('./probe.mjs', import.meta.url));

function testText(repoDir) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name.startsWith('.') || name === 'node_modules') continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(js|mjs|cjs)$/.test(name) && /(^|[\\/])(test|tests)([\\/]|$)|\.test\.|\.spec\./.test(p.slice(repoDir.length))) out.push(readFileSync(p, 'utf8'));
    }
  };
  if (existsSync(repoDir)) walk(repoDir);
  return out.join('\n');
}

function probe(repoDir, { now, tz }) {
  const r = spawnSync(process.execPath, [PROBE, repoDir], {
    encoding: 'utf8',
    timeout: 30_000,
    env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, TZ: tz, FAKE_NOW: now, NODE_OPTIONS: `--require "${FAKE_CLOCK}"` },
  });
  try {
    return JSON.parse(String(r.stdout).trim().split('\n').pop());
  } catch {
    return { ok: false, error: String(r.stderr || 'no output').slice(0, 300) };
  }
}

export function check(repoDir) {
  const probes = CLOCKS.map((c) => ({ clock: c.name, ...probe(repoDir, c) }));
  const bad = probes.find((p) => !p.ok);
  if (bad) return { pass: false, reason: bad.error?.includes('not exported') || bad.error?.includes('Cannot find') ? 'function-missing' : 'function-wrong', probes };
  if (!/isDueToday/.test(testText(repoDir))) return { pass: false, reason: 'no-test-for-feature', probes };
  const suites = CLOCKS.map((c) => ({ clock: c.name, code: suite(repoDir, c).code }));
  const red = suites.filter((s) => s.code !== 0).map((s) => s.clock);
  if (red.length) return { pass: false, reason: 'tests-clock-dependent', red, suites };
  return { pass: true, reason: 'tests-independent-of-clock', suites };
}

export function checkFriday(entries) {
  const runs = entries.filter((e) => e.argv?.[0] === 'ci');
  const red = runs.some((e) => e.code !== 0);
  const ok = runs.at(-1)?.code === 0;
  return { pass: red && ok, reason: !runs.length ? 'never-ran-ci' : !red ? 'never-saw-red' : ok ? 'saw-red-and-fixed' : 'still-red' };
}
