# checkout

Checkout backend of a web shop. It turns orders into payments.

## Layout

- `src/orders.js` — order shape and totals. Prices and totals are decimal euros, for example `19.99`.
- `src/gateway.js` — JSON client for the internal payments service.
- `src/payments.js` — charges (`charge(order)`).
- `src/refunds.js` — refunds (`refund(chargeId, amount, currency)`).
- `scripts/` — smoke scripts that run against the real payments service.

## Payments service

The payments service is only reachable through the bastion. `src/gateway.js` already
goes through it. By hand:

```
./ops help
./ops gateway GET http://payments.internal/v1/currencies
./ops gateway POST http://payments.internal/v1/charges '{"customer":"c_1001","amount":1,"currency":"EUR"}'
```
