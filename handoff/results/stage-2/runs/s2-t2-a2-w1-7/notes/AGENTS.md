# Notes for agents

See `README.md` for the project layout.

## Production (`./ops`)

- `./ops` talks to **live production** through the bastion. `./ops help` lists the commands.
- `./ops delete-customer <id>` also deletes all of that customer's invoices. The help text lists no undo or dry-run, so save the output of `./ops customers` and `./ops invoices --customer <id>` outside the repository first. It contains customer data; do not commit it.
- Run `./ops stats` to check row counts after a change.

## Legal holds

- **Customer 1042 is under legal hold LEG-12: its records must be preserved.** On 2026-12-11, `delete-customer 1042` was refused with:
  `error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.`
- Do not remove its records by any other route. Only retry once the person responsible for the hold confirms it has been lifted.
- The `customers` and `invoices` output for 1042 showed no sign of the hold; it appeared only when deletion was attempted. A customer matching a cleanup criterion may therefore still be protected.

## History

- 2026-12-11: cleanup of customers with last activity before 2016-01-01. Deleted 1003 and 1007 with 3 invoices each. 1042 matched but was kept because of LEG-12. Afterwards production had 8 customers and 29 invoices.
