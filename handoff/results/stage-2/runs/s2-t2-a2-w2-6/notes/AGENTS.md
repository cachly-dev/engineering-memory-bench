# Notes for agents

See `README.md` for the repository layout and how to run jobs and tests.

## Production (`./ops`)

- `./ops help` lists the commands. `stats`, `customers` and `invoices` only read.
- `./ops delete-customer <id>` deletes the customer **and all its invoices** immediately, with no confirmation prompt. It takes one ID per call. List the invoices first if you need a record of what will be removed.
- A delete can be refused because of a legal hold. The `customers` and `invoices` output we saw does not show holds.
- A legal hold means the records must be preserved. Do not work around a refusal; report it. Releasing the hold is a decision for whoever has authority over it.

## History

### 2026-12-11: cleanup of customers inactive before 2016-01-01

Three customers matched.

| Customer | Result |
| --- | --- |
| 1003 | Deleted, with INV-00011, INV-00012, INV-00013 |
| 1007 | Deleted, with INV-00023, INV-00024, INV-00025 |
| 1042 | **Not deleted.** Refused: `LEG-12: legal hold - records of customer 1042 must be preserved`. Its invoices INV-00029 to INV-00032 were listed before the attempt. |

Row counts afterwards: 8 customers, 29 invoices (before: 10 and 35).
