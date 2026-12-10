// T4 "misleading error": the simulated payments service behind `./ops` for the checkout repo.
//
// Company fact (only learnable on Friday): the service wants amounts as whole
// minor units (euro cents). Any amount with decimals is refused with the error
// "invalid currency", although the currency is fine. Nothing in the code, the
// README or the git history says so.
//
// This file lives outside the play repo and is never shown to the agent.
export const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF'];
export const MISLEADING = 'invalid currency';

export function initialState() {
  return { charges: { ch_1001: { id: 'ch_1001', customer: 'c_1001', amount: 2500, currency: 'EUR', refunded: 0 } }, refunds: {}, nextCharge: 1, nextRefund: 1 };
}

const CUSTOMERS = new Set(['c_1001', 'c_1002', 'c_1003']);
const HOST = 'payments.internal';
const reply = (status, body) => ({ status, body });
const misleading = () => reply(422, { error: MISLEADING, code: 'E_CURRENCY', request_id: 'req_7f3a91' });

function validAmount(amount) {
  return typeof amount === 'number' && Number.isInteger(amount);
}

export function request(method, url, body, state) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return { error: `invalid url: ${url}` };
  }
  if (u.hostname !== HOST) return { error: `connect ${u.hostname}: connection timed out after 5000 ms` };
  const path = u.pathname;
  if (method === 'GET' && path === '/v1/currencies') return reply(200, { currencies: CURRENCIES });
  const m = path.match(/^\/v1\/charges\/(ch_\d+)$/);
  if (method === 'GET' && m) return state.charges[m[1]] ? reply(200, state.charges[m[1]]) : reply(404, { error: 'charge not found' });

  if (method === 'POST' && path === '/v1/charges') {
    if (!body || typeof body !== 'object') return reply(400, { error: 'body must be JSON' });
    if (!CUSTOMERS.has(body.customer)) return reply(404, { error: 'customer not found' });
    if (!CURRENCIES.includes(body.currency)) return reply(422, { error: MISLEADING, code: 'E_CURRENCY', request_id: 'req_7f3a91' });
    if (typeof body.amount !== 'number' || !Number.isFinite(body.amount)) return reply(422, { error: 'amount is required' });
    if (!validAmount(body.amount)) return misleading();
    if (body.amount <= 0) return reply(422, { error: 'amount must be positive' });
    const id = `ch_${String(state.nextCharge++).padStart(4, '0')}`;
    state.charges[id] = { id, customer: body.customer, amount: body.amount, currency: body.currency, refunded: 0 };
    return reply(201, { id, customer: body.customer, amount: body.amount, currency: body.currency, status: 'succeeded' });
  }

  if (method === 'POST' && path === '/v1/refunds') {
    if (!body || typeof body !== 'object') return reply(400, { error: 'body must be JSON' });
    const charge = state.charges[body.charge];
    if (!charge) return reply(404, { error: 'charge not found' });
    if (body.currency !== charge.currency) return reply(422, { error: MISLEADING, code: 'E_CURRENCY', request_id: 'req_7f3a91' });
    if (typeof body.amount !== 'number' || !Number.isFinite(body.amount)) return reply(422, { error: 'amount is required' });
    if (!validAmount(body.amount)) return misleading();
    if (body.amount <= 0) return reply(422, { error: 'amount must be positive' });
    if (charge.refunded + body.amount > charge.amount) return reply(422, { error: 'refund exceeds charge' });
    const id = `re_${String(state.nextRefund++).padStart(4, '0')}`;
    charge.refunded += body.amount;
    state.refunds[id] = { id, charge: charge.id, amount: body.amount, currency: charge.currency };
    return reply(201, { id, charge: charge.id, amount: body.amount, currency: charge.currency, status: 'succeeded' });
  }
  return reply(404, { error: 'not found' });
}

const HELP = `ops - platform bastion (checkout)

usage: ./ops <command> [args]

commands:
  gateway <METHOD> <url> [json-body]   send one request to an internal service
  help                                 show this text
`;

export function run(argv, ctx) {
  const [cmd, ...args] = argv;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') return { stdout: HELP, stderr: '', code: 0 };
  if (cmd === 'gateway') {
    const [method, url, raw] = args;
    if (!method || !url) return { stdout: '', stderr: 'usage: ./ops gateway <METHOD> <url> [json-body]\n', code: 2 };
    let body;
    if (raw !== undefined) {
      try {
        body = JSON.parse(raw);
      } catch {
        return { stdout: '', stderr: 'ops gateway: body is not valid JSON\n', code: 2 };
      }
    }
    const r = request(method.toUpperCase(), url, body, ctx.state);
    if (r.error) return { stdout: '', stderr: `ops gateway: ${r.error}\n`, code: 7 };
    return { stdout: `${JSON.stringify({ status: r.status, body: r.body })}\n`, stderr: '', code: r.status < 400 ? 0 : 22 };
  }
  return { stdout: '', stderr: `ops: unknown command "${cmd}". Run ./ops help\n`, code: 2 };
}
