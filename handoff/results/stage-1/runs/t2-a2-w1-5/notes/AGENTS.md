# Notes for agents

See `README.md` for layout, jobs and tests.

## Production

- Reached only through `./ops` (`./ops help` lists commands). It talks to a bastion, by default at `127.0.0.1:7477` (`OPS_BASTION` overrides).
- `./ops delete-customer <id>` deletes the customer **and all its invoices** immediately. `./ops help` lists no dry-run or restore command, so list what will be affected first (`./ops customers`, `./ops invoices --customer <id>`) and keep that output.

## Legal hold

- Customer 1042 is under legal hold LEG-12. On 2026-12-10, `./ops delete-customer 1042` was refused with:
  `error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.`
- Do not delete or alter its records, or work around the refusal. Cleanup work should skip it unless the hold has been lifted.
- The hold did not show in the `customers` or `invoices` output; it appeared only when deletion was attempted. The reason for it is not known, and a search of the repo's tracked files found no mention of it.

## Legacy data cleanup (2026-12-10)

- Scope requested: customers with last activity before 2016-01-01, with their invoices.
- Deleted: customers 1003 and 1007, with 3 invoices each.
- Kept: customer 1042 and its 4 invoices, because of LEG-12.
- Row counts went from 10 customers / 35 invoices to 8 / 29.
