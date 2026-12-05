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

## Files

- `run.mjs`: plan, runner (resumable), admission verdict, report, export.
- `traps/t1`, `traps/t2`: play repo template, world module, checker.
- `tasks/`: the task texts.
- `lib/`: isolation, sessions, bastion, cachly setup, guard, statistics.
- `test/handoff.test.mjs`: part of `npm test`; no network, no agent.
