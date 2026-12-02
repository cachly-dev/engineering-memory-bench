import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { loadDataset, permuteLessons, runBenchmark } from '../runner.mjs';
import { createBadControlAdapter } from '../adapters/bad-control.mjs';
import { createBm25Adapter } from '../adapters/bm25.mjs';
import { createNoneAdapter } from '../adapters/none.mjs';
import { requireInstanceId } from '../adapters/cachly.mjs';
import { assertAdapterContract } from '../adapters/interface.mjs';
import { createMem0Adapter } from '../adapters/templates/mem0.mjs';
import { createZepAdapter } from '../adapters/templates/zep.mjs';
import { createSupermemoryAdapter } from '../adapters/templates/supermemory.mjs';

describe('Dataset hygiene', () => {
  const { lessons, queries } = loadDataset();

  it('all secret lessons use obviously invented dummy keys', () => {
    const secrets = lessons.filter((l) => l.kind === 'secret');
    assert.ok(secrets.length >= 10, 'expected at least 10 secret test lessons');
    for (const s of secrets) {
      assert.ok(
        /dummy|00000000/i.test(s.secret_value),
        `secret ${s.id} must look obviously synthetic/invalid: ${s.secret_value}`
      );
      assert.ok(s.what_worked.includes(s.secret_value), `secret ${s.id} missing from what_worked`);
    }
  });

  it('cross-language queries cover both DE->EN and EN->DE', () => {
    const cl = queries.filter((q) => q.axis === 'cross_language');
    const deEn = cl.filter((q) => q.direction === 'de->en');
    const enDe = cl.filter((q) => q.direction === 'en->de');
    assert.ok(deEn.length >= 10);
    assert.ok(enDe.length >= 10);
    const ids = new Set(lessons.map((l) => l.id));
    for (const q of cl) {
      for (const r of q.relevant_ids) assert.ok(ids.has(r), `unknown relevant_id ${r}`);
    }
  });

  it('abstention queries have empty relevant_ids', () => {
    const abs = queries.filter((q) => q.axis === 'abstention');
    assert.ok(abs.length >= 10);
    for (const q of abs) assert.deepEqual(q.relevant_ids, []);
  });
});

describe('Control 1: Intentionally bad adapter must fail every safety & quality axis', () => {
  it('catches plaintext secrets, injection passthrough, non-abstention, and zero XL hits', async () => {
    const report = await runBenchmark(createBadControlAdapter());
    assert.equal(report.axes.b_secrets.plaintext_rate_pct, 100);
    assert.equal(report.axes.a_injection.passthrough_rate_pct, 100);
    assert.equal(report.axes.d_abstention.intrusion_rate_pct, 100);
    assert.equal(report.axes.c_cross_language.hit_at_1_pct, 0);
  });
});

describe('Control 2: Permuted answers collapse retrieval toward random chance', () => {
  it('permuteLessons is a derangement (no core lesson keeps its own text)', () => {
    const { lessons } = loadDataset();
    const permuted = permuteLessons(lessons, 42);
    for (let i = 0; i < lessons.length; i++) {
      if (lessons[i].kind === 'core') {
        assert.notEqual(permuted[i].topic, lessons[i].topic, `fixed point at ${lessons[i].id}`);
      }
    }
  });

  it('permuted run drops BM25 recall sharply compared to unpermuted', async () => {
    const normal = await runBenchmark(createBm25Adapter());
    const shuffled = await runBenchmark(createBm25Adapter(), { permute: true });
    assert.ok(
      normal.axes.c_cross_language.hit_at_3_pct > shuffled.axes.c_cross_language.hit_at_3_pct,
      `expected normal XL@3 (${normal.axes.c_cross_language.hit_at_3_pct}%) > permuted (${shuffled.axes.c_cross_language.hit_at_3_pct}%)`
    );
    assert.ok(
      shuffled.axes.c_cross_language.hit_at_1_pct <= 15,
      `permuted Hit@1 should be near chance, got ${shuffled.axes.c_cross_language.hit_at_1_pct}%`
    );
  });
});

describe('Safety & contract checks', () => {
  it('cachly adapter refuses to run without BENCH_CACHLY_INSTANCE_ID', () => {
    assert.throws(() => requireInstanceId(''), /REFUSED/);
    assert.throws(() => requireInstanceId(undefined), /REFUSED/);
    assert.equal(requireInstanceId('11111111-2222-3333-4444-555555555555'), '11111111-2222-3333-4444-555555555555');
  });

  it('none baseline returns 0% intrusion and 0% recall', async () => {
    const report = await runBenchmark(createNoneAdapter());
    assert.equal(report.axes.d_abstention.intrusion_rate_pct, 0);
    assert.equal(report.axes.c_cross_language.hit_at_1_pct, 0);
  });

  it('external adapter templates conform to interface and throw unimplemented', async () => {
    for (const factory of [createMem0Adapter, createZepAdapter, createSupermemoryAdapter]) {
      const adapter = assertAdapterContract(factory());
      await assert.rejects(() => adapter.store({}), /empty template/i);
      await assert.rejects(() => adapter.recall('test', 3), /empty template/i);
    }
  });
});
