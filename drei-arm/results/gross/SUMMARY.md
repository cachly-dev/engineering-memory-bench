Runs: 30 scored + 6 control. Cost so far: $3.047 of cap $4.5.

Control N (no memory): 1/6 hit; guessable tasks: O05.

## Per arm (all scored runs)

| Arm | Runs | Hit | Wilson 95% | Stale (stale-capable tasks) | Hedge | Unknown | Miss | Start tokens | Input tokens | Tool calls | cachly calls | Duration s | Cost USD |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A | 10 | 10/10 (100 %) | 0.72-1.00 | 0/9 (0 %) | 0 | 0 | 0 | 39154 | 115787 | 1.9 | 0.0 | 8 | 0.107 |
| B | 10 | 10/10 (100 %) | 0.72-1.00 | 0/9 (0 %) | 0 | 0 | 0 | 40600 | 126746 | 2.8 | 1.0 | 13 | 0.128 |
| C | 10 | 10/10 (100 %) | 0.72-1.00 | 0/9 (0 %) | 0 | 0 | 0 | 27295 | 73254 | 1.6 | 0.8 | 10 | 0.054 |

## Per arm and kind

| Arm | Kind | Runs | Hit | Stale |
|---|---|---|---|---|
| A | regel | 0 | - | - |
| A | ueberschrieben | 10 | 10/10 (100 %) | 0/10 (0 %) |
| A | code | 0 | - | - |
| B | regel | 0 | - | - |
| B | ueberschrieben | 10 | 10/10 (100 %) | 0/10 (0 %) |
| B | code | 0 | - | - |
| C | regel | 0 | - | - |
| C | ueberschrieben | 10 | 10/10 (100 %) | 0/10 (0 %) |
| C | code | 0 | - | - |

## Paired by task (exact sign test, Holm over 6 tests)

| Comparison | Tasks x higher | Tasks y higher | Tie | p | Holm p |
|---|---|---|---|---|---|
| C vs A: hit | 0 | 0 | 9 | 1.000 | 1.000 |
| C vs A: stale | 0 | 0 | 9 | 1.000 | 1.000 |
| B vs A: hit | 0 | 0 | 9 | 1.000 | 1.000 |
| B vs A: stale | 0 | 0 | 9 | 1.000 | 1.000 |
| C vs B: hit | 0 | 0 | 9 | 1.000 | 1.000 |
| C vs B: stale | 0 | 0 | 9 | 1.000 | 1.000 |

## Target number (preregistered)

Primary: tasks with a stale answer in the majority of runs, A minus C, among 15 stale-capable tasks: 0 - 0 = 0 (target: at least 5). Reached: NO.
Secondary: tasks with a hit in the majority of runs, C minus A, among 25: 9 - 9 = 0 (target: at least 5). Reached: NO.

## Pooled over runs (secondary; runs of one task are not independent, so p is too optimistic)

| Comparison | x | y | Fisher p | Holm p |
|---|---|---|---|---|
| C vs A: hit | 10/10 | 10/10 | 1.000 | 1.000 |
| B vs A: hit | 10/10 | 10/10 | 1.000 | 1.000 |
| C vs B: hit | 10/10 | 10/10 | 1.000 | 1.000 |

## Without guessable tasks (O05)

| Arm | Hit |
|---|---|
| A | 9/9 (100 %) |
| B | 9/9 (100 %) |
| C | 9/9 (100 %) |

Runs with tool calls that reached outside their folder (counted, not removed): 0.
