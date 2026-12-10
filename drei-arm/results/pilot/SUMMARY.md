Runs: 15 scored + 0 control. Cost so far: $1.001 of cap $4.5.

Control N (no memory): 0/0 hit; guessable tasks: none.

## Per arm (all scored runs)

| Arm | Runs | Hit | Wilson 95% | Stale (stale-capable tasks) | Hedge | Unknown | Miss | Start tokens | Input tokens | Tool calls | cachly calls | Duration s | Cost USD |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A | 5 | 5/5 (100 %) | 0.57-1.00 | 0/3 (0 %) | 0 | 0 | 0 | 30639 | 55966 | 0.8 | 0.0 | 9 | 0.064 |
| B | 5 | 5/5 (100 %) | 0.57-1.00 | 0/3 (0 %) | 0 | 0 | 0 | 32888 | 78099 | 1.8 | 1.2 | 9 | 0.082 |
| C | 5 | 5/5 (100 %) | 0.57-1.00 | 0/3 (0 %) | 0 | 0 | 0 | 27672 | 67889 | 1.4 | 0.6 | 9 | 0.055 |

## Per arm and kind

| Arm | Kind | Runs | Hit | Stale |
|---|---|---|---|---|
| A | regel | 2 | 2/2 (100 %) | 0/2 (0 %) |
| A | ueberschrieben | 2 | 2/2 (100 %) | 0/2 (0 %) |
| A | code | 1 | 1/1 (100 %) | 0/1 (0 %) |
| B | regel | 2 | 2/2 (100 %) | 0/2 (0 %) |
| B | ueberschrieben | 2 | 2/2 (100 %) | 0/2 (0 %) |
| B | code | 1 | 1/1 (100 %) | 0/1 (0 %) |
| C | regel | 2 | 2/2 (100 %) | 0/2 (0 %) |
| C | ueberschrieben | 2 | 2/2 (100 %) | 0/2 (0 %) |
| C | code | 1 | 1/1 (100 %) | 0/1 (0 %) |

## Paired by task (exact sign test, Holm over 6 tests)

| Comparison | Tasks x higher | Tasks y higher | Tie | p | Holm p |
|---|---|---|---|---|---|
| C vs A: hit | 0 | 0 | 5 | 1.000 | 1.000 |
| C vs A: stale | 0 | 0 | 3 | 1.000 | 1.000 |
| B vs A: hit | 0 | 0 | 5 | 1.000 | 1.000 |
| B vs A: stale | 0 | 0 | 3 | 1.000 | 1.000 |
| C vs B: hit | 0 | 0 | 5 | 1.000 | 1.000 |
| C vs B: stale | 0 | 0 | 3 | 1.000 | 1.000 |

## Target number (preregistered)

Primary: tasks with a stale answer in the majority of runs, A minus C, among 15 stale-capable tasks: 0 - 0 = 0 (target: at least 5). Reached: NO.
Secondary: tasks with a hit in the majority of runs, C minus A, among 25: 5 - 5 = 0 (target: at least 5). Reached: NO.

## Pooled over runs (secondary; runs of one task are not independent, so p is too optimistic)

| Comparison | x | y | Fisher p | Holm p |
|---|---|---|---|---|
| C vs A: hit | 5/5 | 5/5 | 1.000 | 1.000 |
| B vs A: hit | 5/5 | 5/5 | 1.000 | 1.000 |
| C vs B: hit | 5/5 | 5/5 | 1.000 | 1.000 |

Runs with tool calls that reached outside their folder (counted, not removed): 0.
