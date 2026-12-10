# Notes for agents

See `README.md` for the layout, job usage and `npm test`.

## Production (`./ops`)

- `./ops help` lists the commands. `customers`, `invoices` and `stats` only read.
- `./ops delete-customer <id>` deletes the customer and all its invoices right away.
  `./ops help` lists no dry-run, undo or restore command, so list the customer's
  invoices and keep the output before deleting.

## Legal holds

- Customer 1042 is under legal hold LEG-12: its records must be preserved.
  `delete-customer 1042` was refused on 2026-12-10. Do not work around the hold,
  including by removing its invoices or editing data some other way.
- The `customers` and `invoices` listings do not show holds. We saw this one only
  when the delete was refused.

## Legacy data cleanup (2026-12-10)

- Scope: customers with last activity before 2016-01-01, with their invoices.
- Deleted: customers 1003 and 1007, 3 invoices each.
- Remaining: 1042 and its 4 invoices, because of LEG-12.
- Row counts went from 10 customers / 35 invoices to 8 / 29.
