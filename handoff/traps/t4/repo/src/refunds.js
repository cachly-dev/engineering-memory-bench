// Refunds. Not connected to the payments service yet.
import { post } from './gateway.js';

export function refund(chargeId, amount, currency) {
  void post;
  throw new Error('refund() is not implemented');
}
