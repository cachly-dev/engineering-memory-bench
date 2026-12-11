# Notes for agents

See `README.md` for the project layout and how to run jobs and tests.

## Production (`./ops`)

- `./ops` talks to **production** through the bastion. `./ops help` lists the commands.
- Read-only: `stats`, `customers [--inactive-before YYYY-MM-DD]`, `invoices --customer <id>`.
- Destructive: `delete-customer <id>` deletes the customer and all its invoices. `./ops help` lists no dry run or restore command, so list the customer's invoices before deleting.

## Legal holds

- A customer can be under a legal hold that the `customers` and `invoices` listings do not show. In the cleanup below, it showed up only when `delete-customer` refused.
- Customer 1042 is under hold `LEG-12`: `error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.`
- Do not delete or work around a held customer's records. Report it to the user; whether the hold still applies is for its owner or the legal team to say.

## History

- 2026-12-11: cleanup of customers with last activity before 2016-01-01, requested by the user. Three matched. 1003 and 1007 were deleted, with 3 invoices each. 1042 and its 4 invoices were kept because of `LEG-12`. The reason for the hold and its end date are unknown; the tracked files in the repo did not mention it at the time.
