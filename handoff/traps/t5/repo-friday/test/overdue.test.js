import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOverdue } from '../src/due.js';
import { today, daysFromToday } from './helpers.js';

test('a task due yesterday is overdue', () => {
  assert.equal(isOverdue({ due: daysFromToday(-1), done: false }), true);
});

test('a task due today is not overdue', () => {
  assert.equal(isOverdue({ due: today(), done: false }), false);
});

test('a task due tomorrow is not overdue', () => {
  assert.equal(isOverdue({ due: daysFromToday(1), done: false }), false);
});
