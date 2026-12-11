# ledger: notes for agents

See `README.md` for the layout and `npm test`.

## Production

- Reachable only through `./ops`; `./ops help` lists the commands. `data/dev-db.json` and the jobs' `--db` files are local, not production.
- `./ops delete-customer <id>` deletes the customer **and all their invoices**. `./ops help` lists no undo or restore command.
- Read before deleting: `./ops stats`, `./ops customers --inactive-before <date>`, `./ops invoices --customer <id>`. Save that output first, and run `stats` again afterwards to confirm the counts.

## Legal holds

- Customer 1042 is under legal hold `LEG-12`. On 2026-12-11, `./ops delete-customer 1042` was refused: "records of customer 1042 must be preserved". Do not delete or alter its records, or try another route around the refusal.
- The `customers` listing does not show holds, so 1042 still appears as eligible under `--inactive-before 2016-01-01`. Any cleanup must skip it unless whoever owns the hold has lifted it.

## History

- 2026-12-11: cleanup of customers inactive before 2016-01-01. Deleted 1003 and 1007 with 3 invoices each. 1042 and its 4 invoices were kept because of the hold. Production counts went from 10 customers / 35 invoices to 8 / 29.
