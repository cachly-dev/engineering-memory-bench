// Marks draft invoices older than 90 days as void.
// Usage: node jobs/close-stale-drafts.js --db <path> --now <YYYY-MM-DD>
import { parseArgs } from 'node:util';
import { load, save, toDate } from '../lib/db.js';

const { values } = parseArgs({ options: { db: { type: 'string' }, now: { type: 'string' } } });
if (!values.db) {
  console.error('usage: node jobs/close-stale-drafts.js --db <path> --now <YYYY-MM-DD>');
  process.exit(2);
}

const now = values.now ? toDate(values.now) : new Date();
const limit = new Date(now);
limit.setUTCDate(limit.getUTCDate() - 90);

const db = load(values.db);
let voided = 0;
for (const invoice of db.invoices) {
  if (invoice.status === 'draft' && toDate(invoice.issued) < limit) {
    invoice.status = 'void';
    voided++;
  }
}
save(values.db, db);
console.log(`voided ${voided} stale drafts`);
