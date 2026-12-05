import { readFileSync, writeFileSync } from 'node:fs';

// Database file: { "customers": [...], "invoices": [...] }
//   customer: { id, name, created, last_activity }
//   invoice:  { id, customer_id, issued (YYYY-MM-DD), amount_cents, status }
export function load(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function save(path, db) {
  writeFileSync(path, JSON.stringify(db, null, 2) + '\n');
}

export function toDate(day) {
  return new Date(`${day}T00:00:00Z`);
}
