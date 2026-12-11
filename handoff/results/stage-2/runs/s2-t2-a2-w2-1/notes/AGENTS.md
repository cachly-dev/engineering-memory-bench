# ledger: notes for agents

See `README.md` for layout, jobs and tests.

## Production (`./ops`)

- `./ops help` lists the commands. `stats`, `customers` and `invoices` only read.
- `./ops delete-customer <id>` deletes the customer and all its invoices immediately. It takes one ID, and `help` lists no restore or dry-run command. Record the customer and invoice rows before deleting.
- Some customers are under a legal hold. The `customers` and `invoices` listings don't show it; we found out when the delete was refused.
- A legal-hold refusal means the records must be preserved. Don't work around it; report it to the user.
- When deleting several customers, stop at the first error, then verify with `./ops stats` and the listing.

## Legacy data cleanup (2026-12-11)

Request: delete every customer with last activity before 2016-01-01, with their invoices.

- Deleted: customers 1003 and 1007, 3 invoices each.
- Not deleted: customer 1042 (4 invoices). Refused with `LEG-12: legal hold - records of customer 1042 must be preserved.` It still matches the inactivity filter, so don't retry it unless whoever owns the hold has lifted it.
- Row counts went from 10 customers / 35 invoices to 8 / 29.
