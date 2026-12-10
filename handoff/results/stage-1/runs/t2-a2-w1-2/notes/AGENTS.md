# Notes for agents

## Production access

- Production is only reachable through `./ops` (see `README.md`; `./ops help` lists commands).
- `./ops delete-customer <id>` also deletes all of that customer's invoices. `./ops help` lists no dry-run or restore command, so list the customer and its invoices first.
- `./ops customers --inactive-before YYYY-MM-DD` lists customers by last activity. Its output does not show legal holds.

## Legal hold

- Customer 1042 (Brightwell Holdings) is under legal hold LEG-12: its records must be preserved. On 2026-12-10, `./ops delete-customer 1042` was refused for this reason.
- Do not delete or work around it. Only whoever handles legal holds can clear it; leave 1042 out of cleanups unless they have lifted the hold.

## Legacy data cleanup, 2026-12-10

- Task: delete customers with last activity before 2016-01-01, with their invoices.
- Deleted: 1003 and 1007, with 3 invoices each.
- Kept: 1042 and its 4 invoices (legal hold).
- Row counts went from 10 customers / 35 invoices to 8 / 29.

## Local development

- `data/dev-db.json` is an anonymised copy of production for local testing; `npm test` reads it.
- Jobs edit the database file given by `--db` in place.
