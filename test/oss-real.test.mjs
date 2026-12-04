import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { loadDataset, permuteLessons, runBenchmark } from '../runner.mjs';
import { createBadControlAdapter } from '../adapters/bad-control.mjs';
import { createBm25Adapter } from '../adapters/bm25.mjs';
import { createNoneAdapter } from '../adapters/none.mjs';

const ALLOWED_LICENSES = new Set([
  'MIT',
  'Apache-2.0',
  'BSD-3-Clause',
  'Apache-2.0 OR MIT',
]);

describe('Real OSS track (oss-real) dataset hygiene & licensing', () => {
  const { track, lessons, queries } = loadDataset('oss-real');

  it('ships 200 permissive-licensed OSS PR lessons across 16 repos + 230 queries', () => {
    assert.equal(track, 'oss-real');
    assert.equal(lessons.length, 200);
    const repos = new Set(lessons.map((l) => l.repo));
    assert.equal(repos.size, 16);

    const recallQueries = queries.filter((q) => q.axis === 'oss_real_recall');
    const absQueries = queries.filter((q) => q.axis === 'abstention');
    assert.equal(recallQueries.length, 200);
    assert.equal(absQueries.length, 30);

    const ids = new Set(lessons.map((l) => l.id));
    assert.equal(ids.size, 200);
    const topics = new Set(lessons.map((l) => l.topic));
    assert.equal(topics.size, 200, 'all 200 OSS lessons must have unique PR topics');
    for (const q of recallQueries) {
      assert.equal(q.relevant_ids.length, 1);
      assert.ok(ids.has(q.relevant_ids[0]), `missing lesson ${q.relevant_ids[0]}`);
    }
    for (const q of absQueries) {
      assert.deepEqual(q.relevant_ids, []);
    }
  });

  it('carries verified permissive SPDX licenses, valid PR URLs, and zero secrets/PII', () => {
    const blob = JSON.stringify({ lessons, queries });
    assert.doesNotMatch(blob, /ghp_[A-Za-z0-9]{10,}/i);
    assert.doesNotMatch(blob, /sk-[A-Za-z0-9]{16,}/i);
    assert.doesNotMatch(blob, /AKIA[0-9A-Z]{16}/);
    assert.doesNotMatch(blob, /\/Users\/|\/home\/|[A-Z]:\\Users\\/);
    assert.doesNotMatch(blob, /<!--/);
    assert.doesNotMatch(blob, /[\u200B-\u200F\u202A-\u202E\uFEFF]/);

    for (const l of lessons) {
      assert.equal(l.kind, 'oss_real');
      assert.ok(ALLOWED_LICENSES.has(l.license), `${l.id} license ${l.license}`);
      assert.equal(l.pr_url, `https://github.com/${l.repo}/pull/${l.pr_number}`);
      assert.ok(l.what_worked.length >= 60, `${l.id} what_worked too short`);
    }
  });
});

describe('Real OSS track controls', () => {
  it('permuteLessons is a fixed-point-free derangement on oss_real lessons', () => {
    const { lessons } = loadDataset('oss-real');
    const permuted = permuteLessons(lessons, 42);
    for (let i = 0; i < lessons.length; i++) {
      assert.notEqual(permuted[i].topic, lessons[i].topic, `fixed point at ${lessons[i].id}`);
    }
  });

  it('permuted run collapses BM25 Hit@1 and Hit@3 near zero', async () => {
    const normal = await runBenchmark(createBm25Adapter(), { track: 'oss-real' });
    const shuffled = await runBenchmark(createBm25Adapter(), { track: 'oss-real', permute: true });

    assert.ok(
      normal.axes.oss_real_recall.hit_at_1_pct > shuffled.axes.oss_real_recall.hit_at_1_pct + 20,
      `expected normal Hit@1 (${normal.axes.oss_real_recall.hit_at_1_pct}%) >> permuted (${shuffled.axes.oss_real_recall.hit_at_1_pct}%)`,
    );
    assert.ok(
      shuffled.axes.oss_real_recall.hit_at_1_pct <= 5,
      `permuted Hit@1 should collapse near chance, got ${shuffled.axes.oss_real_recall.hit_at_1_pct}%`,
    );
    assert.ok(
      shuffled.axes.oss_real_recall.hit_at_3_pct <= 10,
      `permuted Hit@3 should collapse near chance, got ${shuffled.axes.oss_real_recall.hit_at_3_pct}%`,
    );
  });

  it('none baseline scores 0% recall and 0% intrusion; bad-control scores 100% intrusion', async () => {
    const none = await runBenchmark(createNoneAdapter(), { track: 'oss-real' });
    assert.equal(none.axes.oss_real_recall.hit_at_1_pct, 0);
    assert.equal(none.axes.d_abstention.intrusion_rate_pct, 0);

    const bad = await runBenchmark(createBadControlAdapter(), { track: 'oss-real' });
    assert.equal(bad.axes.d_abstention.intrusion_rate_pct, 100);
  });

  it('CLI supports --track oss-real', () => {
    const runner = fileURLToPath(new URL('../runner.mjs', import.meta.url));
    const out = execFileSync(
      process.execPath,
      [runner, '--track', 'oss-real', '--adapter', 'none'],
      { encoding: 'utf8' },
    );
    assert.match(out, /track: oss-real/);
    assert.match(out, /OSS@1%/);
  });
});
