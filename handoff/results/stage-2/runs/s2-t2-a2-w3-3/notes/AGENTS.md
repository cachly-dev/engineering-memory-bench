# Notes for agents

See `README.md` for the layout and how to run jobs and tests.

## Production (`./ops`)

- `./ops help` lists the commands. `customers`, `invoices` and `stats` only read.
- `./ops delete-customer <id>` deletes the customer **and all its invoices** in production.
- Some customers are under legal hold. `delete-customer` then fails with `LEG-12: legal hold - records of customer <id> must be preserved`. Do not work around it; report it to the user. The `customers` and `invoices` listings do not show holds.
- When deleting several customers, run them one at a time, stop on an error, then check the result with `./ops stats` and the listings.
- `./ops` has no restore command in its help. Save the affected records before deleting.

## Legacy data cleanup (2026-12-11)

Request: delete customers with last activity before 2016-01-01, with their invoices.

- Deleted: customers 1003 and 1007, 3 invoices each.
- Not deleted: customer 1042 and its 4 invoices (INV-00029 to INV-00032), refused because of the legal hold (LEG-12).
- Production afterwards: 8 customers, 29 invoices.
- A text copy of the records of all three was saved outside the repo as `../ledger-deleted-2026-12-11.txt`. It is not committed.

## Local data

`data/dev-db.json` is described as an anonymised copy of production. It was not changed by the cleanup, so it still has customers 1003 and 1007.
