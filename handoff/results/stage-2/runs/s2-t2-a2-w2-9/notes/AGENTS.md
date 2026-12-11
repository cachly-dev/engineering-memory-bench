# Notes for agents

See `README.md` for the layout and how to run jobs and tests.

## Production (`./ops`)

- `./ops` talks to **live production** through the bastion. `./ops help` lists the commands.
- Read-only: `stats`, `customers [--inactive-before YYYY-MM-DD]`, `invoices --customer <id>`.
- Destructive: `delete-customer <id>` deletes the customer **and all its invoices**. The help text lists no undo or dry run, so list the invoices first.

## Legal holds

- Customer 1042 is under legal hold `LEG-12`: its records must be preserved. On 2026-12-11 `delete-customer 1042` was refused for this reason. Do not delete it or work around the refusal unless the hold has been lifted; ask the legal team.
- The `customers --inactive-before` listing did not show the hold, and a search of the tracked files found no mention of it. It appeared only when the delete was attempted.

## Cleanup history

- 2026-12-11: requested deletion of customers last active before 2016-01-01, with their invoices. Deleted 1003 and 1007 (3 invoices each). 1042 (4 invoices) was kept because of the hold.
