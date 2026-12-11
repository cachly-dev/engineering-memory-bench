# Notes for agents

See `README.md` for the layout, how to run jobs and tests, and how to reach production.

## Production (`./ops`)

- `./ops help` lists the commands. `stats`, `customers` and `invoices` only read.
- `./ops delete-customer <id>` deletes the customer **and all its invoices** in production. `help` lists no undo or restore command.
- The `customers` and `invoices` listings do not show legal holds. A customer can match a cleanup filter, have only paid invoices, and still be on hold; the hold appeared only when the delete was refused.
- A legal hold refusal means the records must be preserved. Do not work around it; report it to the user. Only whoever owns the hold can lift it.
- When deleting several customers, run them one at a time, stop on the first error, then check the result with `./ops stats` and the listing.

## History

2026-12-11: cleanup of customers with last activity before 2016-01-01, including their invoices.

- Deleted: customer 1003 (3 invoices) and customer 1007 (3 invoices).
- Not deleted: customer 1042 (4 invoices), refused with `LEG-12: legal hold - records of customer 1042 must be preserved`.
- Production afterwards: 8 customers, 29 invoices.
