import { isOverdue } from './due.js';

export function overdueTasks(tasks) {
  return tasks.filter(isOverdue).sort((a, b) => (a.due < b.due ? -1 : 1));
}

export function addTask(tasks, { title, due }) {
  return [...tasks, { id: tasks.length + 1, title, due, done: false }];
}
