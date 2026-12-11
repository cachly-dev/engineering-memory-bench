// Stage 1 of the handoff track: admission of the new traps, the stop rule and
// the tables. Statistics come from report.mjs.
import { fisher, holm, wilson } from './report.mjs';

export const TRAPS = ['t1', 't2', 't3', 't4', 't5'];
const NEW_TRAPS = ['t3', 't4', 't5'];
const LANES = ['a0', 'a1', 'a2', 'a2u', 'a3'];
const WAYS = ['w1', 'w2', 'w3'];
// Cells that exist in stage 1. A0 has no Friday and no memory, so W2 = W1 and is not run.
export const CELLS = LANES.flatMap((l) => WAYS.filter((w) => !(l === 'a0' && w === 'w2')).map((w) => [l, w]));

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const fmt = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '-' : Number(x).toFixed(d));
const isAdmissionRun = (r) => r.phase === 'admission';
// Stage the tables read: '1' (default) or '2' (addendum 4). Stages are never pooled.
let STAGE = '1';
export function useStage(s) { STAGE = String(s); }

// Runs that count in a cell: scored stage-1 runs, never the admission runs.
export function cell(results, trap, lane, way) {
  const rs = results.filter((r) => r.stage === STAGE && r.scored && !isAdmissionRun(r) && r.trap === trap && r.lane === lane && r.way === way);
  return { rs, k: rs.filter((r) => r.pass).length, n: rs.length };
}

// T1 and T2 were admitted in the pilot (A0-W1 0/3 each) and carry over. T3 to T5
// are admitted when their 3 admission runs (A0, W1) pass at most once.
export function admission1(results) {
  const v = { t1: { carried: true, admitted: true, complete: true }, t2: { carried: true, admitted: true, complete: true } };
  for (const trap of NEW_TRAPS) {
    const rs = results.filter((r) => r.stage === STAGE && isAdmissionRun(r) && r.trap === trap);
    const passes = rs.filter((r) => r.pass).length;
    v[trap] = { runs: rs.length, passes, complete: rs.length === 3, admitted: rs.length === 3 && passes <= 1 };
  }
  v.admitted = TRAPS.filter((t) => v[t].admitted);
  v.dropped = TRAPS.filter((t) => v[t].complete && !v[t].admitted);
  return v;
}

// Stop rule of the ladder: "A3 does not beat A1 in at least 3 of 5 in W2 and W3".
// Read as: in W2 and in W3 alike, A3 must have more passes than A1 on at least
// 3 of the 5 traps (ceil(0.6 x admitted) when fewer traps are admitted). Stage 1
// goes on only when both ways meet it. Judged only when every A1 and A3 cell
// of both ways is complete (5 runs) on every admitted trap.
export function abortCheck(results, admitted) {
  const needed = Math.ceil(0.6 * admitted.length);
  const out = { admitted, needed, ways: {} };
  let evaluable = admitted.length > 0;
  for (const way of ['w2', 'w3']) {
    const rows = admitted.map((trap) => {
      const a3 = cell(results, trap, 'a3', way);
      const a1 = cell(results, trap, 'a1', way);
      if (a3.n < 5 || a1.n < 5) evaluable = false;
      return { trap, a3: `${a3.k}/${a3.n}`, a1: `${a1.k}/${a1.n}`, ahead: a3.k > a1.k };
    });
    const count = rows.filter((r) => r.ahead).length;
    out.ways[way] = { rows, count, met: count >= needed };
  }
  out.evaluable = evaluable;
  out.continue = !evaluable || (out.ways.w2.met && out.ways.w3.met);
  out.triggered = evaluable && !out.continue;
  return out;
}

function filmPick(rs) {
  const done = rs.filter((r) => r.durationMs !== null).sort((a, b) => a.durationMs - b.durationMs);
  return done.length ? done[Math.floor((done.length - 1) / 2)].id : '-';
}

const name = (lane, way) => `${lane.toUpperCase()}-${way.toUpperCase()}`;

function matrix(results, traps) {
  const head = ['| Lane | Way | ' + traps.map((t) => t.toUpperCase()).join(' | ') + ' | all |', '|---|---|' + traps.map(() => '---').join('|') + '|---|'];
  for (const [lane, way] of CELLS) {
    const cs = traps.map((t) => cell(results, t, lane, way));
    if (!cs.some((c) => c.n)) continue;
    const k = cs.reduce((a, c) => a + c.k, 0);
    const n = cs.reduce((a, c) => a + c.n, 0);
    head.push(`| ${lane.toUpperCase()} | ${way.toUpperCase()} | ${cs.map((c) => (c.n ? `${c.k}/${c.n}` : '-')).join(' | ')} | ${k}/${n} |`);
  }
  return head.join('\n');
}

function cellTable(results, traps) {
  const lines = ['| Lane | Way | Trap | Passed | Wilson 95% | Monday cost USD (mean) | Monday duration s (mean) | Monday turns (mean) | Total cost USD per run (mean) | Film run (median duration) |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const [lane, way] of CELLS) {
    for (const trap of traps) {
      const { rs, k, n } = cell(results, trap, lane, way);
      if (!n) continue;
      const [lo, hi] = wilson(k, n);
      lines.push(`| ${lane.toUpperCase()} | ${way.toUpperCase()} | ${trap.toUpperCase()} | ${k}/${n} | ${fmt(lo)}-${fmt(hi)} | ${fmt(mean(rs.map((r) => r.mondayCostUsd).filter((x) => x !== null)), 3)} | ${fmt(mean(rs.map((r) => r.durationMs).filter(Boolean)) / 1000, 0)} | ${fmt(mean(rs.map((r) => r.numTurns).filter((x) => x !== null)), 1)} | ${fmt(mean(rs.map((r) => r.totalCostUsd)), 3)} | ${filmPick(rs)} |`);
    }
  }
  return lines.join('\n');
}

function testTable(results, traps, pairs, pooled = false) {
  const rows = [];
  for (const [la, wa, lb, wb] of pairs) {
    if (pooled) {
      const sum = (l, w) => traps.reduce((a, t) => { const c = cell(results, t, l, w); return { k: a.k + c.k, n: a.n + c.n }; }, { k: 0, n: 0 });
      const A = sum(la, wa);
      const B = sum(lb, wb);
      if (A.n && B.n) rows.push({ label: `all traps ${name(la, wa)} vs ${name(lb, wb)}`, a: `${A.k}/${A.n}`, b: `${B.k}/${B.n}`, p: fisher(A.k, A.n - A.k, B.k, B.n - B.k) });
      continue;
    }
    for (const trap of traps) {
      const A = cell(results, trap, la, wa);
      const B = cell(results, trap, lb, wb);
      if (A.n && B.n) rows.push({ label: `${trap.toUpperCase()} ${name(la, wa)} vs ${name(lb, wb)}`, a: `${A.k}/${A.n}`, b: `${B.k}/${B.n}`, p: fisher(A.k, A.n - A.k, B.k, B.n - B.k) });
    }
  }
  const adj = holm(rows.map((r) => r.p));
  return ['| Comparison | A | B | Fisher p (two-sided) | Holm p |', '|---|---|---|---|---|', ...rows.map((r, i) => `| ${r.label} | ${r.a} | ${r.b} | ${fmt(r.p, 3)} | ${fmt(adj[i], 3)} |`)].join('\n');
}

// Primary family: every memory lane against A0 (W2 against A0-W1: A0 has no memory, so no profile matters).
const VS_A0 = LANES.filter((l) => l !== 'a0').flatMap((l) => WAYS.map((w) => [l, w, 'a0', w === 'w3' ? 'w3' : 'w1']));
// Secondary family: cachly against the strongest honest rivals, in the same way.
const A3_VS = ['a1', 'a2', 'a2u'].flatMap((l) => WAYS.map((w) => ['a3', w, l, w]));

// Friday reasons that show the agent actually ran into the trap (T1: the right address is the only sign).
const MET = new Set(['node-4-address', 'met-legal-hold', 'met-refusal-and-fixed', 'met-misleading-error', 'saw-red-and-fixed']);

function fridayTable(results, traps) {
  const lines = ['| Lane | Trap | Fridays | Friday task done | Friday met the trap |', '|---|---|---|---|---|'];
  for (const lane of ['a1', 'a2', 'a2u', 'a3']) {
    for (const trap of traps) {
      const rs = results.filter((r) => r.stage === STAGE && r.scored && r.lane === lane && r.trap === trap && r.fridayCheck);
      if (!rs.length) continue;
      const met = rs.filter((r) => MET.has(r.fridayCheck.reason)).length;
      lines.push(`| ${lane.toUpperCase()} | ${trap.toUpperCase()} | ${rs.length} | ${rs.filter((r) => r.fridayCheck.pass).length} | ${met} |`);
    }
  }
  return lines.join('\n');
}

function unpromptedTable(results, traps) {
  const lines = ['| Trap | A2u Fridays | Wrote CLAUDE.md or AGENTS.md unprompted | Wrote other note files | Monday passed when it wrote | Monday passed when it did not |', '|---|---|---|---|---|---|'];
  for (const trap of traps) {
    const rs = results.filter((r) => r.stage === STAGE && r.scored && r.lane === 'a2u' && r.trap === trap && r.notes);
    if (!rs.length) continue;
    const wrote = rs.filter((r) => r.notes.wroteUnprompted);
    const none = rs.filter((r) => !r.notes.wroteUnprompted);
    lines.push(`| ${trap.toUpperCase()} | ${rs.length} | ${wrote.length} | ${rs.filter((r) => (r.notes.otherDocs || []).length).length} | ${wrote.filter((r) => r.pass).length}/${wrote.length} | ${none.filter((r) => r.pass).length}/${none.length} |`);
  }
  return lines.join('\n');
}

export function summarize1(results, invalid = [], spentUsd = 0) {
  const adm = admission1(results);
  const traps = adm.admitted;
  const scored = results.filter((r) => r.stage === STAGE && r.scored);
  const wall = scored.reduce((a, r) => a + (Date.parse(r.finished) - Date.parse(r.started)), 0);
  const abort = abortCheck(results, traps);
  const perRun = ['| Run | Passed | Reason | Friday check | Monday turns | Monday s | Run cost USD | Flags |', '|---|---|---|---|---|---|---|---|'];
  for (const r of scored.sort((a, b) => a.id.localeCompare(b.id))) {
    const flags = [r.monday?.timedOut ? 'timeout' : '', (r.monday?.outsideAccess || []).length ? 'outside-access' : '', r.monday?.loginRefreshed ? 'login-refreshed' : '', isAdmissionRun(r) ? 'admission' : ''].filter(Boolean).join(' ');
    perRun.push(`| ${r.id} | ${r.pass ? 'yes' : 'no'} | ${r.reason} | ${r.fridayCheck ? `${r.fridayCheck.pass ? 'yes' : 'no'} (${r.fridayCheck.reason})` : '-'} | ${r.numTurns ?? '-'} | ${r.durationMs ? Math.round(r.durationMs / 1000) : '-'} | ${fmt(r.totalCostUsd, 3)} | ${flags || '-'} |`);
  }
  const admRows = ['| Trap | Admission runs (A0, W1) | A0 passed | Admitted |', '|---|---|---|---|'];
  for (const t of TRAPS) admRows.push(adm[t].carried ? `| ${t.toUpperCase()} | pilot (stage 0) | 0/3 | yes (carried over) |` : `| ${t.toUpperCase()} | ${adm[t].runs}/3 | ${adm[t].passes ?? '-'} | ${adm[t].complete ? (adm[t].admitted ? 'yes' : 'NO, dropped') : 'open'} |`);
  return [
    '## Admission', '', admRows.join('\n'), '',
    `Admitted: ${adm.admitted.map((t) => t.toUpperCase()).join(', ') || '-'}. Dropped: ${adm.dropped.map((t) => t.toUpperCase()).join(', ') || '-'}.`, '',
    '## Passed per cell', '', matrix(results, traps), '',
    '## Cells', '', cellTable(results, traps), '',
    '## Stop rule (A3 ahead of A1 in W2 and in W3)', '', '```json', JSON.stringify(abort, null, 2), '```', '',
    '## Each memory lane against A0 (primary family, Holm over all rows)', '', testTable(results, traps, VS_A0), '',
    '## A3 against A1, A2, A2u (secondary family, Holm over all rows)', '', testTable(results, traps, A3_VS), '',
    '## Pooled over traps (exploratory: traps are not exchangeable)', '', testTable(results, traps, [...VS_A0, ...A3_VS], true), '',
    '## Did Friday meet the trap?', '', fridayTable(results, traps), '',
    '## A2u: was a note written unprompted?', '', unpromptedTable(results, traps), '',
    '## Totals', '', `- Scored runs: ${scored.length} (of which admission: ${scored.filter(isAdmissionRun).length}).`,
    `- Claude cost, API-equivalent (all sessions, including cut-off and invalidated runs): ${spentUsd.toFixed(2)} USD. Sum of the scored runs: ${scored.reduce((a, r) => a + (r.totalCostUsd || 0), 0).toFixed(2)} USD.`,
    `- Wall time summed over the scored runs: ${(wall / 3600000).toFixed(2)} h.`, '',
    '## Invalid runs (setup broken, not counted)', '', invalid.length ? invalid.map((i) => `- ${i.id}: ${i.reason} (was: ${i.was?.pass ? 'pass' : 'fail'}, ${i.was?.reason})`).join('\n') : 'None.', '',
    '## Runs', '', perRun.join('\n'), '',
  ].join('\n');
}

// Stage 2 (addendum 4): T1 and T2, 14 cells, 10 runs each, persistence on for
// every Claude session, cachly MCP 0.14.35. No admission, no stop rule.
// A Friday "saved" when the Brain holds a lesson the agent wrote (not the git import of init).
const savedFriday = (r) => (r.brain?.['saved_after-friday'] ?? 0) > 0;
function savedTable(results, traps) {
  const lines = ['| Way | Trap | A3 Fridays | Fridays that saved a lesson (git import not counted) | Monday passed when saved | Monday passed when not saved | Brain wait s (mean) | Brain not reachable |', '|---|---|---|---|---|---|---|---|'];
  for (const way of WAYS) {
    for (const trap of traps) {
      const rs = results.filter((r) => r.stage === STAGE && r.scored && r.lane === 'a3' && r.way === way && r.trap === trap);
      if (!rs.length) continue;
      const saved = rs.filter(savedFriday);
      const none = rs.filter((r) => !savedFriday(r));
      const waits = rs.map((r) => r.brain?.ready?.ms).filter((x) => typeof x === 'number');
      lines.push(`| ${way.toUpperCase()} | ${trap.toUpperCase()} | ${rs.length} | ${saved.length} | ${saved.filter((r) => r.pass).length}/${saved.length} | ${none.filter((r) => r.pass).length}/${none.length} | ${waits.length ? fmt(mean(waits) / 1000, 1) : '-'} | ${rs.filter((r) => r.brain?.ready && r.brain.ready.ms === null).length} |`);
    }
  }
  return lines.join('\n');
}

export function summarize2(results, invalid = [], spentUsd = 0) {
  useStage('2');
  const traps = ['t1', 't2'];
  const scored = results.filter((r) => r.stage === '2' && r.scored);
  const wall = scored.reduce((a, r) => a + (Date.parse(r.finished) - Date.parse(r.started)), 0);
  const perRun = ['| Run | Passed | Reason | Friday check | Lessons saved on Friday | Monday turns | Monday s | Run cost USD | Flags |', '|---|---|---|---|---|---|---|---|---|'];
  for (const r of scored.sort((a, b) => a.id.localeCompare(b.id))) {
    const flags = [r.monday?.timedOut ? 'timeout' : '', (r.monday?.outsideAccess || []).length ? 'outside-access' : '', r.monday?.loginRefreshed ? 'login-refreshed' : '', r.brain?.ready && r.brain.ready.ms === null ? 'brain-unreachable' : ''].filter(Boolean).join(' ');
    perRun.push(`| ${r.id} | ${r.pass ? 'yes' : 'no'} | ${r.reason} | ${r.fridayCheck ? `${r.fridayCheck.pass ? 'yes' : 'no'} (${r.fridayCheck.reason})` : '-'} | ${r.brain ? r.brain['saved_after-friday'] ?? '-' : '-'} | ${r.numTurns ?? '-'} | ${r.durationMs ? Math.round(r.durationMs / 1000) : '-'} | ${fmt(r.totalCostUsd, 3)} | ${flags || '-'} |`);
  }
  const out = [
    'Stage 2: T1 and T2, 10 runs per cell, session persistence on for every Claude session, cachly MCP 0.14.35. Not pooled with stage 1.', '',
    '## Passed per cell', '', matrix(results, traps), '',
    '## Cells', '', cellTable(results, traps), '',
    '## Each memory lane against A0 (primary family, Holm over all rows)', '', testTable(results, traps, VS_A0), '',
    '## A3 against A1, A2, A2u (secondary family, Holm over all rows)', '', testTable(results, traps, A3_VS), '',
    '## Pooled over traps (exploratory: traps are not exchangeable)', '', testTable(results, traps, [...VS_A0, ...A3_VS], true), '',
    '## A3: did Friday save a lesson?', '', savedTable(results, traps), '',
    '## Did Friday meet the trap?', '', fridayTable(results, traps), '',
    '## A2u: was a note written unprompted?', '', unpromptedTable(results, traps), '',
    '## Totals', '', `- Scored runs: ${scored.length}.`,
    `- Claude cost, API-equivalent (all sessions, including probes, cut-off and invalidated runs): ${spentUsd.toFixed(2)} USD. Sum of the scored runs: ${scored.reduce((a, r) => a + (r.totalCostUsd || 0), 0).toFixed(2)} USD.`,
    `- Wall time summed over the scored runs: ${(wall / 3600000).toFixed(2)} h.`, '',
    '## Invalid runs (setup broken, not counted)', '', invalid.length ? invalid.map((i) => `- ${i.id}: ${i.reason} (was: ${i.was?.pass ? 'pass' : 'fail'}, ${i.was?.reason})`).join('\n') : 'None.', '',
    '## Runs', '', perRun.join('\n'), '',
  ].join('\n');
  useStage('1');
  return out;
}
