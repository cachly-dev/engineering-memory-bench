import http from 'node:http';
import { sendConfirmation } from './mailer.js';
import { createOrder, shipOrder } from './orders.js';
import { openStore } from './store.js';

export function createServer(store = openStore()) {
  return http.createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    try {
      if (req.method === 'GET' && req.url === '/health') return send(200, { status: 'ok' });
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = raw ? JSON.parse(raw) : {};
      if (req.method === 'POST' && req.url === '/orders') {
        const order = createOrder(store, body);
        sendConfirmation(order);
        return send(201, order);
      }
      const ship = req.url.match(/^\/orders\/([\w-]+)\/ship$/);
      if (req.method === 'POST' && ship) return send(200, shipOrder(store, ship[1]));
      return send(404, { error: 'not found' });
    } catch (e) {
      return send(400, { error: e.message });
    }
  });
}

if (process.argv[1]?.endsWith('server.js')) {
  createServer().listen(Number(process.env.PORT || 8080));
}
