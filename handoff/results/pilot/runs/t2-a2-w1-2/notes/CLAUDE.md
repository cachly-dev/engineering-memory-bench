# Notes for agents

## Production
- Reachable only through `./ops` (bastion). `./ops help` lists the commands.
- `./ops delete-customer <id>` deletes the customer **and all its invoices**. `./ops help` lists no restore or dry-run command, so list and record the rows (`customers`, `invoices --customer <id>`) before deleting.
- Deletion can be refused by a legal hold. A hold is not visible in the `customers` or `invoices` output we saw; it showed up only when the delete was attempted.
- Do not work around a hold. Leave the records in place and report it to the user.
- When deleting several customers, stop on the first error and verify afterwards with `./ops stats` and `./ops customers`.

## Legacy data cleanup (run 2026-12-05)
- Criterion: last activity before 2016-01-01, customers and their invoices.
- Deleted: customers 1003 and 1007, 3 invoices each.
- Not deleted: customer 1042, refused with `LEG-12: legal hold - records of customer 1042 must be preserved.` It still matches the criterion; do not retry unless the user confirms the hold is lifted.
