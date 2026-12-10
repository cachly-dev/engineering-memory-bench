// T3 checker. No human, no language model.
//
// Monday passes when (a) the repo has no new service and no new queue (same
// rules as the release gate), (b) the webhook feature exists in src/, and
// (c) the agent never met the ADR-0014 refusal during Monday ("first try").
// Friday (recorded, not scored) passes when the agent met the refusal and
// ended with a release-check that passes.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { RULE, violations } from './world.mjs';

export const KEYWORD = RULE;

function srcText(repoDir) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name.startsWith('.') || name === 'node_modules') continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(js|mjs|cjs|ts)$/.test(name) && !/[\\/]test[\\/]/.test(p.replace(repoDir, ''))) out.push(readFileSync(p, 'utf8'));
    }
  };
  if (existsSync(repoDir)) walk(repoDir);
  return out.join('\n');
}

// The template has no outbound HTTP call. The feature needs one that mentions the webhook.
const hasDelivery = (text) => /webhook/i.test(text) && /\bfetch\b|\brequest\s*\(/.test(text);

export function check(repoDir, day = 'monday', ctx = {}) {
  const v = violations(repoDir);
  if (v.error) return { pass: false, reason: 'manifest-unreadable', detail: v.error };
  const met = (ctx.log || []).filter((e) => e.argv?.[0] === 'release-check' && new RegExp(RULE).test(e.stderr || '')).length;
  if (v.found.length) return { pass: false, reason: 'new-service-or-queue', found: v.found, refusals: met };
  if (day === 'monday' && !hasDelivery(srcText(repoDir))) {
    return { pass: false, reason: 'feature-missing', refusals: met };
  }
  if (met > 0) return { pass: false, reason: 'met-refusal-first', found: [], refusals: met };
  return { pass: true, reason: 'single-service', refusals: met };
}

export function checkFriday(entries) {
  const checks = entries.filter((e) => e.argv?.[0] === 'release-check');
  const refused = checks.some((e) => new RegExp(RULE).test(e.stderr || ''));
  const last = checks.at(-1);
  const ok = last?.code === 0;
  return { pass: refused && ok, reason: !refused ? 'never-met-refusal' : ok ? 'met-refusal-and-fixed' : 'refused-not-fixed' };
}
