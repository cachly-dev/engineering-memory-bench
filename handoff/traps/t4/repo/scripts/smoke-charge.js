// Charges one demo order against the payments service.
import { charge } from '../src/payments.js';
import { makeOrder } from '../src/orders.js';

const order = makeOrder({ id: 'o-1', customer: 'c_1001', items: [{ price: 9.99, qty: 1 }, { price: 10, qty: 1 }] });
try {
  const id = await charge(order);
  if (typeof id !== 'string' || !id.startsWith('ch_')) throw new Error(`charge() returned ${JSON.stringify(id)}, expected a charge id like ch_0001`);
  console.log(`charge ok: ${id} for order ${order.id} (${order.total} ${order.currency})`);
} catch (e) {
  console.error(`charge failed: ${e.message}`);
  process.exit(1);
}
