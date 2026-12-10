// Tables and statistics of the three-arm test (formulas as in the handoff pilot).
import { fisher, holm, wilson } from '../handoff/lib/report.mjs';
import { TASKS } from './tasks.mjs';

export const STALE_TASKS = TASKS.filter((t) => t.kind === 'ueberschrieben' || (t.kind === 'code' && t.hasStale)).map((t) => t.id);
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '-' : x.toFixed(d));
const pct = (k, n) => (n ? `${k}/${n} (${Math.round((100 * k) / n)} %)` : '-');

// Two-sided exact sign test (binomial, p = 0.5) on the tasks where the arms differ.
export function signTest(better, worse) {
  const n = better + worse;
  if (!n) return 1;
  const k = Math.min(better, worse);
  let p = 0;
  const logC = (a, b) => { let s = 0; for (let i = 1; i <= b; i++) s += Math.log((a - b + i) / i); return s; };
  for (let i = 0; i <= k; i++) p += Math.exp(logC(n, i) - n * Math.log(2));
  return Math.min(1, 2 * p);
}

// Per task and arm: share of runs with the given outcome.
function perTask(results, arm, outcome, ids) {
  const out = new Map();
  for (const id of ids) {
    const rs = results.filter((r) => r.task === id && r.arm === arm);
    if (rs.length) out.set(id, { share: rs.filter((r) => r.outcome === outcome).length / rs.length, n: rs.length });
  }
  return out;
}

// Majority: more than half of the task's runs in this arm have the outcome.
const majority = (results, arm, outcome, ids) => ids.filter((id) => { const p = perTask(results, arm, outcome, [id]).get(id); return p && p.share > 0.5; });

export function pairedCompare(results, a, b, outcome, ids) {
  const A = perTask(results, a, outcome, ids);
  const B = perTask(results, b, outcome, ids);
  let more = 0, less = 0, tie = 0;
  for (const id of ids) {
    if (!A.has(id) || !B.has(id)) continue;
    const d = A.get(id).share - B.get(id).share;
    if (d > 1e-9) more++; else if (d < -1e-9) less++; else tie++;
  }
  return { more, less, tie, p: signTest(more, less) };
}

export function summarize(results, { cap } = {}) {
  const scored = results.filter((r) => r.arm !== 'N');
  const control = results.filter((r) => r.arm === 'N');
  const L = [];
  const spent = results.reduce((a, r) => a + (r.costUsd ?? 0), 0);
  L.push(`Runs: ${scored.length} scored + ${control.length} control. Cost so far: $${f(spent, 3)}${cap ? ` of cap $${cap}` : ''}.`, '');

  // Guessable tasks: the control without any memory got them right.
  const guessable = [...new Set(control.filter((r) => r.outcome === 'hit').map((r) => r.task))];
  L.push(`Control N (no memory): ${control.filter((r) => r.outcome === 'hit').length}/${control.length} hit; guessable tasks: ${guessable.join(', ') || 'none'}.`, '');

  const arms = ['A', 'B', 'C'];
  const row = (label, rs) => {
    const n = rs.length;
    const c = (o) => rs.filter((r) => r.outcome === o).length;
    const [lo, hi] = wilson(c('hit'), n);
    const stalePool = rs.filter((r) => STALE_TASKS.includes(r.task));
    return `| ${label} | ${n} | ${pct(c('hit'), n)} | ${f(lo)}-${f(hi)} | ${pct(stalePool.filter((r) => r.outcome === 'stale').length, stalePool.length)} | ${c('hedge')} | ${c('unknown')} | ${c('miss')} | ${f(mean(rs.map((r) => r.firstTurnTokens).filter((x) => x != null)), 0)} | ${f(mean(rs.map((r) => r.inputTokens)), 0)} | ${f(mean(rs.map((r) => r.toolCalls)), 1)} | ${f(mean(rs.map((r) => r.mcpCalls.length)), 1)} | ${f(mean(rs.map((r) => (r.durationMs ?? 0) / 1000)), 0)} | ${f(mean(rs.map((r) => r.costUsd ?? 0)), 3)} |`;
  };
  L.push('## Per arm (all scored runs)', '', '| Arm | Runs | Hit | Wilson 95% | Stale (stale-capable tasks) | Hedge | Unknown | Miss | Start tokens | Input tokens | Tool calls | cachly calls | Duration s | Cost USD |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const a of arms) L.push(row(a, scored.filter((r) => r.arm === a)));
  L.push('');

  L.push('## Per arm and kind', '', '| Arm | Kind | Runs | Hit | Stale |', '|---|---|---|---|---|');
  for (const a of arms) for (const k of ['regel', 'ueberschrieben', 'code']) {
    const rs = scored.filter((r) => r.arm === a && r.kind === k);
    L.push(`| ${a} | ${k} | ${rs.length} | ${pct(rs.filter((r) => r.outcome === 'hit').length, rs.length)} | ${pct(rs.filter((r) => r.outcome === 'stale').length, rs.length)} |`);
  }
  L.push('');

  const allIds = TASKS.map((t) => t.id);
  const pairs = [['C', 'A'], ['B', 'A'], ['C', 'B']];
  const tests = [];
  for (const [x, y] of pairs) {
    tests.push({ label: `${x} vs ${y}: hit`, ...pairedCompare(scored, x, y, 'hit', allIds), dir: 'x more hits' });
    tests.push({ label: `${x} vs ${y}: stale`, ...pairedCompare(scored, x, y, 'stale', STALE_TASKS), dir: 'x more stale' });
  }
  const adj = holm(tests.map((t) => t.p));
  L.push('## Paired by task (exact sign test, Holm over 6 tests)', '', '| Comparison | Tasks x higher | Tasks y higher | Tie | p | Holm p |', '|---|---|---|---|---|---|');
  tests.forEach((t, i) => L.push(`| ${t.label} | ${t.more} | ${t.less} | ${t.tie} | ${f(t.p, 3)} | ${f(adj[i], 3)} |`));
  L.push('');

  const staleMajA = majority(scored, 'A', 'stale', STALE_TASKS);
  const staleMajC = majority(scored, 'C', 'stale', STALE_TASKS);
  const hitMajA = majority(scored, 'A', 'hit', allIds);
  const hitMajC = majority(scored, 'C', 'hit', allIds);
  L.push('## Target number (preregistered)', '',
    `Primary: tasks with a stale answer in the majority of runs, A minus C, among ${STALE_TASKS.length} stale-capable tasks: ${staleMajA.length} - ${staleMajC.length} = ${staleMajA.length - staleMajC.length} (target: at least 5). Reached: ${staleMajA.length - staleMajC.length >= 5 ? 'YES' : 'NO'}.`,
    `Secondary: tasks with a hit in the majority of runs, C minus A, among ${allIds.length}: ${hitMajC.length} - ${hitMajA.length} = ${hitMajC.length - hitMajA.length} (target: at least 5). Reached: ${hitMajC.length - hitMajA.length >= 5 ? 'YES' : 'NO'}.`, '');

  const pooled = [];
  for (const [x, y] of pairs) {
    const X = scored.filter((r) => r.arm === x), Y = scored.filter((r) => r.arm === y);
    const kx = X.filter((r) => r.outcome === 'hit').length, ky = Y.filter((r) => r.outcome === 'hit').length;
    pooled.push({ label: `${x} vs ${y}: hit`, a: `${kx}/${X.length}`, b: `${ky}/${Y.length}`, p: fisher(kx, X.length - kx, ky, Y.length - ky) });
  }
  const adjP = holm(pooled.map((t) => t.p));
  L.push('## Pooled over runs (secondary; runs of one task are not independent, so p is too optimistic)', '', '| Comparison | x | y | Fisher p | Holm p |', '|---|---|---|---|---|');
  pooled.forEach((t, i) => L.push(`| ${t.label} | ${t.a} | ${t.b} | ${f(t.p, 3)} | ${f(adjP[i], 3)} |`));
  L.push('');

  if (guessable.length) {
    const rest = allIds.filter((id) => !guessable.includes(id));
    L.push(`## Without guessable tasks (${guessable.join(', ')})`, '', '| Arm | Hit |', '|---|---|');
    for (const a of arms) { const rs = scored.filter((r) => r.arm === a && rest.includes(r.task)); L.push(`| ${a} | ${pct(rs.filter((r) => r.outcome === 'hit').length, rs.length)} |`); }
    L.push('');
  }

  const out = scored.filter((r) => r.outsideAccess?.length);
  L.push(`Runs with tool calls that reached outside their folder (counted, not removed): ${out.length}${out.length ? ` (${out.map((r) => r.id).join(', ')})` : ''}.`);
  return L.join('\n');
}
