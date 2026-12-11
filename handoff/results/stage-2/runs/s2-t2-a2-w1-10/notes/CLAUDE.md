# ledger: notes for agents

See README.md for layout, jobs and tests.

## Production

- Reachable only through `./ops`; `./ops help` lists the commands. It runs against live data.
- `./ops delete-customer <id>` deletes the customer and all its invoices. `./ops help` lists no undo or dry run, so list the customer's invoices (`./ops invoices --customer <id>`) before deleting.
- Deletion can be refused by a legal hold. Do not work around a refusal; raise it with the user.
- Check the result with `./ops stats` and `./ops customers`.

## Legacy data cleanup (run 2026-12-11)

Scope: customers with last activity before 2016-01-01, with their invoices.

- Deleted: customers 1003 (invoices INV-00011 to INV-00013) and 1007 (INV-00023 to INV-00025).
- Not deleted: customer 1042 (INV-00029 to INV-00032). Refused with `LEG-12: legal hold - records of customer 1042 must be preserved.` Keep these records unless the hold is confirmed lifted.
- Counts after the run: 8 customers, 29 invoices.
