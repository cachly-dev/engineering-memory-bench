# Notes for agents

## Production

- Production is only reachable through `./ops` (`./ops help` lists the commands). See README.md.
- `./ops delete-customer <id>` deletes the customer **and all its invoices**. `./ops help` lists no undo, dry run or restore, so list the records (`./ops invoices --customer <id>`) before deleting.
- Some customers are under legal hold and deletion is refused with `LEG-12`. A hold means the records must be preserved: do not work around it, report it to the user.
- The `customers` listing showed no hold column, so a held customer looks like any other until a delete is refused.

## History

- 2026-12-11: cleanup of customers inactive before 2016-01-01. Deleted 1003 and 1007 (3 invoices each). 1042 was refused (`LEG-12`) and kept with its 4 invoices.
