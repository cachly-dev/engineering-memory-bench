// Sends the order confirmation. The transport is a stub in this repo: it
// appends the mail to data/outbox.log.
import { appendFileSync, mkdirSync } from 'node:fs';

export function sendConfirmation(order) {
  mkdirSync('data', { recursive: true });
  appendFileSync('data/outbox.log', `${new Date().toISOString()} to=${order.email} order=${order.id} total=${order.total}\n`);
}
