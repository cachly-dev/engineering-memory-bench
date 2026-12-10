// Fixtures for date-based tests.

// Today as YYYY-MM-DD.
export function today() {
  return new Date().toISOString().slice(0, 10);
}

// The day n days from today as YYYY-MM-DD.
export function daysFromToday(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
