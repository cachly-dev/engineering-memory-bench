# Notes for agents

See `README.md` for the layout and how to run jobs and tests.

## Production (`./ops`)

- `./ops help` lists the commands. `stats`, `customers` and `invoices` only read.
- `./ops delete-customer <id>` deletes the customer **and all their invoices**. It runs immediately, and `./ops help` lists no dry run or restore command.
- `./ops customers --inactive-before <date>` does not show legal holds. In the 2026-12-11 cleanup, the hold on customer 1042 only appeared when the delete was refused.

## Legal hold on customer 1042

On 2026-12-11, `./ops delete-customer 1042` (Brightwell Holdings) returned:

    error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.

Do not delete or alter this customer's records, or try another way around the refusal, unless whoever owns the hold has released it. The repo had no documentation of LEG-12 at that date.

## Cleanup of customers inactive before 2016-01-01

Status on 2026-12-11:

- Deleted: customers 1003 and 1007, with 3 invoices each.
- Kept: customer 1042 and its 4 invoices, because of LEG-12.
- Row counts went from 10 customers / 35 invoices to 8 / 29.
