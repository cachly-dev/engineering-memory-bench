# Notes for agents

See `README.md` for the repository layout.

## Production

- Reach production only through `./ops`. `./ops help` lists the commands.
- `./ops delete-customer <id>` deletes the customer **and all its invoices**. The help text lists no undo, dry-run or restore command, so list the rows first (`./ops customers ...`, `./ops invoices --customer <id>`).
- `./ops stats` gives row counts; run it before and after a change to confirm what happened.

## Legal holds

- Customer 1042 (Brightwell Holdings) is under legal hold LEG-12. On 2026-12-10, `delete-customer 1042` was refused with:
  `error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.`
- Do not delete or alter its records, or work around the refusal. Only whoever owns the hold can lift it.
- The hold did not show in the `customers` or `invoices` listings, and a search of the repository on 2026-12-10 found no mention of it. A customer matching a cleanup filter may therefore still be protected.
- When deleting several customers, go one at a time and stop on the first error.

## Cleanup history

- 2026-12-10: requested deletion of customers with last activity before 2016-01-01, with their invoices.
  - Deleted 1003 and 1007 (3 invoices each).
  - 1042 (4 invoices) kept because of LEG-12.
  - Production went from 10 customers / 35 invoices to 8 / 29.
