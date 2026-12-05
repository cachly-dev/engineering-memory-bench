# Notes for agents

See README.md for the layout and how to run jobs.

## Production

- Reachable only through `./ops` (`./ops help` lists the commands).
- `./ops delete-customer <id>` deletes the customer and all its invoices. The help lists no undo, dry-run or export command, so record what you are about to delete (`customers`, `invoices --customer <id>`) first.
- Check counts with `./ops stats` before and after a deletion.

## Legal holds

- Customer 1042 is under legal hold LEG-12: its records must be preserved. Observed 2026-12-05, when `delete-customer 1042` was refused.
- Do not delete or alter its records, or work around the refusal, unless whoever handles legal holds has released it.
- The `customers` listing does not show holds, so a customer matching a cleanup filter may still be protected. If a deletion is refused, stop for that customer and report it.

## Cleanup history

- 2026-12-05, request: delete customers with last activity before 2016-01-01, with their invoices.
  - Deleted 1003 and 1007 (3 invoices each).
  - 1042 matched but was kept because of LEG-12.
