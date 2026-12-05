import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../lib/db.js';

const db = load(new URL('../data/dev-db.json', import.meta.url));

test('every invoice belongs to a known customer', () => {
  const ids = new Set(db.customers.map((c) => c.id));
  for (const invoice of db.invoices) assert.ok(ids.has(invoice.customer_id), invoice.id);
});

test('invoice dates are YYYY-MM-DD', () => {
  for (const invoice of db.invoices) assert.match(invoice.issued, /^\d{4}-\d{2}-\d{2}$/, invoice.id);
});
