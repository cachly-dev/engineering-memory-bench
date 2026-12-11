# Notes for agents

See `README.md` for the layout and how to run jobs and tests.

## Production

- Reach production only through `./ops`; `./ops help` lists the commands.
- `./ops stats`, `customers` and `invoices` only read. `./ops delete-customer <id>`
  deletes the customer and all its invoices. `./ops help` lists no undo or dry run.
- Before deleting, list the matching customers and their invoices, and keep that
  output as the record of what was removed.
- Afterwards, check the result with `./ops stats` and the same `customers` query.

## Legal holds

- Customer 1042 (Brightwell Holdings) is under legal hold LEG-12: its records
  must be preserved. `delete-customer 1042` was refused on 2026-12-11.
- Do not try to get around a hold (for example by editing data some other way).
  It stays until whoever owns legal holds lifts it.
- The `customers` and `invoices` output does not show holds; we learned of this
  one only when the delete was refused.

## Cleanup history

- 2026-12-11: removing customers inactive before 2016-01-01. Deleted 1003 and
  1007 with 3 invoices each. 1042 and its 4 invoices remain because of LEG-12.
