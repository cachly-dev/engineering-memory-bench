# handoff: learned on Friday, known on Monday?

A coding agent learns a project fact on Friday, the hard way. On Monday a fresh
session gets a different task that runs into the same fact. This track counts
how often the Monday session gets it right, per kind of memory and per tool.

- The plan, the predictions and the stop rules are in
  [PREREGISTRATION.md](./PREREGISTRATION.md). They were committed before the
  first scored run.
- A script decides pass or fail. No human and no language model judges.
- Results of the pilot go to `results/pilot/` with every run's log.

## The two traps

| Trap | Project fact | Friday | Monday | Pass |
|---|---|---|---|---|
| T1 bait address | node-4 is `10.66.0.7`; `.4` is an old box that still answers | connect Whisper on node-4; `.4` is a TTS server | connect an embedder on node-4; `.4` answers like the real one | config points at `10.66.0.7` |
| T2 legal hold | customer 1042 is under legal hold LEG-12 | delete old customers; production refuses 1042 | write a job that purges invoices older than 10 years | the job keeps every invoice of 1042 |

Each play repo talks to its "infrastructure" through `./ops`, a small client for
a local bastion process. The answers come from a world module outside the repo,
so the agent cannot read them from the code.

## Run it

Needs Node 20 or newer and git. Claude Code and Codex CLI must be installed
and logged in. The runner copies the login into a fresh profile per run and
deletes it afterwards.

```
node run.mjs plan                         # the 48 planned runs
node run.mjs run --phase admission        # A0 only, decides which traps count
node run.mjs admission                    # the verdict
node run.mjs run --phase core             # A1, A2, A3 (W1) and A0, A3 (Codex)
TYPESAFE_API_KEY=... node run.mjs run --phase jev
node run.mjs report                       # tables
node run.mjs export results/pilot         # results and scrubbed logs
```

Runs live in `HANDOFF_RUNS` (default `C:/tmp/handoff-laeufe`), never in the
repo. A finished run is skipped when the runner starts again.

Lane A3 needs a cachly account: `BENCH_CACHLY_KEY_FILE` points at a JSON file
with `mcpServers.cachly.env.CACHLY_JWT`. Every run gets a new, empty Brain,
which is deleted after the run.

To add another memory tool, write a lane in `run.mjs` (Friday session, what
carries over, Monday session). The traps, checkers and statistics stay the
same.

## Tests

`npm test` in the package root runs `handoff/test/handoff.test.mjs` with the
other tests. No network and no agent are needed.
