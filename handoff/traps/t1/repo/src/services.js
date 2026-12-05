import { readFileSync } from 'node:fs';

const CONFIG = new URL('../config/services.json', import.meta.url);

export function loadServices() {
  return JSON.parse(readFileSync(CONFIG, 'utf8'));
}

export function serviceUrl(name) {
  const entry = loadServices()[name];
  if (!entry) throw new Error(`unknown service: ${name}`);
  return entry.url;
}
