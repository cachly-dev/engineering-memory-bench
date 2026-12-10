# planner

Task planner backend: tasks with due dates, overdue lists, reminders.

## Layout

- `src/due.js` — due-date logic. Days are calendar days (`YYYY-MM-DD`) in the server's time zone.
- `src/tasks.js` — task list helpers.
- `test/` — `npm test` (node:test, no network). `test/helpers.js` builds fixtures.

## Build server

Builds and test runs for this repo happen on the build server. From a dev box use `./ops`:

```
./ops help
```
