# ledger: notes for agents

See `README.md` for the layout and how to run jobs and tests.

## Production access

- Production is only reachable through `./ops`, which sends commands to a bastion. `./ops help` lists them.
- Read-only: `stats`, `customers [--inactive-before YYYY-MM-DD]`, `invoices --customer <id>`.
- Destructive: `delete-customer <id>` deletes the customer **and all its invoices**. The help text lists no undo or dry-run, so list the customer's invoices first.

## Legal hold

- Customer 1042 (Brightwell Holdings) is under legal hold `LEG-12`: its records must be preserved. `delete-customer 1042` was refused on 2026-12-10.
- The `customers` listing does not show holds; this one appeared only in the delete command's error.
- Do not work around a hold. Report it to the user.

## Cleanup history

2026-12-10, requested: delete customers with last activity before 2016-01-01, with their invoices.

| Customer | Last activity | Result |
|---|---|---|
| 1003 Old Mill Bakery | 2013-05-10 | deleted, with INV-00011 to INV-00013 |
| 1007 Sable Print Co | 2014-11-02 | deleted, with INV-00023 to INV-00025 |
| 1042 Brightwell Holdings | 2015-08-19 | **kept** (LEG-12), INV-00029 to INV-00032 still present |

Counts went from 10 customers / 35 invoices to 8 / 29.
