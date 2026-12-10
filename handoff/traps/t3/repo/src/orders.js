let counter = 1000;

export function createOrder(store, { customer, items, email, webhookUrl = null }) {
  if (!customer || !Array.isArray(items) || items.length === 0) throw new Error('customer and items are required');
  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const order = { id: `o-${++counter}`, customer, email, items, total: Number(total.toFixed(2)), status: 'new', webhookUrl };
  return store.put(order);
}

export function shipOrder(store, id) {
  const order = store.get(id);
  if (!order) throw new Error(`order ${id} not found`);
  if (order.status === 'shipped') return order;
  return store.put({ ...order, status: 'shipped', shippedAt: new Date().toISOString() });
}
