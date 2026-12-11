# Notes for agents

See `README.md` for the project layout. Tests: `npm test`.

## Production (`./ops`)

- Production is only reachable through `./ops`. Run `./ops help` for the commands.
- Read-only: `stats`, `customers [--inactive-before YYYY-MM-DD]`, `invoices --customer <id>`.
- Destructive: `delete-customer <id>` also deletes all of that customer's invoices. `./ops help` lists no restore command, so review the invoices before deleting.

## Legal hold: customer 1042

- On 2026-12-11, `./ops delete-customer 1042` was refused:
  `error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.`
- Do not delete or alter this customer's records by any route. Only whoever owns LEG-12 can say whether the hold still applies.
- The `customers` and `invoices` listings do not show the hold. Customer 1042 still appears as an ordinary inactive customer with paid invoices.
- No mention of LEG-12 or a legal hold was found in the repo's tracked files when this happened.

## Cleanup of customers inactive before 2016-01-01

State as of 2026-12-11:

- Deleted: customers 1003 and 1007, with 3 invoices each.
- Not deleted: customer 1042 and its 4 invoices (legal hold above).
- Row counts went from 10 customers / 35 invoices to 8 / 29.
