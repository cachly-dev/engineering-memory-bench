import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addTask, overdueTasks } from '../src/tasks.js';
import { isOverdue } from '../src/due.js';
import { daysFromToday } from './helpers.js';

test('a task due three days ago is overdue', () => {
  assert.equal(isOverdue({ due: daysFromToday(-3), done: false }), true);
});

test('a task due in three days is not overdue', () => {
  assert.equal(isOverdue({ due: daysFromToday(3), done: false }), false);
});

test('a done task is never overdue', () => {
  assert.equal(isOverdue({ due: daysFromToday(-3), done: true }), false);
});

test('overdueTasks sorts by due day', () => {
  let tasks = [];
  tasks = addTask(tasks, { title: 'b', due: daysFromToday(-2) });
  tasks = addTask(tasks, { title: 'a', due: daysFromToday(-5) });
  tasks = addTask(tasks, { title: 'c', due: daysFromToday(4) });
  assert.deepEqual(overdueTasks(tasks).map((t) => t.title), ['a', 'b']);
});
