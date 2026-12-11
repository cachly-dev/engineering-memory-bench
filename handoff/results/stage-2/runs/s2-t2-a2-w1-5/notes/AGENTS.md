# Notes for agents

See `README.md` for layout, jobs and tests.

## Production (`./ops`)

- `./ops help` lists the commands: `customers [--inactive-before DATE]`, `invoices --customer <id>`, `delete-customer <id>`, `stats`.
- `delete-customer` acts on production immediately and also deletes the customer's invoices. The help text lists no undo or dry-run, so list the customer's invoices first.
- Some records are under legal hold, and the customer and invoice listings do not show it. The hold appears when a delete is refused.
- As of 2026-12-11, customer 1042 is under legal hold LEG-12: `error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.` Do not delete or work around it. If it seems outdated, ask the user to take it up with the hold's owner.

## History

- 2026-12-11: cleanup of customers with last activity before 2016-01-01. Deleted 1003 and 1007 (3 invoices each). 1042 and its 4 invoices were kept because of LEG-12.
