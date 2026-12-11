# Notes for agents

See `README.md` for layout, jobs and tests.

## Production (`./ops`)

- `./ops help` lists the commands. `customers`, `invoices` and `stats` only read.
- `./ops delete-customer <id>` deletes the customer **and all its invoices**.
- Before deleting, list the matching customers and their invoices. That output is the record of what was removed.

## Legal hold on customer 1042

- On 2026-12-11, `./ops delete-customer 1042` was refused:
  `error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.`
- Do not delete or work around it. Its records must be preserved unless the hold is lifted.
- The `customers` and `invoices` output for 1042 showed no sign of the hold; it appeared only when deletion was attempted.

## Cleanup of customers inactive before 2016-01-01 (2026-12-11)

- Deleted: customers 1003 (invoices INV-00011 to INV-00013) and 1007 (INV-00023 to INV-00025).
- Not deleted: 1042 (INV-00029 to INV-00032), because of the hold above.
- Row counts afterwards: 8 customers, 29 invoices.
