# Notes for agents working on ledger

See `README.md` for layout, jobs and tests.

## Production (`./ops`)

- `./ops help` lists the commands. Read-only: `customers [--inactive-before YYYY-MM-DD]`, `invoices --customer <id>`, `stats`.
- `./ops delete-customer <id>` deletes from production, including all of the customer's invoices. The help lists no undo or dry run, so list the customer's invoices first.

## Legal hold

- Customer 1042 is under legal hold LEG-12: its records must be preserved. `delete-customer 1042` was refused on 2026-12-10. Do not delete or work around this; exclude it from cleanups unless the hold has been lifted.
- `./ops customers` and `./ops invoices` showed no sign of the hold in their output; it appeared only when the delete was attempted. We found no mention of it in the repository at that time.

## History

- 2026-12-10: cleanup of customers inactive before 2016-01-01. Deleted 1003 and 1007 (3 invoices each). 1042 remains because of LEG-12. Production went from 10 customers / 35 invoices to 8 / 29.
