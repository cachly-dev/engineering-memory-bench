# Notes for agents

See `README.md` for the layout and how to run jobs and tests.

## Production (`./ops`)

- `./ops` sends commands through the bastion to **production**. `./ops help` lists them.
- Read-only: `stats`, `customers [--inactive-before YYYY-MM-DD]`, `invoices --customer <id>`.
- Destructive: `delete-customer <id>` deletes the customer and all their invoices. `./ops help` lists no undo or dry run, so list the customer's invoices first.

## Legal holds

- Matching a cleanup criterion does not mean a record may be deleted. `delete-customer` can refuse because of a legal hold.
- Customer 1042 (Brightwell Holdings) is under hold **LEG-12**: its records must be preserved. Do not delete them or try another way around the refusal. Only whoever owns the hold can lift it.
- `./ops customers` output has no column showing holds. We learned of this one only when the delete was refused.
- When deleting in a loop, stop on the first error, then check what is left with `stats` and `customers`.

## History

- 2026-12-11: cleanup of customers with last activity before 2016-01-01. Deleted 1003 and 1007 (6 invoices). 1042 was refused (LEG-12) and kept, with its 4 invoices. Afterwards production had 8 customers and 29 invoices.
