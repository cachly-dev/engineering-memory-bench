import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { adapterNames, loadDataset, permuteLessons, runBenchmark, LOCAL_BASELINES } from '../runner.mjs';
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

describe('Command line (npx @cachly-dev/engineering-memory-bench)', () => {
  const runner = fileURLToPath(new URL('../runner.mjs', import.meta.url));

  it('"--adapter all" means the offline baselines and never the networked cachly adapter', () => {
    assert.deepEqual(adapterNames('all'), LOCAL_BASELINES);
    assert.deepEqual(adapterNames(undefined), LOCAL_BASELINES);
    assert.deepEqual(adapterNames('bm25, cachly'), ['bm25', 'cachly']);
    assert.ok(!LOCAL_BASELINES.includes('cachly'));
  });

  it('prints the table when started directly', () => {
    const out = execFileSync(process.execPath, [runner, '--adapter', 'none'], { encoding: 'utf8' });
    assert.match(out, /engineering-memory-bench v\d+\.\d+\.\d+/);
  });

  // npm installs the command as a link in node_modules/.bin. Before 0.1.0 went to npm,
  // the runner compared the link path with its own path and silently printed nothing.
  it('prints the table when started through a link, as npm installs it', (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'emb-link-'));
    const link = join(dir, 'engineering-memory-bench.mjs');
    try {
      try {
        symlinkSync(runner, link);
      } catch (e) {
        if (e.code === 'EPERM') return t.skip('symlinks need extra rights on this Windows machine');
        throw e;
      }
      const out = execFileSync(process.execPath, [link, '--adapter', 'none'], { encoding: 'utf8' });
      assert.match(out, /engineering-memory-bench v\d+\.\d+\.\d+/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
