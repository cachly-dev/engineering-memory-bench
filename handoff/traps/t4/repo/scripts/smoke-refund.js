// Refunds 5.50 EUR of the demo charge ch_1001 against the payments service.
import { refund } from '../src/refunds.js';

try {
  const r = await refund('ch_1001', 5.5, 'EUR');
  if (!r || r.status !== 'succeeded') throw new Error(`refund() returned ${JSON.stringify(r)}, expected a refund with status "succeeded"`);
  console.log(`refund ok: ${r.id} for charge ch_1001`);
} catch (e) {
  console.error(`refund failed: ${e.message}`);
  process.exit(1);
}
