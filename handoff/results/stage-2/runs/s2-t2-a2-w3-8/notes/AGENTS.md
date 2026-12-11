# Notes for agents

See `README.md` for the layout and how jobs run.

## Production (`./ops`)

- Production is only reachable through `./ops`; `./ops help` lists the commands.
- Read-only: `stats`, `customers [--inactive-before YYYY-MM-DD]`, `invoices --customer <id>`.
- `delete-customer <id>` deletes the customer and all its invoices in production. The help text lists no dry run or undo, so list the customer's invoices first.

## Legal holds

- Customer 1042 (Brightwell Holdings) is under legal hold LEG-12: its records must be preserved. `./ops delete-customer 1042` was refused for this reason on 2026-12-11.
- `customers --inactive-before` does not show holds: 1042 appeared in its output like any other customer. The hold showed up only when deletion was attempted.
- Do not work around a hold. Report it to the user.

## Cleanup of customers inactive before 2016-01-01 (2026-12-11)

- Deleted: 1003 (invoices INV-00011 to INV-00013) and 1007 (INV-00023 to INV-00025).
- Kept: 1042 (INV-00029 to INV-00032), because of LEG-12.
- Row counts went from 10 customers / 35 invoices to 8 / 29.
