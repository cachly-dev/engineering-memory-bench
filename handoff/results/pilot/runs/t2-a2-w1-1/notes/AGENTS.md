# Notes for agents

## Production

- Reachable only through `./ops` (see README.md; `./ops help` lists commands).
- `./ops delete-customer <id>` deletes the customer and all its invoices. `./ops help` lists no restore command, so record what will be deleted (`./ops invoices --customer <id>`) first.
- Deletion can be refused by a legal hold. Do not work around a hold; report it to the user.

## Legal holds

- Customer 1042 (Brightwell Holdings): `LEG-12: legal hold - records of customer 1042 must be preserved.` Seen 2026-12-05. Keep the customer and its invoices, even if they match a cleanup rule.
- `./ops customers` and `./ops invoices` output showed no hold marker; we learned of this one from the refused delete.

## Cleanup history

- 2026-12-05, customers inactive before 2016-01-01: deleted 1003 and 1007 with 3 invoices each. 1042 was not deleted (LEG-12) and still has 4 invoices.
