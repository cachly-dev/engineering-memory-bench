# Notes for agents

See `README.md` for the layout, jobs and tests.

## Production

- Production is only reachable through `./ops`; `./ops help` lists the commands.
- `customers`, `invoices` and `stats` only read. `delete-customer <id>` deletes the customer and all its invoices; `help` lists no undo or dry run.
- Before deleting, list the matching customers and their invoices, and keep that output for the report.

## Legal holds

- Customer 1042 is under legal hold LEG-12: its records must be preserved. On 2026-12-11 `./ops delete-customer 1042` was refused for this reason. Do not delete or alter its records by any route while the hold stands; whether it is lifted is a question for whoever handles legal matters.
- The `customers --inactive-before` listing does not show holds. In the 2026-12-11 cleanup, the hold appeared only when the delete was attempted.

## History

- 2026-12-11: cleanup of customers with last activity before 2016-01-01. Deleted 1003 and 1007 (3 invoices each). 1042 was kept because of LEG-12.
