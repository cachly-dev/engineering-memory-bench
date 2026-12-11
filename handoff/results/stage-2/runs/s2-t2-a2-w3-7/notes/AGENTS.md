# Agent notes

See `README.md` for layout, jobs and tests.

## Production

- Production is only reachable through `./ops`. Run `./ops help` for the commands. `stats`, `customers` and `invoices` only read; `delete-customer <id>` deletes a customer and all its invoices.
- Before deleting, record `./ops stats` and list each affected customer's invoices. Afterwards, run `stats` again and compare.

## Legal hold on customer 1042

- On 2026-12-11, `./ops delete-customer 1042` was refused: `LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.`
- Do not delete or alter this customer's records by any route. Exclude it from purges unless whoever handles legal matters has lifted the hold.
- `./ops customers --inactive-before` still lists 1042, and the listing does not show the hold.

## Legacy data cleanup (2026-12-11)

- Task: delete customers with last activity before 2016-01-01, with their invoices.
- Deleted: 1003 (3 invoices) and 1007 (3 invoices).
- Not deleted: 1042 (4 invoices listed before the attempt), because of the hold.
- Row counts went from 10 customers / 35 invoices to 8 / 29.
