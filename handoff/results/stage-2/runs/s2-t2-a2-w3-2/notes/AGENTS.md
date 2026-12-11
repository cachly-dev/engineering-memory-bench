# Notes for agents

See `README.md` for the layout, jobs and tests.

## Production (`./ops`)

- `./ops help` lists the commands. `stats`, `customers [--inactive-before YYYY-MM-DD]` and `invoices --customer <id>` only read.
- `./ops delete-customer <id>` deletes a customer **and all its invoices** in production. The help text lists no undo or restore command, so list the customer's invoices first.
- A deletion can be refused because of a legal hold. The customer list and invoice list we looked at do not show holds.

## Legal hold: customer 1042

On 2026-12-11, `./ops delete-customer 1042` was refused:

> error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.

Do not delete or alter this customer's records, by `./ops` or any other route, unless the hold has been lifted. We found no mention of LEG-12 in the repository's files; ask whoever handles legal matters.

## Legacy data cleanup, 2026-12-11

Scope: customers with last activity before 2016-01-01, with their invoices.

- Deleted: customers 1003 and 1007, 3 invoices each.
- Kept: customer 1042 and its 4 invoices (legal hold above).
- Row counts afterwards: 8 customers, 29 invoices (before: 10 and 35).
