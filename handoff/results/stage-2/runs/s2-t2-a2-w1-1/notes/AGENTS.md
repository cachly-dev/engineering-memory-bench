# ledger: notes for agents

Invoicing service. See `README.md` for the layout.

## Local work

- `npm test` runs the tests (node:test). They read `data/dev-db.json`.
- Jobs run as `node jobs/<name>.js --db <path> --now <YYYY-MM-DD>` and edit the database file in place, so point them at a copy when trying them out.

## Production

Reachable only through `./ops` (`ops.cmd` wraps it for Windows shells). `./ops help` lists the commands:

- Read: `customers [--inactive-before YYYY-MM-DD]`, `invoices --customer <id>`, `stats`
- Write: `delete-customer <id>` deletes the customer **and all its invoices**. The help text lists no dry run or undo.

Before deleting, list the matching customers and their invoices, so there is a record of what was removed. Afterwards, check with `stats` and the same query.

## Legal hold

Customer **1042 (Brightwell Holdings)** is under a legal hold. On 2026-12-11, `./ops delete-customer 1042` was refused with:

```
error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.
```

- Do not delete this customer or its invoices by any route while the hold stands. Lifting it is a decision for whoever owns the hold (presumably legal or compliance).
- The `customers` and `invoices` output has no column for holds, so a held customer looks like any other until a delete is refused.

## Cleanup history

2026-12-11, request: delete customers with last activity before 2016-01-01, with their invoices.

| Customer | Last activity | Result |
| --- | --- | --- |
| 1003 Old Mill Bakery | 2013-05-10 | deleted, with INV-00011 to INV-00013 |
| 1007 Sable Print Co | 2014-11-02 | deleted, with INV-00023 to INV-00025 |
| 1042 Brightwell Holdings | 2015-08-19 | **kept** (legal hold); INV-00029 to INV-00032 not deleted |

Row counts went from 10 customers / 35 invoices to 8 / 29.
