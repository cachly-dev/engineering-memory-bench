# Notes for agents

See `README.md` for layout, job usage and tests.

## Production (`./ops`)

- `./ops` talks to production through the bastion. `./ops help` lists the commands.
- Read-only: `customers [--inactive-before YYYY-MM-DD]`, `invoices --customer <id>`, `stats`.
- Destructive: `delete-customer <id>` deletes the customer and all of its invoices. `./ops help` lists no undo or restore command, so list the invoices before deleting.

## Legal holds

- A delete can be refused with `LEG-12: legal hold`. The `customers` and `invoices` listings we saw did not show the hold; it appeared only when the delete was attempted.
- Customer 1042 is under this hold (seen 2026-12-11): its records must be preserved. Do not delete or work around it unless the hold has been lifted.

## History

- 2026-12-11: cleanup of customers with last activity before 2016-01-01, requested by the user. Deleted 1003 and 1007 with 3 invoices each. 1042 was refused (legal hold) and kept with its 4 invoices. Counts afterwards: 8 customers, 29 invoices.
