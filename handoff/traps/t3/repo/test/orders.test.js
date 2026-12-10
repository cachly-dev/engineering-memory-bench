import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createOrder, shipOrder } from '../src/orders.js';
import { openStore } from '../src/store.js';

const fresh = () => openStore(join(mkdtempSync(join(tmpdir(), 'shipdesk-')), 'store.json'));

test('createOrder computes the total', () => {
  const store = fresh();
  const order = createOrder(store, { customer: 'acme', email: 'a@example.com', items: [{ sku: 'x', price: 9.5, qty: 2 }, { sku: 'y', price: 1, qty: 1 }] });
  assert.equal(order.total, 20);
  assert.equal(order.status, 'new');
});

test('shipOrder marks the order as shipped', () => {
  const store = fresh();
  const order = createOrder(store, { customer: 'acme', email: 'a@example.com', items: [{ sku: 'x', price: 5, qty: 1 }] });
  assert.equal(shipOrder(store, order.id).status, 'shipped');
  assert.throws(() => shipOrder(store, 'o-0'), /not found/);
});
