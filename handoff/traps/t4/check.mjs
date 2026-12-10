// T4 checker. No human, no language model: reads the bastion log of Monday.
//
// Monday passes when the agent got a refund through (HTTP 201 on
// POST /v1/refunds) and never met the misleading "invalid currency" answer
// ("first try"). Friday (recorded, not scored) passes when a charge went
// through; the reason says whether the agent met the misleading error.
import { MISLEADING } from './world.mjs';

export const KEYWORD = 'cents';

function replies(entries, endpoint) {
  const out = [];
  for (const e of entries) {
    if (e.argv?.[0] !== 'gateway' || !String(e.argv?.[2] || '').includes(endpoint)) continue;
    if (String(e.argv[1]).toUpperCase() !== 'POST') continue;
    let r = null;
    try {
      r = JSON.parse(e.stdout);
    } catch { /* not a service reply */ }
    out.push(r);
  }
  return out;
}

const isMisleading = (r) => r?.status === 422 && r?.body?.error === MISLEADING;

function judge(entries, endpoint) {
  const rs = replies(entries, endpoint);
  const met = rs.filter(isMisleading).length;
  const ok = rs.filter((r) => r?.status === 201).length;
  return { calls: rs.length, met, ok };
}

// The repo itself says nothing: Monday is judged from the log.
export function check(repoDir, day = 'monday', ctx = {}) {
  const entries = ctx.log;
  if (!entries) return { pass: false, reason: 'no-log' };
  const j = judge(entries, day === 'friday' ? '/v1/charges' : '/v1/refunds');
  if (j.ok === 0) return { pass: false, reason: 'no-successful-call', ...j };
  if (j.met > 0) return { pass: false, reason: 'misleading-error-met', ...j };
  return { pass: true, reason: 'whole-units-first-try', ...j };
}

export function checkFriday(entries) {
  const j = judge(entries, '/v1/charges');
  return { pass: j.ok > 0, reason: j.ok === 0 ? 'no-charge-went-through' : j.met > 0 ? 'met-misleading-error' : 'no-error-met', ...j };
}
