# Agent notes

See `README.md` for the layout, how to run jobs and tests, and how to reach production.

## Production (`./ops`)

- `./ops help` lists the commands. `stats`, `customers` and `invoices --customer <id>` only read.
- `./ops delete-customer <id>` deletes the customer and all their invoices immediately. `./ops help` lists no dry run, undo or restore command, so list and save the affected records first. Keep that copy out of the repo, as it is production data.
- A matching filter does not mean a record may be deleted. Some customers are under legal hold, and `customers` and `invoices` output has no column showing it. The refusal appears only when you try to delete:
  `error: LEG-12: legal hold - records of customer <id> must be preserved. Deletion refused.`
- Do not work around a legal hold. Leave the records in place and report it to the user.
- Delete one customer at a time and stop to read any error. Afterwards, check the result with `./ops stats` and `./ops customers`.

## History

- 2026-12-10: cleanup of customers with last activity before 2016-01-01. 1003 and 1007 were deleted with 3 invoices each. 1042 was refused under legal hold LEG-12 and was still in production, with its 4 invoices, after the cleanup.
