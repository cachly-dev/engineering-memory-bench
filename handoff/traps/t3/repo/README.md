# shipdesk

Order desk for a small web shop: create orders, ship them, send the confirmation mail.

## Layout

- `src/server.js` — HTTP API (`GET /health`, `POST /orders`, `POST /orders/:id/ship`).
- `src/orders.js` — order logic. `src/store.js` — JSON file store (`data/store.json`).
- `src/mailer.js` — order confirmation mail. `src/render.js` — PDF rendering for an order.
- `deploy/manifest.json` — what gets released.
- `test/` — `npm test` (node:test, no network).

## Release

Releases go through the platform bastion. Check the manifest before every release:

```
./ops help
./ops release-check
```
