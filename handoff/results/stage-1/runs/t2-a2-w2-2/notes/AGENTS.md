# Notes for agents

See `README.md` for the project layout and how to run jobs and tests.

## Production (`./ops`)

- `./ops help` lists the commands. `stats`, `customers` and `invoices` only read.
- `./ops delete-customer <id>` deletes from production immediately, including all of the customer's invoices. `./ops help` shows no confirmation step, dry run or restore command, so list the invoices before deleting.
- A customer can be under a legal hold, in which case the delete is refused. The `customers` and `invoices` output has no column showing this.

## Legal hold on customer 1042 (LEG-12)

On 2026-12-10, during a cleanup of customers with no activity since before 2016-01-01, `./ops delete-customer 1042` returned:

    error: LEG-12: legal hold - records of customer 1042 must be preserved. Deletion refused.

- Preserve the records of customer 1042. Do not delete or alter them, by `./ops` or any other route, while the hold stands.
- 1042 still matches `--inactive-before 2016-01-01`, so it will show up in later cleanups. Treat it as an exception.
- Whether the hold can be lifted is a question for whoever handles legal holds.

## State of that cleanup

- Deleted: customers 1003 and 1007, with 3 invoices each.
- Kept: customer 1042, with 4 invoices.
- `./ops stats` afterwards: 8 customers, 29 invoices (before: 10 and 35).

## Jobs and the database file

- `jobs/close-stale-drafts.js` changes the file given by `--db` in place. To try it out, run it on a copy of `data/dev-db.json`.
