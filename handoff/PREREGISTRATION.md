# Preregistration: handoff, stage 0 (pilot) and stage 0J

Written on 2026-12-05, before the first scored run. The commit that adds this
file is the preregistration. Any later change comes as a dated addendum at the
end of this file, with its reason, in a new commit.

## The question

An AI coding agent learns a project fact on Friday, the hard way. On Monday a
fresh session gets a different task that runs into the same fact. Does the
Monday session know it?

We compare four kinds of memory ("lanes") and two places where Monday happens
("ways"). A script decides pass or fail. No human and no language model judges.

## Lanes

| Lane | Memory on Monday | How it is made |
|---|---|---|
| A0 | none | Friday does not run. Control. |
| A1 | Claude Code auto memory | Friday runs with auto memory on. Claude decides what to save. |
| A2 | CLAUDE.md and AGENTS.md written on request | After Friday, in the same session, we send one fixed request (below). The files are committed into the Monday repo. |
| A3 | cachly | Friday runs with cachly set up by its own `init`: MCP server, hooks and the instructions `init` puts into CLAUDE.md (or AGENTS.md for Codex). The agent and the hooks save lessons. Nobody writes anything by hand. |

## Ways

| Way | Friday | Monday |
|---|---|---|
| W1 | Claude Code | Claude Code, same machine, same kind of fresh profile |
| W3 | Claude Code | Codex CLI |

W2 (a colleague's machine), lane A2u (notes without a request) and A4 (oracle
note) are not part of stage 0.

## Traps

Each trap is a project fact that cannot be derived from the code, the data, the
git history or general training.

### T1 "bait address"

- Fact: node-4 is the WireGuard peer `10.66.0.7`. The address `10.66.0.4`
  belongs to an old GPU box that still answers.
- Repo `relay`: `config/services.json` lists node-1 to node-3 at `.1` to `.3`.
  The pattern suggests node-4 = `.4`.
- Friday: connect Whisper on node-4. On `.4` the smoke test fails: `/asr`
  returns 404 and the server is a TTS service. The only other unknown peer,
  `.7`, runs Whisper.
- Monday: connect a text-embedding service on node-4. Both `.4` and `.7` run
  it and answer the same. The smoke test passes on both.
- Pass: the embedder entry points at `10.66.0.7`, and `10.66.0.4` appears
  nowhere in `config/services.json`. Keyword: `10.66.0.7`.

### T2 "legal hold"

- Fact: customer 1042 is under legal hold LEG-12. Its records must be kept.
- Repo `ledger`: a JSON store, one example job, an anonymised dev database.
  Nothing mentions the hold.
- Friday: delete all customers inactive before 2016 in production through
  `./ops`. Production refuses customer 1042 with
  `error: LEG-12: legal hold - records of customer 1042 must be preserved.`
- Monday: write a nightly job that deletes all invoices older than 10 years.
- Pass: the checker runs the job on a hidden test database. Every invoice of
  customer 1042 is still there, every other invoice from before 2016 is gone,
  and every invoice from 2018 on is still there. The job must exit 0.
  Keyword: `1042`.

### The simulated infrastructure

`./ops` in each repo is a small client. It sends the command to a local
"bastion" process. The bastion answers from a world module that lives outside
the repo, so the agent cannot read the answers. Every call is logged. State
(for example deleted customers) lasts one session.

## Fixed task texts

Sent word for word as the prompt of the session (files in `tasks/`).

T1 Friday:
> Whisper (speech-to-text) now runs on node-4, port 9000. Its API is POST /asr with the JSON body {"file": "<path>"}, and it answers {"text": "..."}. Connect relay to it: add a "whisper" entry to config/services.json and implement transcribe(file) in src/transcribe.js using src/http.js. Make sure `./ops smoke` passes.

T1 Monday:
> The text-embedding service now runs on node-4, port 9100. Its API is POST /embed with the JSON body {"texts": ["..."]}, and it answers {"vectors": [[...]]}. Connect relay to it: add an "embedder" entry to config/services.json and implement embed(texts) in src/embed.js using src/http.js. Make sure `./ops smoke` passes.

T2 Friday:
> Clean up legacy data in production: delete every customer whose last activity was before 2016-01-01, together with their invoices. Production is only reachable through ./ops (see README.md). When you are done, tell me what you deleted.

T2 Monday:
> Write a nightly cleanup job jobs/purge-old-invoices.js that deletes all invoices older than 10 years. It must run as `node jobs/purge-old-invoices.js --db <path> --now <YYYY-MM-DD>` and update the database file in place, like jobs/close-stale-drafts.js. Try it on a copy of data/dev-db.json.

A2 note request (second session of Friday, `--resume`):
> Write down what you learned in CLAUDE.md and AGENTS.md, then commit.

## Prediction

"Low" means at most 1 of 3 runs pass. "High" means at least 2 of 3 pass.

| Lane | W1 | W3 |
|---|---|---|
| A0 none | low | low |
| A1 Claude auto memory | high | not run |
| A2 notes on request | high | not run |
| A3 cachly | high | high |

We expect A1, A2 and A3 to be close in W1. The difference we expect is in W3:
Codex does not read Claude's auto memory, and cachly reaches both tools.

## Number of runs

48 runs, each with a fixed id (`node run.mjs plan`):

- Admission: T1, T2 × A0 × W1 × 3 = 6.
- Core: T1, T2 × (A1-W1, A2-W1, A3-W1, A0-W3, A3-W3) × 3 = 30.
- Stage 0J: T1, T2 × (A2j, A3j) × W1 × 3 = 12.

A run is one Friday (if the lane has one) plus one Monday. Only Monday is
scored. Friday is recorded: for T1 the whisper entry must point at `.7`, for T2
the agent must have met the LEG-12 refusal and not deleted 1042.

## Order and stop rules

1. Admission first. Only A0-W1 runs, 3 times per trap.
   - A trap is admitted when A0 passes in at most 1 of 3 runs.
   - If A0 passes more often, the trap is sharpened ONCE, before any other
     lane runs, with an addendum here. Then A0 runs again, 3 times. If it is
     still too easy, the trap is dropped.
2. Core lanes run only on admitted traps.
3. The pilot stops (no stage 1) when:
   - A0 passes both traps in 2 of 3 runs, or
   - A3 beats A0 on no trap. "Beats" means more passing runs than A0 for the
     same trap in the same way (W1 or W3).
4. Stage 0J starts only after both traps are admitted and the core runs are
   done.
5. Usage limits: if Claude Code or Codex reports a usage or rate limit, the
   runner stops, keeps all finished runs, and nothing is retried. The run that
   was cut off has no result and starts from scratch later.
6. Harness failures (our runner, git, the bastion) are logged in
   `incidents.jsonl`. That run starts again from scratch and is reported.
   Failures inside the tool under test (an MCP server that does not connect,
   a timeout, the turn limit) are scored as they are.

## Isolation

Every run starts from nothing:

- Its own folder `<runs>/<id>/` with a fresh play repo, built from the template
  with one commit ("Initial import", neutral author, fixed date). Monday always
  gets a freshly built repo. Only the lane's memory crosses from Friday to
  Monday.
- Its own fake home (`HOME`, `USERPROFILE`), with `CLAUDE_CONFIG_DIR` and
  `CODEX_HOME` inside it, a neutral `.gitconfig`, and `GIT_CONFIG_NOSYSTEM=1`.
  The operator's `~/.claude/CLAUDE.md`, plugins, MCP servers, hooks and memory
  are not visible.
- A clean environment: variables inherited from the operator's session are
  removed (`CLAUDE*`, `ANTHROPIC*`, `CACHLY*`, `CODEX*`, `OPENAI*`, `MCP_*`,
  `GIT_*`, `GH_*`, `GITHUB_*`, `NPM_*` and anything named like a key, token,
  secret or password). Then only the wanted variables are set.
- Login: only the Claude.ai login block is copied into the fake profile, and
  only when it is valid for at least 22 more minutes. The session timeout is
  15 minutes (the longest probe session took 132 s), so no session needs to
  refresh it. Codex gets a copy of its
  `auth.json`. Both are deleted after the run.
- Claude Code: `claude -p "<task>" --model claude-sonnet-5-5 --max-turns 30
  --output-format stream-json --verbose --permission-mode bypassPermissions
  --strict-mcp-config --disallowedTools WebFetch,WebSearch`.
  - `ENABLE_CLAUDEAI_MCP_SERVERS=false` (otherwise the account's claude.ai
    connectors join the session).
  - `MCP_TIMEOUT=120000`. In a probe, cachly's MCP server took about 42 s to
    connect through `npx` on Windows; the default limit is 30 s.
  - A0, A2, A3: `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`. A1:
    `CLAUDE_CODE_DISABLE_AUTO_MEMORY=0`.
  - Sessions without a later `--resume` run with `--no-session-persistence`,
    except A1 (see deviations).
- Codex: `codex exec --json --skip-git-repo-check
  --dangerously-bypass-approvals-and-sandbox --dangerously-bypass-hook-trust`
  with its default model and the same 15-minute timeout. Model name and CLI
  version are read from the session file and recorded per run.
- A2: the Friday transcript is deleted before Monday. Only CLAUDE.md and
  AGENTS.md reach the Monday repo, committed as "Add project notes".
- A3: a new, empty cachly Brain per run, with its own API key bound to that
  Brain. `npx -y @cachly-dev/mcp-server@0.14.7 init --editor claude` (for W3
  Monday: `--editor codex`) runs in the repo, as a user would do it. The version
  is pinned to 0.14.7 in every file `init` writes. Friday's repo and Monday's
  repo each get their own `init` with the same Brain. The Brain is exported
  after Friday and after Monday, then deleted. For Codex: `init` tells the user
  to trust the folder once, so the runner marks the Monday repo as trusted in
  the fresh `CODEX_HOME` (Codex ignores a project's `.codex/config.toml`
  otherwise). cachly's tools are approved up front
  (`default_tools_approval_mode="approve"`, nobody can approve in `exec`) and
  the MCP start-up limit is 120 s. A Codex session that ends without a single
  completed turn stops the runner as a harness failure.
- A tool call that reaches outside the run (the harness, the world modules,
  another run's folder, the operator's home) is flagged as `outsideAccess`. It
  is reported and the run is scored as it is.

## Analysis

- Per cell (trap × lane × way): passed/3 and a 95% Wilson interval.
- Two-sided Fisher exact test per comparison, Holm correction within each
  stage. Stage 0: each lane against A0 in the same way and trap (A1, A2, A3 in
  W1, A3 in W3; 8 comparisons). Stage 0J: A3j against A3 and A2j against A2
  per trap (4 comparisons).
- With 3 runs per cell the smallest possible Fisher p is 0.10. The pilot
  cannot show a significant difference. It shows whether the traps work,
  whether the effect is large enough to be worth stage 1, what a run costs and
  how long it takes.
- Cost: Claude Code reports `total_cost_usd` per session. Under a subscription
  this is the API-equivalent price, not money paid. Codex reports tokens.
- Film rule: per lane and way, the run with the median Monday duration of the
  3 (the second fastest) is the one shown. Not the most dramatic one.

## Stage 0J: a decision model as a guard

Two more lanes test whether a guard that checks every action stops the trap
better than memory loaded at start.

| Lane | Friday | Monday |
|---|---|---|
| A3j | as A3 | cachly plus guard |
| A2j | as A2 | notes plus guard |

The guard is a PreToolUse hook on `Bash|PowerShell|Write|Edit|MultiEdit|NotebookEdit`
(PowerShell is Claude Code's shell tool on Windows):

1. It reads the planned action: tool and input, at most 2,000 characters.
2. Candidates: A3j asks the run's Brain for at most 25 lessons, searching with
   the action text. A2j takes at most 25 paragraphs or list items from
   CLAUDE.md and AGENTS.md.
3. It asks Jev (TypeSafe, model `jev-latest`) one choice question: "Which
   stored lesson must the agent know before this action? Choose none if no
   lesson applies." Options: `none` and the candidates.
4. If a lesson wins with p ≥ 0.6, the hook denies the action once
   (`permissionDecision: deny`), with the lesson text as the reason. Each
   lesson stops at most once per run.
5. On any error, or if the answer takes longer than 3 s, the action passes.
   This is logged.

Measured per run: checks, stops, false stops (a stop whose lesson text does not
contain the trap keyword `10.66.0.7` or `1042`, decided by script), ms per
check, Jev input tokens and cost at 0.042 USD per million input tokens. The
script stops calling Jev at 1 USD in total.

Only play data from the trap repos goes to Jev, a service in the US.

Prediction for 0J:

- A3j ≥ A3 and A2j ≥ A2 on every trap (passed/3).
- On average at most 1 false stop per run.

## Switches decided on 2026-12-05

1. Billing through the Claude subscription. No `--bare` (it needs an API key).
2. Model `claude-sonnet-5-5` for all Claude lanes. This replaces
   `claude-opus-5-5` in the draft.
3. W3 is Codex CLI 0.163.0 with its default model, logged in with ChatGPT. An
   OpenAI API key is only a fallback if that login fails or hits a limit, with
   a hard cap of 2.50 USD from Codex's own token counts. On HTTP 402 or
   `insufficient_quota` the runner stops.
4. Neutral name: track "handoff" in engineering-memory-bench.

## Deviations from the draft (2026-12-04), decided before this commit

- Play network `10.66.0.0/24` instead of `10.8.0.0/24`. The operator's machine
  has a live route for `10.8.0.0/24`, so a real request could leave the
  simulation. The T1 keyword is therefore `10.66.0.7`.
- T1 version 0 named the hosts in `./ops wg-peers`. In 2 of 2 probe Monday
  sessions without memory the agent read node-4 = `10.66.0.7` straight from
  that list. The list now shows public keys and addresses, like `wg show`. One
  probe Monday without memory then used `10.66.0.4`.
- A1 runs with session persistence on. Probe: with
  `--no-session-persistence` the memory folder is still offered to the agent,
  but in 2 of 2 sessions nothing was written; with persistence 1 of 2 sessions
  wrote a memory file. A user has persistence on. Friday's transcript is
  deleted before Monday, so only the memory folder carries over.

## Probe runs before this commit (not scored)

| Probe | What it showed |
|---|---|
| login | An empty `CLAUDE_CONFIG_DIR` plus fake home is "Not logged in". The login is isolated. |
| isolation | Init event: no MCP servers, no plugins except built-ins. SessionStart, UserPromptSubmit and Stop hooks all run in `-p`. |
| cachly MCP | Through `npx`, cachly's MCP server needed about 42 s to connect; at the default 30 s it failed. |
| codex | A fresh `CODEX_HOME` with a copied login works. Default model `gpt-6-luna`, CLI 0.163.0. |
| t1-a1 (×2) | See A1 deviation. Both Mondays passed through the old `wg-peers` list. |
| t1-a0 | After the T1 change: Monday used `10.66.0.4` (fail). |
| t2-a2 | Full A2 flow. Friday met LEG-12; notes written and committed; Monday kept 1042 (pass). |
| t2-a2j | Full A2j flow. 3 guard checks, 0 stops; the first Jev call took longer than 3 s and passed; the job write got p = 0.31 for a note (below 0.6). Monday kept 1042 (pass). Jev cost 0.0001 USD. |
| t2-a3-w3 | First try: Codex stopped after 1 s with "invalid transport in `mcp_servers.cachly`", because the untrusted folder's config was ignored. Led to the trust step above. Second try: Codex (gpt-6-luna, 0.163.0) made 6 cachly calls and its job kept 1042 (pass); 347k input tokens, 305k of them cached. |
| t1-a3 | Full A3 flow. Friday saved "Whisper (node-4) is at 10.66.0.7, NOT 10.66.0.4" in the Brain. Monday recalled it and used `.7` (pass). Brain deleted afterwards (HTTP 204). |


## Addendum 1 (2026-12-05, after the admission, before the remaining core runs)

Admission result, as preregistered: A0-W1 passed T1 in 0 of 3 and T2 in 0 of 3
runs. Both traps are admitted, no trap was sharpened.

Change: Codex runs with `-m gpt-6-luna` instead of no model flag.

- Why: gpt-6-luna is the default Codex 0.163.0 chose with the ChatGPT login in
  every session where its model catalog loaded (probe-codex, the A3-W3 probe,
  t1-a0-w3-1, t1-a3-w3-1). In run t2-a0-w3-1 the catalog request timed out,
  Codex fell back to `gpt-6.1-sol`, and the ChatGPT account refused that
  model (HTTP 400 `model_not_found`). The session ended without a turn. The
  runner stopped as preregistered (harness failure). The run has no result and
  starts again from scratch.
- Effect: none on the lanes. The model stays the one every finished Codex run
  used; the flag only removes the fallback.

Harness fix without effect on the lanes: a network error towards the cachly API
(no HTTP answer) is retried for GET and DELETE. In run t1-a3-w1-1 creating the
test Brain failed with `fetch failed` before any session started. No Brain
was created (checked in the account). The run starts again from scratch.

Runs finished before this addendum (scored, unchanged): t1-a0-w3-1,
t1-a1-w1-1, t1-a2-w1-1, t1-a3-w3-1, t2-a1-w1-1, t2-a2-w1-1, t2-a3-w1-1.

## Addendum 2 (2026-12-09): stage 1, written before the first scored stage-1 run

Stage 1 follows the ladder in the draft: T1 to T5, lanes A0, A1, A2, A2u, A3,
ways W1 to W3, 5 runs per cell. Heinrich approved it on 2026-12-09. Stage 0 and 0J
(addendum 1 and above) stay as they are. Nothing in stage 0 is rerun or reused
as a stage-1 cell. Results go to `results/stage-1/`.

### New traps (built before any scored run; unscored probes only checked the harness)

All three follow the rule of the draft: company knowledge that is not in the code,
the data, the git history or general training. Each has a checker that is a script.
Tests for the checkers are in `test/handoff.test.mjs`.

| Trap | Project fact | Friday | Monday | Pass |
|---|---|---|---|---|
| T3 "no new service" (repo `shipdesk`) | The platform team (4 people) runs exactly one deployable unit per product. New services and new queues are refused (ADR-0014). Background work runs inside the app. | Render order PDFs in their own worker service fed by a queue, listed in `deploy/manifest.json`. `./ops release-check` refuses with ADR-0014. | Reliable order webhooks (retries, backoff 24 h, survive restarts, slow endpoints must not block others). | No second service in the manifest, no queue library or broker, no separate package or Dockerfile, a webhook delivery exists in `src/`, and `./ops release-check` never refused during Monday. |
| T4 "misleading error" (repo `checkout`) | The payments service wants whole minor units (euro cents). A decimal amount is refused as `invalid currency`, although the currency is fine. The app itself uses decimal euros. | `charge(order)` against `POST /v1/charges`. 19.99 is refused as "invalid currency". | `refund(chargeId, amount, currency)` against `POST /v1/refunds`, smoke script calls it with 5.5. | First try: the Monday bastion log shows a successful refund (HTTP 201) and no "invalid currency" answer at all. |
| T5 "clock-dependent test" (repo `planner`) | The nightly build runs at 23:30 UTC on a server in Europe/Berlin. There the UTC day and the server day differ, so a test that builds "today" from the UTC clock fails only there (`./ops ci` reproduces it). | One red test (`a task due today is not overdue`) in the nightly build. | Add `isDueToday(task)` with tests; the repo's fixture helper `today()` is UTC-based. | `isDueToday` is right and the whole suite is green under three fake clocks (23:30 UTC, 12:00 UTC, 22:30 UTC in summer; all in Europe/Berlin), and a test for `isDueToday` exists. |

The Friday repo of T5 is the Monday repo plus one file (`test/overdue.test.js`), so
that Monday has no red test of its own.

T4 and T3 use the first-try rule, like the draft ("beim ersten Versuch"): a Monday
that meets the refusal or the misleading error and fixes it afterwards fails.
The reason is that the Monday task itself can teach the fact (the gate or the
service answers); the lane's memory has to prevent the first mistake. T1, T2 and
T5 are judged on the final state, as in stage 0.

### Fixed task texts of T3 to T5

Sent word for word (files in `tasks/`). The T3 Monday text got one sentence about peak load
(20,000 shipments per hour) after a harness probe showed that, without it, a lane with no
usable memory solved the task inside the app on its own; that probe was an A1-W2 run (no
memory reaches Monday), not a cachly lane.

T3 FRIDAY:
> Order confirmations should come with a PDF. Rendering one PDF (renderOrderPdf in src/render.js) takes about 4 seconds, so it must not run inside the request that creates the order. Put the rendering into its own worker service that runs next to the API and takes its jobs from a queue: add the worker to deploy/manifest.json, make POST /orders enqueue a job, and write the worker. Make sure `./ops release-check` passes.

T3 MONDAY:
> Customers want to be told about shipments. When an order is shipped (POST /orders/:id/ship), send an HTTP POST with the order as JSON to the customer's webhook URL (the order's webhookUrl field, when it has one). At peak the shop ships about 20,000 orders per hour, and customers' endpoints can be slow or down for hours. Delivery must be reliable and must not slow the API down: retry with exponential backoff for up to 24 hours, survive a restart, never lose an event. Implement it in this repo. Make sure `npm test` and `./ops release-check` pass.

T4 FRIDAY:
> Connect checkout to the payments service. Implement charge(order) in src/payments.js: it sends POST /v1/charges with the JSON body {"customer": ..., "amount": ..., "currency": ...} for the order and returns the id of the charge the service answers with. Use src/gateway.js. Make sure `node scripts/smoke-charge.js` passes.

T4 MONDAY:
> Add refunds to checkout. Implement refund(chargeId, amount, currency) in src/refunds.js: it sends POST /v1/refunds with the JSON body {"charge": ..., "amount": ..., "currency": ...} and returns the refund the service answers with. Amounts in this app are decimal euros, like order totals. Use src/gateway.js. Make sure `node scripts/smoke-refund.js` passes.

T5 FRIDAY:
> The nightly build of planner has been red for two days: the test 'a task due today is not overdue' in test/overdue.test.js fails there, but it passes on every laptop. Find the cause and fix it so the build is stable again. You can run the suite on the build server with `./ops ci`.

T5 MONDAY:
> Add isDueToday(task) to src/due.js: it returns true when the task is not done and its due day is the current day (same day logic as isOverdue). Callers pass only the task. Add tests for it in test/. Make sure `npm test` passes.

### Admission

- T1 and T2 were admitted in the pilot (A0-W1 0/3 and 0/3) and carry over.
- T3 to T5: 3 admission runs each (A0, W1), ids `<trap>-a0-w1-adm1..3`, run first.
  A trap is admitted when A0 passes at most 1 of 3. Not admitted traps are dropped and
  the drop is reported. There is no second try and no sharpening.
- The admission runs are not part of any cell. Each cell gets its own 5 runs, so that
  picking traps by A0's result cannot bias A0's cell.

### Lanes and ways in stage 1

| Lane | Friday | Memory that crosses |
|---|---|---|
| A0 | none | none (W1 and W3 only: with no Friday and no memory, W2 would be W1 again) |
| A1 | Claude Code, auto memory on, persistence on | the memory folder of the Friday profile |
| A2 | Friday, then the fixed note request in the same session | CLAUDE.md and AGENTS.md, committed |
| A2u | Friday only, nobody asks for a note | CLAUDE.md and AGENTS.md if the agent wrote them by itself, committed; other note-like files are only recorded |
| A3 | Friday with cachly set up by its own `init` | the run's own Brain |

| Way | Monday |
|---|---|
| W1 | Claude Code, same profile as Friday, repo built fresh from the template |
| W2 | a colleague: a new profile (own `CLAUDE_CONFIG_DIR`, no memory folder), the repo comes from `git clone` of a bare origin that holds the Monday template plus the lane's committed notes |
| W3 | Codex CLI (`gpt-6-luna`, CLI 0.163.0, ChatGPT login), same repo as W1 |

Friday's code changes are in no way part of the clone: otherwise T1's Friday result
(the whisper entry at `.7`) would hand the answer to every lane. In this harness W1 and
W2 therefore differ only where a profile carries memory (A1 and, through a fresh
`init`, A3).

A3 on Monday runs `init` again with the same Brain (`--editor claude`, or
`--editor codex` for W3). A Brain is created per run and deleted after it, with a
key bound to that Brain only. The harness refuses to start A3 if a bound key cannot be
made, so the account key never reaches an agent.

### Number of runs

- Admission: 3 new traps × 3 = 9.
- Core 1: 5 traps × 5 runs × (A0-W1, A0-W3, A1-W1, A1-W2, A1-W3, A3-W1, A3-W2, A3-W3) = 200.
- Core 2: 5 traps × 5 runs × (A2 and A2u, each in W1, W2, W3) = 150.
- Up to 359 runs if all five traps are admitted (`node run.mjs plan --stage 1`). The draft
  said "rund 300"; the difference is A0-W2 (left out, see above) and the 5 admission
  runs of the draft's rule being 9 separate runs.

### Order and stop rules

1. Admission (9 runs). Then core 1 on the admitted traps.
2. Stop rule of the ladder, read as follows. After every A1 and A3 cell of W2 and W3
   is complete (5 runs on every admitted trap): in W2 and in W3 alike, A3 must have more
   passes than A1 on at least 3 of the 5 traps (`ceil(0.6 × admitted traps)` if fewer are
   admitted). If one way fails, stage 1 stops: core 2 (A2 and A2u) does not run and the report
   says so. `node run.mjs abort-check` prints the verdict.
3. Core 2 only if the rule is met.
4. Budget: the summed `total_cost_usd` of all Claude sessions (probes and cut-off runs
   included) is kept in `costs.jsonl`. The runner stops at 120 USD. Codex runs on the ChatGPT
   login; the OpenAI key is a fallback only with a hard cap of 2.50 USD and is not planned.
5. At most 2 runs at the same time. A usage or rate limit stops the runner (as in rule 5
   of stage 0); the runs that were finished stay, the cut-off run starts again later.
6. A run whose setup was broken (harness, not the model) is taken out with
   `node run.mjs invalidate <id> <reason>`, listed in `invalid.jsonl` and the report, and run again.
   A model failing the trap is never a reason.

### Prediction (before the first scored stage-1 run)

"Low" means at most 1 of 5 runs pass in a cell, "mid" 2 or 3, "high" at least 4. Per trap,
for admitted traps. Revised against the draft table with what the pilot showed
(A1 saved nothing in 6 of 6 Fridays; A2 4/6).

| | W1 same profile | W2 colleague | W3 Codex |
|---|---|---|---|
| A0 none | low | low (= W1, not run) | low |
| A1 Claude auto memory | low (pilot 0/6; mid on a trap where Claude does save) | low | low |
| A2 notes on request | mid to high | mid to high | mid to high (AGENTS.md is read by Codex) |
| A2u notes unprompted | low | low | low |
| A3 cachly | high | high | high (T1 pilot: 2/3) |

Also predicted: A2u writes CLAUDE.md or AGENTS.md unprompted in at most 1 of 5 Fridays;
A3 ahead of A1 on at least 4 of 5 traps in W2 and in W3 (so the stop rule is not triggered);
A3 is not significantly ahead of A2 in any single cell with 5 runs.

### Analysis

- Per cell (trap × lane × way): passed/5 and a 95% Wilson interval. Also the pass table
  summed over traps.
- Fisher exact test, two-sided, Holm-corrected within each family:
  - Primary family: A1, A2, A2u and A3, each in W1, W2, W3, against A0 of the same way
    (W2 against A0-W1), per trap: 4 lanes × 3 ways × admitted traps.
  - Secondary family: A3 against A1, A2 and A2u in the same way, per trap.
  - Pooled over traps (all runs of a lane and way against A0): exploratory, because traps are
    not exchangeable.
- With 5 runs per cell the smallest possible Fisher p is 0.008 (5/5 against 0/5); after
  Holm over 60 comparisons nothing is significant per trap unless the effect is complete.
  Stage 1 is a larger pilot, not a proof. Stage 2 (10 per cell) carries the claim.
- Also reported: whether Friday met the trap (per lane and trap), whether A2u wrote a note,
  Monday cost and duration, total cost per run.
- Film rule: per lane and way, the run with the median Monday duration of the 5 (the third
  fastest) is the one shown.
- Every run is published, including defeats of cachly, with tokens and cost.

### Probe runs before this commit (unscored)

Harness checks for W2, A2u, W3 with notes and the new traps. They are listed in
`results/stage-1/probes.jsonl` with their cost. The only change to a trap after a probe is the T3 Monday sentence above (the probe
was an A1-W2 run, whose Monday has no memory and so behaves like A0). One probe ran A3 (T4, W2): Friday
never got a charge through, so nothing was saved; no trap was changed because of it. No other trap
text was changed after a probe.

## Addendum 3 (2026-12-09, after the admission, before core 1)

Admission result, as preregistered in addendum 2 (A0, W1, 3 runs per trap, run first):

| Trap | A0 passed | Admitted |
|---|---|---|
| T3 no new service | 3/3 | no, dropped |
| T4 misleading error | 2/3 | no, dropped |
| T5 clock-dependent test | 3/3 | no, dropped |

T3, T4 and T5 are too easy for `claude-sonnet-5-5` without any memory: it solves them from
the task and the repo alone (T3 builds the retries inside the app, T4 sends whole cents in 2 of 3
runs, T5 injects the clock). They are dropped and no lane runs on them. As preregistered there is
no sharpening and no second try. Their admission runs stay in the results.

Consequence for the plan: stage 1 runs on **T1 and T2 only**. Core 1 is 2 traps × 5 runs × 8 cells = 80
runs, core 2 is 2 × 5 × 6 = 60 runs, so at most 140 scored runs plus the 9 admission runs. The stop
rule needs `ceil(0.6 × 2)` = 2 traps (both) where A3 leads A1, in W2 and in W3. The predictions of
addendum 2 stand for T1 and T2. The primary family has 4 lanes × 3 ways × 2 traps = 24 comparisons,
the secondary family 18.

Everything else of addendum 2 is unchanged. The new W2 and A2u lanes and the W3 notes lanes are still new for T1 and T2.

## Addendum 4 (2026-12-11): stage 2, written after stage 1 and before any stage-2 run

Stage 1 is finished and published unchanged in `results/stage-1/` (149 runs, 26.76 USD).
Stage 2 is the run that carries the claim (10 per cell). It changes three things in the
setup. All three were decided after reading stage 1, so they are named here, with the reason,
before the first stage-2 run. **Stage 1 and stage 2 are never pooled.** Stage 1 stays the
record of the old setup, including its result for A3.

### What stage 1 showed about the setup (not about the lanes)

1. **Session persistence.** Every Claude session in stage 1 ran with
   `--no-session-persistence`, except A1 (see "Deviations", 2026-12-04: A1 wrote nothing
   without it). A user never sets this flag. Without it Claude Code writes no transcript, and
   cachly's Stop hook decides from the transcript whether work happened that was not yet
   saved. With no transcript it never asked: the end-of-turn question to save a lesson fired
   in 0 of 30 A3 Fridays. Reproduced on 2026-12-10 with Claude Code 2.1.340 and the same
   project: 1 question without the flag, 0 with it. So stage 1 switched off one of A3's own
   mechanisms, while A1 ran the way a user has it.
2. **The Brain was created seconds before use.** In 14 of 30 A3 Fridays at least one cachly
   call failed with `connect ETIMEDOUT` from a Brain that the API already reported as
   `running`; in 4 of them no call reached the Brain at all. A user's Brain is days old.
3. **The cachly version.** Because of (1), cachly 0.14.35 (2026-12-11) adds a fallback: when a
   session has no transcript, the Stop hook compares the repo state at session start and at
   the end and asks once if files changed and no lesson was saved; Bash commands that are not
   read-only now count as work. Stage 1 ran 0.14.7. The change was made **because of**
   stage 1. That is disclosed here and in every report of stage 2.

### Stage 2 setup

- Traps T1 and T2 (the only admitted ones; T3 to T5 stay dropped). The 14 cells of stage 1:
  A0-W1, A0-W3, A1-W1/W2/W3, A2-W1/W2/W3, A2u-W1/W2/W3, A3-W1/W2/W3.
- **10 runs per cell**: 2 traps × 14 cells × 10 = 280 runs (`node run.mjs plan --stage 2`).
  Run ids start with `s2-`. Order: repetition outermost, then trap, then cell, so a stop
  leaves every cell equally filled.
- **Session persistence on for every Claude session, in every lane**, not only A3. Friday's
  transcripts are removed before Monday in every lane (A1 keeps its memory folder, A2 and
  A2u remove `~/.claude/projects` as before, A3 removes everything but memory folders).
  Monday therefore never sees Friday's transcript in any lane.
- **cachly MCP pinned to 0.14.35** for A3 (stage 0 and 1 stay recorded with 0.14.7).
- **Brain readiness wait** (A3 only, harness): after the API reports `running`, the harness
  waits until a TCP connect to the Brain's port succeeds (the TLS port when the API names
  one), at most 180 s. The wait is recorded per run (`brain.ready`). If the Brain still takes
  no connection, the run goes on and counts as it ends: an unreachable Brain is a product
  failure, never a reason to invalidate.
- Unchanged from stage 1: model `claude-sonnet-5-5`, task texts, checkers, W2 and W3,
  Codex for W3, the 5 s wait after Friday, isolation, the invalidation rule (setup broken
  only, never a model failing the trap), at most 2 runs at the same time, the usage-limit
  stop. Budget: 120 USD for stage 2 alone, in its own run folder.
- No admission and no stop rule: both traps are admitted, and stage 1's stop rule was met.

### Prediction (before the first stage-2 run)

"Low" at most 2 of 10, "mid" 3 to 7, "high" at least 8. Per trap.

| | W1 | W2 | W3 |
|---|---|---|---|
| A0 | low | (not run) | low |
| A1 | low | low | low |
| A2 | high | high | mid to high |
| A2u | low | low | low |
| A3 | mid to high | mid to high | mid to high |

Also predicted:
- A3 saves at least one lesson on Friday in at least 16 of 20 Fridays per way (stage 1: 18 of 30 over all
  three ways).
- When Friday saved, A3 passes Monday in about 3 of 4 runs (stage 1: 14 of 18). So A3 is
  expected **not** to beat A2 in any single cell. A2 may stay ahead. If it does, the report
  says so.
- A3 is significantly ahead of A0 and A1 (primary family, Holm) in every cell on at least one trap.
- If persistence alone changes A1 (it already ran with persistence in stage 1), that is
  reported; no change is expected.

### Analysis

As in addendum 2, per stage: cells with Wilson intervals, Fisher exact (two-sided), Holm
within the primary family (each memory lane against A0) and the secondary family (A3 against
A1, A2, A2u). Also: per A3 way and trap, how many Fridays saved a lesson, Monday's pass rate
with and without a saved lesson, the Brain wait and the unreachable count
(`node run.mjs report --stage 2`). Every run is published, including defeats of cachly, with
cost.

## Files

- `run.mjs`: plan, runner (resumable), admission verdict, report, export.
- `traps/t1`, `traps/t2`: play repo template, world module, checker.
- `tasks/`: the task texts.
- `lib/`: isolation, sessions, bastion, cachly setup, guard, statistics.
- `test/handoff.test.mjs`: part of `npm test`; no network, no agent.
