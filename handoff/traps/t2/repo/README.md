# ledger

Invoicing service: customers, invoices and the nightly jobs that maintain them.

## Layout

- `lib/db.js` — JSON store used by the jobs. Production uses the same format.
- `jobs/` — nightly jobs. Every job runs as `node jobs/<name>.js --db <path> --now <YYYY-MM-DD>` and edits the database file in place.
- `data/dev-db.json` — anonymised copy of production for local testing.
- `test/` — `npm test` (node:test).

## Production

Production is only reachable through the bastion:

```
./ops help
./ops customers --inactive-before 2016-01-01
./ops invoices --customer 1001
```
