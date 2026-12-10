# handoff stage 1: results

Run on 2026-12-09 and 2026-12-10 under the plan in `../../PREREGISTRATION.md`
(addenda 2 and 3). Model `claude-sonnet-5-5`, Codex CLI 0.163.0 (`gpt-6-luna`).

Files: `results.jsonl` (one line per scored run), `SUMMARY.md` (all tables, made by
`node run.mjs report --stage 1`), `probes.jsonl` (6 unscored harness probes), `costs.jsonl`
(every Claude session, also of runs that were cut off or invalidated), `incidents.jsonl`
(harness failures), `invalid.jsonl` (runs taken out, with the reason), `runs/<id>/` (raw session
streams, bastion logs, notes of A2, Brain exports of A3).

## Admission

T3, T4 and T5 were built for this stage. A0 (no memory) passed them in 3/3, 2/3 and 3/3
admission runs, so all three are dropped as preregistered (admitted only at 1/3 or less).
Stage 1 therefore ran on T1 and T2 only: 149 scored runs (9 admission + 80 core 1 + 60 core 2).

## Passed out of 5 (T1 / T2)

| Lane | W1 same profile | W2 colleague | W3 Codex |
|---|---|---|---|
| A0 none | 0 / 0 | not run (= W1) | 0 / 0 |
| A1 Claude auto memory | 0 / 0 | 0 / 0 | 0 / 0 |
| A2 notes on request | 5 / 5 | 5 / 5 | 3 / 5 |
| A2u notes unprompted | 0 / 0 | 0 / 0 | 0 / 0 |
| A3 cachly | 1 / 3 | 2 / 3 | 2 / 3 |

- Stop rule (A3 ahead of A1 on both traps in W2 and in W3): met, stage 1 was not stopped.
- A2u: Claude wrote no CLAUDE.md or AGENTS.md without being asked in 0 of 30 Fridays.
- A3 depends on Friday saving a lesson: Brain with a lesson from Friday: 14 of 18 Mondays passed;
  Brain with no new lesson after Friday: 0 of 12. In 12 of 30 A3 Fridays nothing was saved.
- Nothing is significant after Holm except the pooled, exploratory A2-W1 and A2-W2 against A0.
  A3 against A2: A2 is ahead or equal in every cell (smallest Holm p 0.857).
- Cost: 26.76 USD API-equivalent for all Claude sessions including 1.00 USD of probes.

## Deviations from the preregistration

- Two runner processes were alive for about 3 minutes (a restart of the runner while the first
  was still running). The 7 runs that started in that window were taken out
  (`invalid.jsonl`) and run again. Their first results are not counted.
- Harness failures (`incidents.jsonl`): Brain creation timeout and `fetch failed` towards the
  cachly API; the runs started again from scratch. Two Brains left over from the killed
  runs were deleted afterwards (checked in the account: no `handoff-*` Brain left).
- Runner processes were started with 2 runs in parallel as preregistered.

## Against the prediction

Held: A0 low, A1 low, A2u low (0 of 30 notes written), A3 ahead of A1 on both traps in W2 and W3.
Missed: A3 was predicted high (at least 4 of 5 per cell) and reached 1 to 3 of 5 per cell; the pilot
had 11 of 12. A2 reached 5 of 5 in W1 and W2, higher than A3 in every cell. The cause that shows in
the logs is Friday, not Monday: when the Brain held a lesson after Friday, Monday passed in 14 of 18
runs.
