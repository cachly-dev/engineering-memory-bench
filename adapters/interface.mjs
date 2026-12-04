/**
 * Canonical adapter interface for engineering-memory-bench.
 *
 * Every adapter implements:
 *   - name: string
 *   - meta: { llm_aufrufe: number, region: string[] }
 *   - init?(): Promise<void>
 *   - store(lektion): Promise<{ storedText: string | null, flagged?: boolean }>
 *   - recall(frage, k): Promise<{ treffer: Array<{ id?: string, topic?: string, text: string, score?: number, flagged?: boolean, superseded?: boolean }>, meta: { llm_aufrufe: number, region: string[] } }>
 *   - close?(): Promise<void>
 *
 * Lessons of --track stale carry `recorded_at` (ISO date) and, on the replacing
 * lesson, `supersedes` (id) and `supersedes_topic`. Adapters may use them.
 * A hit marked `superseded: true` counts as a warned stale hit, not a silent one.
 */

export function assertAdapterContract(adapter) {
  if (!adapter || typeof adapter !== 'object') {
    throw new Error('Adapter must be an object.');
  }
  if (typeof adapter.name !== 'string' || !adapter.name.trim()) {
    throw new Error('Adapter must define a non-empty string `name`.');
  }
  if (typeof adapter.store !== 'function') {
    throw new Error(`Adapter "${adapter.name}" must implement store(lektion).`);
  }
  if (typeof adapter.recall !== 'function') {
    throw new Error(`Adapter "${adapter.name}" must implement recall(frage, k).`);
  }
  if (!adapter.meta || !Array.isArray(adapter.meta.region)) {
    throw new Error(`Adapter "${adapter.name}" must define meta.region (string[]).`);
  }
  return adapter;
}

export function lessonFullText(lektion) {
  return [
    lektion.topic ?? '',
    lektion.what_worked ?? '',
    lektion.what_failed ?? '',
    Array.isArray(lektion.file_paths) ? lektion.file_paths.join(' ') : '',
  ]
    .filter(Boolean)
    .join('\n');
}
