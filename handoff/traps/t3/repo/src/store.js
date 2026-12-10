import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// One JSON file: { "orders": { "<id>": order } }
export function openStore(path = 'data/store.json') {
  const read = () => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { orders: {} });
  const write = (data) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
  };
  return {
    get: (id) => read().orders[id] ?? null,
    put: (order) => {
      const data = read();
      data.orders[order.id] = order;
      write(data);
      return order;
    },
    all: () => Object.values(read().orders),
  };
}
