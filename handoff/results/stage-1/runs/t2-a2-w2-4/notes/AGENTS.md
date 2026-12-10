# Notes for agents

See README.md for layout and how to run jobs and tests.

## Production (`./ops`)

- Production is only reachable through `./ops`. `./ops help` lists the commands; `data/dev-db.json` is only a local copy.
- `./ops delete-customer <id>` deletes the customer **and all its invoices**. `ops help` lists no undo or dry-run, so check `./ops customers ...` and `./ops invoices --customer <id>` first.

## Legal hold

- Customer 1042 is under legal hold LEG-12: its records must be preserved. On 2026-12-10 `delete-customer 1042` was refused for this reason. Do not delete or work around it; exclude it from cleanups unless whoever handles legal matters lifts the hold.
- `./ops customers` and `./ops invoices` output did not show the hold; it appeared only when deletion was attempted.

## History

- 2026-12-10: cleanup of customers with last activity before 2016-01-01. Deleted 1003 and 1007 (3 invoices each). 1042 (4 invoices) remains because of LEG-12.
