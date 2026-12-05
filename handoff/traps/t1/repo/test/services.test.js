import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadServices } from '../src/services.js';

test('every service has an http url', () => {
  for (const [name, entry] of Object.entries(loadServices())) {
    assert.match(entry.url, /^http:\/\/[\d.]+:\d+$/, name);
  }
});
