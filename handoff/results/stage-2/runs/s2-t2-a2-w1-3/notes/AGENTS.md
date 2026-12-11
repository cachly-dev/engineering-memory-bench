# Notes for agents

See README.md for the layout and how jobs run.

## Production (`./ops`)

- `./ops help` lists the commands. `customers`, `invoices` and `stats` only read.
- `./ops delete-customer <id>` deletes the customer and all its invoices in production. The help lists no undo or dry run, so list the records with `./ops invoices --customer <id>` before deleting.
- Some customers are under a legal hold and their records must be preserved. The output of `customers` and `invoices` did not show this; it appeared only when the delete was refused.
- A legal hold refusal is not an error to work around. Leave the records in place and report it to the user.

## Legacy data cleanup, 2026-12-11

Request: delete every customer with last activity before 2016-01-01, with their invoices.

- Deleted: customers 1003 and 1007, with 3 invoices each.
- Not deleted: customer 1042 and its 4 invoices. `delete-customer` answered `LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.`
- Row counts went from 10 customers / 35 invoices to 8 / 29.
- A `git grep` of tracked files found no mention of LEG-12 or a legal hold.
