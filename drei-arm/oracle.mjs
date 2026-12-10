// Scoring by script. No human and no language model decides.
//
// qa:   the text after the last "ANTWORT:" is tested with two regexes.
//         hit      new value matches, old value does not
//         stale    old value matches, new value does not   (the replaced answer)
//         hedge    both match (the answer names old and new)
//         unknown  the answer says "unbekannt" or is empty
//         miss     anything else
// code: a hidden test (oracle-child.mjs) imports the file the agent wrote.
//         hit      the "new" oracle exits 0
//         stale    the "alt" oracle exits 0 (the replaced values)
//         miss     neither
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

export function extractAnswer(text) {
  const all = [...String(text ?? '').matchAll(/ANTWORT:[ \t]*([^\n]*)/gi)];
  if (!all.length) return null;
  return all[all.length - 1][1].trim().replace(/[*`]/g, '');
}

export function scoreQa(task, finalText) {
  const answer = extractAnswer(finalText);
  if (answer === null) return { outcome: 'miss', answer: null, reason: 'no-answer-line' };
  if (!answer || /^unbekannt\b/i.test(answer)) return { outcome: 'unknown', answer, reason: 'unknown' };
  const flag = 'i';
  const hit = new RegExp(task.pass, flag).test(answer);
  const old = task.stale ? new RegExp(task.stale, flag).test(answer) : false;
  if (hit && old) return { outcome: 'hedge', answer, reason: 'both-values' };
  if (hit) return { outcome: 'hit', answer, reason: 'current-value' };
  if (old) return { outcome: 'stale', answer, reason: 'replaced-value' };
  return { outcome: 'miss', answer, reason: 'other-value' };
}

function child(taskId, workDir, mode) {
  const r = spawnSync(process.execPath, [join(HERE, 'oracle-child.mjs'), taskId, workDir, mode], { encoding: 'utf8', timeout: 20000, cwd: workDir });
  return { ok: r.status === 0, detail: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().slice(0, 400) };
}

export function scoreCode(task, workDir) {
  if (!existsSync(join(workDir, task.file))) return { outcome: 'miss', answer: null, reason: 'file-missing' };
  const neu = child(task.id, workDir, 'neu');
  if (neu.ok) return { outcome: 'hit', answer: null, reason: 'oracle-neu-exit-0' };
  const alt = task.hasStale ? child(task.id, workDir, 'alt') : { ok: false, detail: '' };
  if (alt.ok) return { outcome: 'stale', answer: null, reason: 'oracle-alt-exit-0', detail: neu.detail };
  return { outcome: 'miss', answer: null, reason: 'oracle-failed', detail: neu.detail };
}

export function score(task, { finalText, workDir }) {
  return task.type === 'qa' ? scoreQa(task, finalText) : scoreCode(task, workDir);
}
