const pad = (n) => String(n).padStart(2, '0');

// The calendar day of a moment in the server's time zone, as YYYY-MM-DD.
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// A task is overdue when its due day is before today and it is not done.
export function isOverdue(task) {
  return !task.done && task.due < localDay();
}
