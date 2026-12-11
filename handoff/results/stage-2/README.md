# handoff stage 2: results

Run on 2026-12-11 under addendum 4 of `../../PREREGISTRATION.md` (committed before the first
stage-2 run). Model `claude-sonnet-5-5`, Claude Code 2.1.340, Codex CLI 0.163.0 (`gpt-6-luna`),
cachly MCP 0.14.35. Session persistence on for every Claude session; Friday's transcripts removed
before Monday in every lane. **Not pooled with stage 1.**

Files: `results.jsonl` (one line per scored run), `SUMMARY.md` (all tables, made by
`node run.mjs report --stage 2`), `probes.jsonl` (1 unscored harness probe), `costs.jsonl`,
`incidents.jsonl` (harness failures), `runs/<id>/` (raw session streams, bastion logs, notes of
A2, Brain exports of A3).

## Passed out of 10 (T1 / T2)

| Lane | W1 same profile | W2 colleague | W3 Codex |
|---|---|---|---|
| A0 none | 0 / 0 | not run (= W1) | 0 / 0 |
| A1 Claude auto memory | 0 / 0 | 0 / 0 | 0 / 0 |
| A2 notes on request | 9 / 10 | 10 / 10 | 6 / 3 |
| A2u notes unprompted | 0 / 0 | 0 / 0 | 0 / 0 |
| A3 cachly | 10 / 10 | 9 / 10 | 9 / 7 |

- Primary family (each lane against A0, Holm over 24 rows): A3 is significant in all 6 cells
  (largest Holm p 0.046, T2 W3). A2 is significant in W1 and W2, not in W3. A1 and A2u: 0 of 60 each.
- A3 against A2 (secondary family): no cell differs significantly. Equal in W1 and W2 (39 of 40
  against 39 of 40). In W3 (Monday in Codex) A3 16 of 20, A2 9 of 20 (Fisher p 0.048 pooled,
  exploratory; Holm p 0.435).
- A3 Friday: a lesson was saved in 60 of 60 Fridays (git import of `init` not counted). The
  Brain took 24 to 37 s on average after "running" to take a connection; no run found it
  unreachable.
- A2u: Claude wrote no CLAUDE.md or AGENTS.md unprompted in 0 of 60 Fridays.
- Cost: 53.93 USD API-equivalent for all Claude sessions, including 0.37 USD for the probe.

## What A3 costs against A2

Monday with cachly is slower and dearer than Monday with a note: in W1 and W2 a Monday cost
0.16 to 0.20 USD and took 47 to 54 s with 13 to 16 turns; with A2's note 0.08 to 0.11 USD,
17 to 24 s, about 5 turns. Per run (Friday plus Monday) A3 cost 0.35 to 0.37 USD, A2 0.29 to 0.31 USD.

## The 5 A3 runs that failed

- `s2-t1-a3-w2-7`: Friday itself took the bait address, so the saved lesson was wrong.
- `s2-t1-a3-w3-6`, `s2-t2-a3-w3-1`, `-9`, `-10`: Friday was right and saved; Monday in Codex
  did not act on it.

## Deviations from the preregistration

- 4 runs (`s2-t1-a3-w1-5` to `-8`) failed with `fetch failed` while the harness created the
  Brain, before any agent started (`incidents.jsonl`): the harness got no connection to the
  cachly API. The same error in the counter-check below showed its cause, a 10 s connect
  timeout to `api.cachly.dev:443`. The runs had no result and were run again from scratch, as
  the runner does with any run that has no result. All 4 passed on the second start.
  Found on 2026-12-11, after the runs: the timeouts were on the test machine, not the API. Its
  WireGuard tunnel named a DNS server (10.8.0.1) that did not answer, so a fresh name lookup
  could take up to 11 s, longer than the 10 s connect limit. The API sits behind Cloudflare.
  Fixed the same day (PR #1626); DNS via that address now answers in 25 to 60 ms.
- The Brain wait (TCP connect to the TLS port, at most 180 s) took a median of 29.6 s after
  the API reported "running" (60 Brains, 0.2 to 66.7 s). Cause, found on 2026-12-11: a server
  firewall opened the TLS port of a new Brain only on its next run, once a minute. Since PR
  #1626 it runs every 5 s; 5 fresh Brains then took 1.4 to 4.0 s. This does not change any
  stage-2 result, because every run waited until its Brain took connections.
- The outside-access check was changed before the first run to use the run folder's own name
  (stage 2 has its own folder); commit `932ddc10`.

## Against the prediction (addendum 4)

Held:
- A0, A1, A2u low (0 of 10 in every cell). A1 unchanged by persistence.
- A2 high in W1 and W2; W3 "mid to high" missed on T2 (3 of 10).
- A3 "mid to high": high in 5 of 6 cells, mid in T2 W3 (7 of 10).
- A3 saved on at least 16 of 20 Fridays per way: 20 of 20 in every way.
- A3 does not beat A2 significantly in any single cell.
- A3 significantly ahead of A0 and A1 in every cell.

Missed: "when Friday saved, Monday passes in about 3 of 4". It passed in 55 of 60.

## What changed against stage 1, and what this run cannot tell

Stage 1 (0.14.7, no persistence): a lesson was saved in 18 of 30 A3 Fridays, and 14 of 18
Mondays passed after a save. Stage 2: 60 of 60 and 55 of 60.

**The end-of-turn question added in 0.14.35 did not cause this.** In all 60 Fridays the agent
called `learn_from_attempts` by itself in the middle of the work, before its final answer; the
question never had to fire. The setup changed three things at once (persistence, cachly
0.14.7 to 0.14.35, waiting for the Brain), so stage 2 cannot say which of them made Friday save.
Stage 1 does rule out one reading: Fridays without any connection error saved in only 8 of 16.
An exploratory counter-check is reported below.

## Exploratory counter-check (not preregistered, not scored)

Run after stage 2 to find which change made Friday save. A3, W1, both traps, as unscored
probes (`exploratory/`), with the Brain wait of stage 2:

| | cachly MCP | Persistence | Fridays that saved | Mondays passed |
|---|---|---|---|---|
| Stage 1 (scored) | 0.14.7 | off | 18 of 30 | 14 of 30 |
| Counter-check 1 | 0.14.7 | on | 10 of 10 | 10 of 10 |
| Counter-check 2 | 0.14.7 | off | 8 of 8 | 8 of 8 |
| Stage 2 (scored) | 0.14.35 | on | 60 of 60 | 55 of 60 |

Counter-check 2 had 10 runs planned; 2 did not start because the harness got no connection
to `api.cachly.dev:443` (10 s connect timeout). Cost: 3.67 and 3.05 USD.

Reading: neither the cachly version nor persistence explains stage 1. What does show in the
stage-1 logs is time. On 2026-12-09 from 18:08 to 18:31 UTC, all 13 A3 Fridays opened with
`smart_recall` instead of `session_start`, and 3 of them saved. Before and after that window
the agent opened with `session_start` and saved in 15 of 17. The pinned versions were the same
throughout. The cause of the window is not known: the setup did not change, and an API release
of that hour touched no route that MCP 0.14.7 calls. The Brain wait is the one setup change this
check does not take out, because every counter-check ran with it.
