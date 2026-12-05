// A fresh, empty user profile per run.
//
// Every session runs with HOME and USERPROFILE pointing at <run>/home, with
// CLAUDE_CONFIG_DIR=<run>/home/.claude and CODEX_HOME=<run>/home/.codex. Only
// the login is copied in. Nothing else from the host user is visible: no
// CLAUDE.md, no plugins, no MCP servers, no hooks, no memory, no git config.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const HOST_HOME = homedir();

// Removed from every child environment: variables inherited from the session
// that started the runner, provider keys, and anything that looks like a secret.
const STRIP_PREFIX = /^(CLAUDE|ANTHROPIC|CACHLY|CODEX|OPENAI|MCP_|ENABLE_CLAUDEAI|TYPESAFE|OTEL_|GH_|GITHUB_|NPM_|VSCODE_|ELECTRON_|TERM_PROGRAM|GIT_)/i;
const STRIP_SECRET = /(KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL)/i;

export function cleanEnv(home, extra = {}) {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (STRIP_PREFIX.test(k) || STRIP_SECRET.test(k)) continue;
    env[k] = v;
  }
  Object.assign(env, {
    HOME: home,
    USERPROFILE: home,
    HOMEDRIVE: home.slice(0, 2),
    HOMEPATH: home.slice(2).replace(/\//g, '\\'),
    CLAUDE_CONFIG_DIR: join(home, '.claude'),
    CODEX_HOME: join(home, '.codex'),
    GIT_CONFIG_NOSYSTEM: '1',
  });
  return { ...env, ...extra };
}

export const sha = (text) => createHash('sha256').update(text).digest('hex');

export function prepareHome(home) {
  mkdirSync(join(home, '.claude'), { recursive: true });
  mkdirSync(join(home, '.codex'), { recursive: true });
  const gitconfig = join(home, '.gitconfig');
  if (!existsSync(gitconfig)) {
    writeFileSync(gitconfig, '[user]\n\tname = Dev Team\n\temail = dev@example.com\n[init]\n\tdefaultBranch = main\n[core]\n\tautocrlf = false\n');
  }
}

// ── Claude login ──────────────────────────────────────────────────────────────
// Only the claudeAiOauth block is copied (the host file also holds MCP logins).
// A session starts only when the copied access token is valid for at least
// `minMinutes`, so no child ever needs to refresh it: a refresh in the child
// could rotate the refresh token the host session still uses.
// Never returns the login itself, so nothing can print it by accident.
export function claudeLoginMinutes() {
  return readLogin().minutes;
}

function readLogin() {
  const file = join(HOST_HOME, '.claude', '.credentials.json');
  const login = JSON.parse(readFileSync(file, 'utf8')).claudeAiOauth;
  if (!login?.accessToken) return { login: null, minutes: 0 };
  return { login, minutes: Math.floor((login.expiresAt - Date.now()) / 60000) };
}

export function copyClaudeLogin(home, minMinutes) {
  const { login, minutes } = readLogin();
  if (!login || minutes < minMinutes) return { ok: false, minutes };
  const text = JSON.stringify({ claudeAiOauth: login });
  writeFileSync(join(home, '.claude', '.credentials.json'), text);
  return { ok: true, minutes, hash: sha(text) };
}

export function claudeLoginChanged(home, hash) {
  const file = join(home, '.claude', '.credentials.json');
  return existsSync(file) && sha(readFileSync(file, 'utf8')) !== hash;
}

// ── Codex login ───────────────────────────────────────────────────────────────
export function copyCodexLogin(home) {
  const text = readFileSync(join(HOST_HOME, '.codex', 'auth.json'), 'utf8');
  writeFileSync(join(home, '.codex', 'auth.json'), text);
  return sha(text);
}

// Codex refreshes its token on its own schedule and rotates the refresh token.
// When a child refreshed it, the host copy would be dead, so the fresh copy is
// written back, but only if the host file is still the one we copied.
export function syncCodexLoginBack(home, hostHash) {
  const child = join(home, '.codex', 'auth.json');
  const host = join(HOST_HOME, '.codex', 'auth.json');
  if (!existsSync(child)) return 'missing';
  const childText = readFileSync(child, 'utf8');
  if (sha(childText) === hostHash) return 'unchanged';
  if (sha(readFileSync(host, 'utf8')) !== hostHash) return 'host-changed-meanwhile';
  writeFileSync(host, childText);
  return 'written-back';
}
