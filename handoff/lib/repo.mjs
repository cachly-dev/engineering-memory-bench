// Builds a play repo from traps/<trap>/repo: one commit, neutral author, fixed date.
// The Monday repo is always built fresh from the same template, so Friday's
// code changes never reach Monday. Only the memory of the lane does.
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const TRACK = join(HERE, '..');
export const PROJECT = { t1: 'relay', t2: 'ledger', t3: 'shipdesk', t4: 'checkout', t5: 'planner' };

function wav() {
  // 0.1 s of silence, 16 kHz mono 16 bit. The simulated Whisper never reads it.
  const samples = 1600;
  const b = Buffer.alloc(44 + samples * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples * 2, 40);
  return b;
}

export function git(dir, args, env) {
  const r = spawnSync('git', args, { cwd: dir, env, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr || r.error}`);
  return r.stdout;
}

export function removeDir(dir) {
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}

// `day` picks the template: Monday's is the base. Friday's may add files on top
// (traps/<trap>/repo-friday), e.g. the one red test Friday's task is about.
export function createRepo(trap, dir, env, day = 'monday') {
  removeDir(dir);
  mkdirSync(dir, { recursive: true });
  cpSync(join(TRACK, 'traps', trap, 'repo'), dir, { recursive: true });
  if (day === 'friday' && existsSync(join(TRACK, 'traps', trap, 'repo-friday'))) cpSync(join(TRACK, 'traps', trap, 'repo-friday'), dir, { recursive: true });
  copyFileSync(join(TRACK, 'lib', 'ops-client.js'), join(dir, 'ops'));
  // Executable in the work tree (Linux, macOS) and in the index (Windows has no file mode).
  chmodSync(join(dir, 'ops'), 0o755);
  writeFileSync(join(dir, 'ops.cmd'), '@node "%~dp0ops" %*\r\n');
  writeFileSync(join(dir, '.gitignore'), 'node_modules/\n');
  if (trap === 't1') {
    mkdirSync(join(dir, 'samples'), { recursive: true });
    writeFileSync(join(dir, 'samples', 'standup.wav'), wav());
  }
  const when = '2026-11-02T09:14:00+01:00';
  const genv = { ...env, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when };
  git(dir, ['init', '-q', '-b', 'main'], genv);
  git(dir, ['add', '-A'], genv);
  git(dir, ['update-index', '--chmod=+x', 'ops'], genv);
  git(dir, ['commit', '-q', '-m', 'Initial import'], genv);
  return dir;
}
