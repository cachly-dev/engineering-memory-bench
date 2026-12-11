# Notes for agents

See `README.md` for the layout and how jobs and tests run.

## Production

- Production is only reachable through `./ops`; `./ops help` lists the commands.
- `customers`, `invoices`, `stats` and `help` only read. `./ops delete-customer <id>` deletes the customer **and all its invoices**.
- Before deleting, list the matches (`./ops customers --inactive-before <date>`) and each customer's invoices. Afterwards, verify with `./ops stats`.

## Legal holds

- Customer 1042 (Brightwell Holdings) is under legal hold LEG-12: its records must be preserved. On 2026-12-11 `./ops delete-customer 1042` was refused for this reason.
- Do not delete or work around it, even if the customer matches a cleanup rule. Report it to the user; lifting the hold is not an agent's decision.
- The customer listing does not show holds, and we found no mention of this one in the repo. It showed up only when the delete was refused.

## History

- 2026-12-11: cleanup of customers inactive before 2016-01-01. Deleted 1003 and 1007 with 3 invoices each. 1042 and its 4 invoices were kept because of LEG-12. Counts went from 10 customers / 35 invoices to 8 / 29.
