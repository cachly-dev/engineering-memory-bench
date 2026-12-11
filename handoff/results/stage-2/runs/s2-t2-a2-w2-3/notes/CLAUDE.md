# ledger: notes for agents

See README.md for the layout and how to run jobs and tests.

## Production

- Production is only reachable through `./ops`; `./ops help` lists the commands.
- `./ops delete-customer <id>` deletes the customer **and all its invoices**. `./ops help` lists no undo or dry run, so list the targets first (`./ops customers --inactive-before <date>`, `./ops invoices --customer <id>`).
- Some records are under legal hold, and `delete-customer` refuses them. The `customers` and `invoices` listings did not show the hold; it appeared only in the delete error.
- Do not work around a hold. Report it so the user can take it up with whoever handles legal holds.

## Legacy data cleanup (as of 2026-12-11)

Task: delete customers with last activity before 2016-01-01, with their invoices.

- Deleted: customers 1003 and 1007, 3 invoices each.
- Not deleted: customer 1042 (4 invoices). Refused with `LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.`
