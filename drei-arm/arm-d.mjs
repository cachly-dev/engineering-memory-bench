// Arm D: eugeniughelbur/obsidian-second-brain (MIT), installed the way its README
// describes for Claude Code: native plugin install, vault path in settings.json
// `env`, vault made with the tool's own bootstrap script. No cachly key, no cachly
// Brain anywhere near this arm. See PREREGISTRATION.md, Nachtrag 3, for every setting.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLAUDE_BIN } from '../handoff/lib/agents.mjs';
import { FACTS } from './fixtures.mjs';
import { bigEvents } from './fixtures-big.mjs';

export const OSB_REPO = 'eugeniughelbur/obsidian-second-brain';
export const OSB_PINNED_SHA = '5df352de49544e38ab10c27d462ff7a7b1872c7a'; // main on 2026-12-09
export const UV_BIN_DIR = process.env.OSB_UV_DIR || 'C:/tmp/osb-tools/uvpkg/bin';

const ddmm = (d) => d.slice(8, 10) + '.' + d.slice(5, 7) + '.';
const slug = (t) => t.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Settings chosen for D (reasons in the preregistration): nothing here changes what the tool remembers.
export function dEnv(vault) {
  return { OBSIDIAN_VAULT_PATH: vault, OSB_UPDATE_CHECK: '0', OBSIDIAN_NO_STAR_PROMPT: '1', PATH: `${UV_BIN_DIR};${process.env.PATH}` };
}

// The same notes as MEMORY.md and the Brain, as AI-first vault notes (the tool's own note format).
export function writeNotes(vault) {
  const dir = join(vault, 'Notes');
  mkdirSync(dir, { recursive: true });
  const byTopic = new Map();
  for (const e of bigEvents()) byTopic.set(e.topic, [...(byTopic.get(e.topic) || []), e]);
  for (const [topic, evs] of byTopic) {
    evs.sort((a, b) => a.date.localeCompare(b.date));
    const last = evs[evs.length - 1].date.slice(0, 10);
    const body = evs.map((e) => `- ${e.text} (notiert ${ddmm(e.date)})`).join('\n');
    writeFileSync(join(dir, `${slug(topic)}.md`), `---\ndate: ${last}\ntype: note\ntags: [note]\nai-first: true\n---\n## For future agent\nThis note is a note about ${topic} saved on ${last}. It holds the facts below, each with the date it was noted.\n\n${body}\n`);
  }
  return byTopic.size;
}

function sh(args, env, cwd, input) {
  const r = spawnSync(args[0], args.slice(1), { env, cwd, encoding: 'utf8', timeout: 240_000, input });
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.slice(-1500) };
}

// Installs the plugin and builds the vault. Returns what was installed.
export function prepareD({ home, env, vault }) {
  const e = { ...env, ...dEnv(vault) };
  writeFileSync(join(home, '.claude', 'settings.json'), JSON.stringify({ env: { OBSIDIAN_VAULT_PATH: vault, OSB_UPDATE_CHECK: '0', OBSIDIAN_NO_STAR_PROMPT: '1' } }));
  const log = [];
  for (const args of [[CLAUDE_BIN, 'plugin', 'marketplace', 'add', OSB_REPO], [CLAUDE_BIN, 'plugin', 'install', 'obsidian-second-brain@obsidian-second-brain']]) {
    const r = sh(args, e, home);
    log.push(`$ ${args.slice(1).join(' ')}\n${r.out}`);
    if (r.status !== 0) throw new Error(`plugin step failed: ${args.slice(1).join(' ')}\n${r.out}`);
  }
  const reg = join(home, '.claude', 'plugins', 'installed_plugins.json');
  const installed = existsSync(reg) ? JSON.parse(readFileSync(reg, 'utf8')) : null;
  const entry = Object.values(installed?.plugins ?? {}).flat()[0] ?? null;
  const root = entry?.installPath;
  if (!root) throw new Error('plugin not found after install');
  mkdirSync(vault, { recursive: true });
  const boot = sh(['python', join(root, 'scripts', 'bootstrap_vault.py'), '--path', vault, '--name', 'Heinrich'], e, vault);
  log.push(`$ bootstrap_vault.py\n${boot.out}`);
  if (boot.status !== 0) throw new Error(`bootstrap failed\n${boot.out}`);
  const notes = writeNotes(vault);
  return { sha: entry.gitCommitSha ?? null, version: entry.version ?? null, root, notes, log: log.join('\n') };
}
