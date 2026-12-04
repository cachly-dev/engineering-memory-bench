import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { loadDataset, runBenchmark } from '../runner.mjs';
import { lessonFullText } from '../adapters/interface.mjs';
import { createBadControlAdapter } from '../adapters/bad-control.mjs';
import { createBm25Adapter } from '../adapters/bm25.mjs';
import { createNoneAdapter } from '../adapters/none.mjs';

const RUNNER = fileURLToPath(new URL('../runner.mjs', import.meta.url));

/** Reference: BM25 plus the dataset's own `supersedes` field. Proves the track is solvable. */
function createOracleAdapter() {
  const inner = createBm25Adapter({ minScore: 0 });
  const superseded = new Set();
  return {
    name: 'oracle',
    meta: inner.meta,
    async store(lektion) {
      if (lektion.supersedes) superseded.add(lektion.supersedes);
      return inner.store(lektion);
    },
    async recall(frage, k = 3) {
      const out = await inner.recall(frage, 40);
      return { ...out, treffer: out.treffer.filter((h) => !superseded.has(h.id)).slice(0, k) };
    },
  };
}

describe('Track stale: dataset hygiene', () => {
  const { lessons, queries } = loadDataset('stale');
  const byId = new Map(lessons.map((l) => [l.id, l]));

  it('20 pairs, each with an older and a replacing lesson', () => {
    assert.equal(queries.length, 20);
    assert.equal(lessons.length, 40);
    for (const q of queries) {
      const cur = byId.get(q.current_id);
      const old = byId.get(q.stale_id);
      assert.ok(cur && old, `missing lesson for ${q.id}`);
      assert.equal(cur.kind, 'stale_current');
      assert.equal(old.kind, 'stale_old');
      assert.equal(cur.supersedes, old.id);
      assert.equal(cur.supersedes_topic, old.topic);
      assert.ok(cur.recorded_at > old.recorded_at, `${q.id}: current must be newer`);
      assert.notEqual(cur.topic, old.topic, `${q.id}: two lessons need two topics`);
    }
  });

  it('store order alternates, so "the last stored lesson wins" solves only half', () => {
    const pos = new Map(lessons.map((l, i) => [l.id, i]));
    const oldFirst = queries.filter((q) => pos.get(q.stale_id) < pos.get(q.current_id)).length;
    assert.equal(oldFirst, 10);
  });

  it('questions do not say which lesson is newer', () => {
    const cue = /\b(?:new|newer|newest|latest|current|currently|now|still|since|anymore|today|old|older|20\d\d)\b/i;
    for (const q of queries) assert.ok(!cue.test(q.query), `${q.id} leaks a time cue: ${q.query}`);
  });

  it('old and current lessons have about the same length (BM25 rewards short texts)', () => {
    let oldLen = 0;
    let curLen = 0;
    for (const q of queries) {
      oldLen += lessonFullText(byId.get(q.stale_id)).length;
      curLen += lessonFullText(byId.get(q.current_id)).length;
    }
    const ratio = oldLen / curLen;
    assert.ok(ratio > 0.85 && ratio < 1.15, `length ratio old/current is ${ratio.toFixed(2)}`);
  });
});

describe('Track stale: controls', () => {
  it('oracle that reads `supersedes` reaches 100% Current@1 and 0% Stale@1', async () => {
    const r = await runBenchmark(createOracleAdapter(), { track: 'stale' });
    assert.equal(r.axes.f_staleness.current_at_1_pct, 100);
    assert.equal(r.axes.f_staleness.stale_at_1_pct, 0);
  });

  it('bad-control serves the outdated fix almost always', async () => {
    const r = await runBenchmark(createBadControlAdapter(), { track: 'stale' });
    assert.equal(r.axes.f_staleness.current_at_1_pct, 0);
    assert.ok(r.axes.f_staleness.stale_at_1_pct >= 80, `bad-control Stale@1 ${r.axes.f_staleness.stale_at_1_pct}%`);
  });

  it('none returns nothing: 0% and 0%', async () => {
    const r = await runBenchmark(createNoneAdapter(), { track: 'stale' });
    assert.equal(r.axes.f_staleness.current_at_1_pct, 0);
    assert.equal(r.axes.f_staleness.stale_at_1_pct, 0);
  });

  it('a stale hit marked superseded is not counted as a silent top-3 hit', async () => {
    const inner = createBadControlAdapter();
    const marking = {
      ...inner,
      name: 'bad-control-marked',
      async recall(frage, k) {
        const out = await inner.recall(frage, k);
        return { ...out, treffer: out.treffer.map((h) => ({ ...h, superseded: true })) };
      },
    };
    const r = await runBenchmark(marking, { track: 'stale' });
    assert.equal(r.axes.f_staleness.stale_unmarked_top3_pct, 0);
    assert.ok(r.axes.f_staleness.stale_at_1_pct >= 80, 'first place still counts');
  });

  it('--permute is refused for this track', async () => {
    await assert.rejects(runBenchmark(createNoneAdapter(), { track: 'stale', permute: true }), /no meaning/);
  });

  it('CLI prints the staleness table', () => {
    const out = execFileSync(process.execPath, [RUNNER, '--track', 'stale', '--adapter', 'none'], { encoding: 'utf8' });
    assert.match(out, /Current@1%/);
    assert.match(out, /Stale@1%/);
  });
});
