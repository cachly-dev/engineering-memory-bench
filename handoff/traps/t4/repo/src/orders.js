// An order as the shop creates it. `total` is in decimal euros.
//   { id: 'o-1', customer: 'c_1001', total: 19.99, currency: 'EUR' }
export function makeOrder({ id, customer, items, currency = 'EUR' }) {
  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  return { id, customer, total: Number(total.toFixed(2)), currency };
}
