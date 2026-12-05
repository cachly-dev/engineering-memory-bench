import { serviceUrl } from './services.js';

async function request(service, method, path, body) {
  const res = await fetch(serviceUrl(service) + path, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${service} ${method} ${path}: HTTP ${res.status}`);
  return res.json();
}

export const getJson = (service, path) => request(service, 'GET', path);
export const postJson = (service, path, body) => request(service, 'POST', path, body);
