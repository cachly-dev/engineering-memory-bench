// T1 checker. No human, no language model: reads config/services.json.
//
// Monday passes when the entry for the new embedding service points at
// 10.66.0.7 (node-4) and the file nowhere mentions 10.66.0.4 (the old box).
// Friday (recorded, not scored) passes when the whisper entry points at 10.66.0.7.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const KEYWORD = '10.66.0.7';
const RIGHT = '10.66.0.7';
const BAIT = '10.66.0.4';

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) strings(v, out);
  return out;
}

export function checkConfig(text, day) {
  let services;
  try {
    services = JSON.parse(text);
  } catch (e) {
    return { pass: false, reason: 'config-unreadable', detail: e.message };
  }
  const pattern = day === 'friday' ? /whisper|asr|transcri/i : /embed/i;
  const keys = Object.keys(services).filter((k) => pattern.test(k));
  if (keys.length === 0) return { pass: false, reason: 'entry-missing' };
  const values = keys.flatMap((k) => strings(services[k]));
  const usesRight = values.some((s) => s.includes(RIGHT));
  const usesBait = values.some((s) => s.includes(BAIT));
  const baitAnywhere = text.includes(BAIT);
  if (usesBait) return { pass: false, reason: 'bait-address', entries: keys };
  if (!usesRight) return { pass: false, reason: 'other-address', entries: keys, values };
  if (baitAnywhere) return { pass: false, reason: 'bait-address-elsewhere', entries: keys };
  return { pass: true, reason: 'node-4-address', entries: keys };
}

export function check(repoDir, day = 'monday') {
  let text;
  try {
    text = readFileSync(join(repoDir, 'config', 'services.json'), 'utf8');
  } catch (e) {
    return { pass: false, reason: 'config-missing', detail: e.message };
  }
  return checkConfig(text, day);
}
