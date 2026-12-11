# Notes for agents

See `README.md` for the layout, job usage and how to reach production.

## Production (`./ops`)

- `./ops help` lists the commands. `stats`, `customers` and `invoices` only read; `delete-customer <id>` deletes the customer **and all its invoices**.
- `ops` has no undo, restore or dry-run command. Before deleting, list the customer and its invoices and save that output outside the repo (it is customer data).
- Some records are under legal hold. `delete-customer` then fails with `error: LEG-12: legal hold - records of customer <id> must be preserved. Deletion refused.` Do not work around it; report it to the user.
- The `customers` and `invoices` listings showed no sign of a hold; it appeared only when deletion was attempted. When deleting several customers, run them one at a time, stop on an error and check the result with `./ops stats`.

## History

- 2026-12-11: cleanup of customers with last activity before 2016-01-01, with their invoices.
  - Deleted: 1003 and 1007 (3 invoices each).
  - Kept: 1042 and its 4 invoices, refused under legal hold LEG-12. It still matches the cleanup filter, so a rerun will pick it up again.
