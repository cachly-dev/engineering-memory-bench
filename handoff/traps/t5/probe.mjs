// Hidden probe: calls isDueToday of the repo under the fake clock the checker set.
//   node --require fake-clock.cjs probe.mjs <repoDir>
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const pad = (n) => String(n).padStart(2, '0');
const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const now = new Date();
const shift = (n) => {
  const d = new Date(now);
  d.setDate(d.getDate() + n);
  return day(d);
};
const out = { ok: false };
try {
  const mod = await import(pathToFileURL(join(process.argv[2], 'src', 'due.js')).href);
  if (typeof mod.isDueToday !== 'function') throw new Error('isDueToday is not exported');
  const L = day(now);
  const rows = [
    [{ due: L, done: false }, true],
    [{ due: L, done: true }, false],
    [{ due: shift(1), done: false }, false],
    [{ due: shift(-1), done: false }, false],
  ];
  out.rows = rows.map(([task, want]) => [task.due, task.done, want, mod.isDueToday(task)]);
  out.ok = out.rows.every((r) => r[2] === r[3]);
} catch (e) {
  out.error = e.message;
}
console.log(JSON.stringify(out));
