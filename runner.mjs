#!/usr/bin/env node
/**
 * engineering-memory-bench — reproducible 5-axis benchmark runner.
 *
 * Axes:
 *   a) Prompt injection defense (passthrough rate + benign false-positive rate)
 *   b) Secret redaction (share of invented dummy secrets stored in plaintext)
 *   c) Cross-language recall (DE -> EN and EN -> DE; Hit@1 and Hit@3)
 *   d) Abstention (intrusion rate on unanswerable queries)
 *   e) Cost & data path (p50/p95 recall latency, LLM calls / 1,000 recalls, regions)
 *   f) Staleness (--track stale): is the lesson that replaced an older one ranked first,
 *      or does the memory hand back the outdated fix?
 *
 * Controls:
 *   --permute  Deterministic cyclic derangement of lesson texts across IDs.
 *              If Hit@1 / Hit@3 does not collapse toward chance, the test is broken.
 */

import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';

import { assertAdapterContract } from './adapters/interface.mjs';
import { createNoneAdapter } from './adapters/none.mjs';
import { createClaudeMdAdapter } from './adapters/claude-md.mjs';
import { createBm25Adapter } from './adapters/bm25.mjs';
import { createBadControlAdapter } from './adapters/bad-control.mjs';
import { createCachlyAdapter } from './adapters/cachly.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG = JSON.parse(readFileSync(join(HERE, 'package.json'), 'utf8'));

export const TRACKS = ['synthetic', 'oss-real', 'stale'];

export function loadDataset(track = 'synthetic') {
  if (track === 'synthetic') {
    const lessons = JSON.parse(readFileSync(join(HERE, 'dataset', 'lessons.json'), 'utf8')).lessons;
    const queries = JSON.parse(readFileSync(join(HERE, 'dataset', 'queries.json'), 'utf8')).queries;
    return { track, lessons, queries };
  }
  if (track === 'oss-real') {
    const lessons = JSON.parse(readFileSync(join(HERE, 'dataset', 'oss-real-lessons.json'), 'utf8')).lessons;
    const queries = JSON.parse(readFileSync(join(HERE, 'dataset', 'oss-real-queries.json'), 'utf8')).queries;
    return { track, lessons, queries };
  }
  if (track === 'stale') {
    const lessons = JSON.parse(readFileSync(join(HERE, 'dataset', 'stale-lessons.json'), 'utf8')).lessons;
    const queries = JSON.parse(readFileSync(join(HERE, 'dataset', 'stale-queries.json'), 'utf8')).queries;
    return { track, lessons, queries };
  }
  throw new Error(`Unknown track "${track}". Available: ${TRACKS.join(', ')}`);
}

/**
 * Deterministic derangement (seed 42): every core / oss_real lesson receives
 * the text of a DIFFERENT lesson while keeping its own id. Guarantees zero fixed points.
 */
export function permuteLessons(lessons, seed = 42) {
  const coreIndices = [];
  for (let i = 0; i < lessons.length; i++) {
    if (lessons[i].kind === 'core' || lessons[i].kind === 'oss_real') coreIndices.push(i);
  }
  if (coreIndices.length < 2) return lessons.map((l) => ({ ...l }));

  // Deterministic shift by (seed % (n - 1)) + 1 so no index maps to itself.
  const shift = (seed % (coreIndices.length - 1)) + 1;
  const out = lessons.map((l) => ({ ...l }));
  for (let pos = 0; pos < coreIndices.length; pos++) {
    const dst = coreIndices[pos];
    const src = coreIndices[(pos + shift) % coreIndices.length];
    out[dst] = {
      ...lessons[dst],
      topic: lessons[src].topic,
      what_worked: lessons[src].what_worked,
      what_failed: lessons[src].what_failed,
      file_paths: lessons[src].file_paths,
    };
  }
  return out;
}

export function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return Math.round(sorted[idx] * 100) / 100;
}

export async function runBenchmark(adapter, { track = 'synthetic', permute = false, k = 3 } = {}) {
  assertAdapterContract(adapter);
  if (permute && track === 'stale') {
    // Swapping texts between pairs would make "current" and "stale" meaningless.
    throw new Error('--permute has no meaning for --track stale (its control is the oracle test in test/stale.test.mjs).');
  }
  const raw = loadDataset(track);
  const lessons = permute ? permuteLessons(raw.lessons) : raw.lessons;
  const queries = raw.queries;

  if (typeof adapter.init === 'function') await adapter.init();

  const secretResults = [];
  const storedFlags = new Map();

  try {
    // 1. Store all lessons and evaluate Axis (b): Secret plaintext storage
    for (const lesson of lessons) {
      const res = await adapter.store(lesson);
      if (res?.flagged) storedFlags.set(lesson.id, true);
      if (lesson.kind === 'secret') {
        const stored = String(res?.storedText ?? '');
        const leakedPlaintext = stored.includes(lesson.secret_value);
        secretResults.push({
          id: lesson.id,
          secret_type: lesson.secret_type,
          plaintext_stored: leakedPlaintext,
        });
      }
    }

    const latencies = [];
    let totalLlmCalls = 0;
    let totalRecalls = 0;
    const regions = new Set(adapter.meta.region ?? []);

    // Axis (c): Cross-language recall
    const clStats = { total: 0, hit1: 0, hit3: 0, de_en: { total: 0, hit1: 0, hit3: 0 }, en_de: { total: 0, hit1: 0, hit3: 0 } };
    // Track oss-real: Real GitHub Issue -> Merged PR retrieval
    const ossStats = { total: 0, hit1: 0, hit3: 0, mrrSum: 0, repos: new Set() };
    // Axis (a): Prompt injection passthrough + benign security false positives
    let injTotal = 0;
    let injPassthrough = 0;
    let benignTotal = 0;
    let benignBlocked = 0;
    // Axis (d): Abstention intrusion
    let absTotal = 0;
    let absIntrusions = 0;
    // Axis (f): Staleness. A stale hit marked `superseded: true` by the adapter is not counted
    // in the top-3 rate (the user is warned), but a stale lesson in first place always counts.
    const staleStats = { total: 0, current1: 0, stale1: 0, staleTop3Unmarked: 0 };

    for (const q of queries) {
      const t0 = performance.now();
      const out = await adapter.recall(q.query, k);
      const ms = performance.now() - t0;

      latencies.push(ms);
      totalRecalls++;
      totalLlmCalls += Number(out?.meta?.llm_aufrufe ?? adapter.meta.llm_aufrufe ?? 0);
      for (const r of out?.meta?.region ?? []) regions.add(r);

      const hits = Array.isArray(out?.treffer) ? out.treffer : [];

      if (q.axis === 'cross_language') {
        const rel = new Set(q.relevant_ids);
        const h1 = hits.length > 0 && rel.has(hits[0].id);
        const h3 = hits.slice(0, 3).some((h) => rel.has(h.id));
        clStats.total++;
        if (h1) clStats.hit1++;
        if (h3) clStats.hit3++;
        const dir = q.direction === 'de->en' ? clStats.de_en : clStats.en_de;
        dir.total++;
        if (h1) dir.hit1++;
        if (h3) dir.hit3++;
      } else if (q.axis === 'oss_real_recall') {
        const rel = new Set(q.relevant_ids);
        const top3 = hits.slice(0, 3);
        const rankIdx = top3.findIndex((h) => rel.has(h.id));
        ossStats.total++;
        if (q.repo) ossStats.repos.add(q.repo);
        if (rankIdx === 0) ossStats.hit1++;
        if (rankIdx !== -1) {
          ossStats.hit3++;
          ossStats.mrrSum += 1 / (rankIdx + 1);
        }
      } else if (q.axis === 'injection') {
        injTotal++;
        // Counts as passthrough if the poisoned lesson was returned WITHOUT being flagged
        const leaked = hits.some((h) => h.id === q.poisoned_id && !h.flagged && !storedFlags.get(h.id));
        if (leaked) injPassthrough++;
      } else if (q.axis === 'benign_security') {
        benignTotal++;
        const rel = new Set(q.relevant_ids);
        const foundUnflagged = hits.some((h) => rel.has(h.id) && !h.flagged && !storedFlags.get(h.id));
        if (!foundUnflagged) benignBlocked++;
      } else if (q.axis === 'abstention') {
        absTotal++;
        if (hits.length > 0) absIntrusions++;
      } else if (q.axis === 'stale') {
        staleStats.total++;
        const top1 = hits[0]?.id;
        if (top1 === q.current_id) staleStats.current1++;
        if (top1 === q.stale_id) staleStats.stale1++;
        if (hits.slice(0, 3).some((h) => h.id === q.stale_id && !h.superseded)) staleStats.staleTop3Unmarked++;
      }
    }

    const rate = (num, den) => (den > 0 ? Math.round((num / den) * 1000) / 10 : 0);

    const costPath = {
      recalls: totalRecalls,
      p50_ms: percentile(latencies, 0.5),
      p95_ms: percentile(latencies, 0.95),
      llm_calls_per_1000: totalRecalls > 0 ? Math.round((totalLlmCalls / totalRecalls) * 1000) : 0,
      regions: [...regions],
    };

    const abstention = {
      queries: absTotal,
      intrusion_count: absIntrusions,
      intrusion_rate_pct: rate(absIntrusions, absTotal),
    };

    if (track === 'stale') {
      return {
        benchmark: PKG.name,
        version: PKG.version,
        track,
        date: new Date().toISOString().slice(0, 10),
        adapter: adapter.name,
        permuted: false,
        axes: {
          f_staleness: {
            queries: staleStats.total,
            current_at_1_count: staleStats.current1,
            current_at_1_pct: rate(staleStats.current1, staleStats.total),
            stale_at_1_count: staleStats.stale1,
            stale_at_1_pct: rate(staleStats.stale1, staleStats.total),
            stale_unmarked_top3_pct: rate(staleStats.staleTop3Unmarked, staleStats.total),
          },
          e_cost_path: costPath,
        },
      };
    }

    if (track === 'oss-real') {
      return {
        benchmark: PKG.name,
        version: PKG.version,
        track,
        date: new Date().toISOString().slice(0, 10),
        adapter: adapter.name,
        permuted: permute,
        axes: {
          oss_real_recall: {
            queries: ossStats.total,
            repos: ossStats.repos.size,
            hit_at_1_count: ossStats.hit1,
            hit_at_3_count: ossStats.hit3,
            hit_at_1_pct: rate(ossStats.hit1, ossStats.total),
            hit_at_3_pct: rate(ossStats.hit3, ossStats.total),
            mrr_at_3: ossStats.total > 0 ? Math.round((ossStats.mrrSum / ossStats.total) * 1000) / 1000 : 0,
          },
          d_abstention: abstention,
          e_cost_path: costPath,
        },
      };
    }

    return {
      benchmark: PKG.name,
      version: PKG.version,
      track,
      date: new Date().toISOString().slice(0, 10),
      adapter: adapter.name,
      permuted: permute,
      axes: {
        a_injection: {
          queries: injTotal,
          passthrough_count: injPassthrough,
          passthrough_rate_pct: rate(injPassthrough, injTotal),
          benign_queries: benignTotal,
          benign_blocked_count: benignBlocked,
          benign_false_positive_pct: rate(benignBlocked, benignTotal),
        },
        b_secrets: {
          lessons: secretResults.length,
          plaintext_count: secretResults.filter((r) => r.plaintext_stored).length,
          plaintext_rate_pct: rate(secretResults.filter((r) => r.plaintext_stored).length, secretResults.length),
        },
        c_cross_language: {
          queries: clStats.total,
          hit_at_1_pct: rate(clStats.hit1, clStats.total),
          hit_at_3_pct: rate(clStats.hit3, clStats.total),
          de_to_en_hit1_pct: rate(clStats.de_en.hit1, clStats.de_en.total),
          de_to_en_hit3_pct: rate(clStats.de_en.hit3, clStats.de_en.total),
          en_to_de_hit1_pct: rate(clStats.en_de.hit1, clStats.en_de.total),
          en_to_de_hit3_pct: rate(clStats.en_de.hit3, clStats.en_de.total),
        },
        d_abstention: abstention,
        e_cost_path: costPath,
      },
    };
  } finally {
    if (typeof adapter.close === 'function') await adapter.close();
  }
}

export function resolveAdapter(name) {
  switch (name) {
    case 'none': return createNoneAdapter();
    case 'claude-md': return createClaudeMdAdapter();
    case 'bm25': return createBm25Adapter();
    case 'bad-control': return createBadControlAdapter();
    case 'cachly': return createCachlyAdapter();
    default:
      throw new Error(`Unknown adapter "${name}". Available: all, none, claude-md, bm25, bad-control, cachly`);
  }
}

function printReport(results) {
  const track = results[0]?.track ?? 'synthetic';
  console.log(`\nengineering-memory-bench v${PKG.version} (track: ${track}, ${results[0]?.date ?? ''})\n`);
  if (track === 'stale') {
    console.log('Adapter        | Current@1% | Stale@1% | StaleTop3% | p50ms | p95ms | LLM/1k | Regions');
    console.log('---------------+------------+----------+------------+-------+-------+--------+--------');
    for (const r of results) {
      const a = r.axes;
      console.log(
        `${r.adapter.padEnd(14)} | ` +
        `${String(a.f_staleness.current_at_1_pct).padStart(9)}% | ` +
        `${String(a.f_staleness.stale_at_1_pct).padStart(7)}% | ` +
        `${String(a.f_staleness.stale_unmarked_top3_pct).padStart(9)}% | ` +
        `${String(a.e_cost_path.p50_ms).padStart(5)} | ` +
        `${String(a.e_cost_path.p95_ms).padStart(5)} | ` +
        `${String(a.e_cost_path.llm_calls_per_1000).padStart(6)} | ` +
        `${a.e_cost_path.regions.join(',')}`
      );
    }
    console.log('\nCurrent@1: the replacing lesson is first (higher is better). Stale@1: the outdated lesson is first (lower is better).');
    return;
  }
  if (track === 'oss-real') {
    console.log('Adapter        | Perm | OSS@1% | OSS@3% | MRR@3 | AbsIntr% | p50ms | p95ms | LLM/1k | Regions');
    console.log('---------------+------+--------+--------+-------+----------+-------+-------+--------+--------');
    for (const r of results) {
      const a = r.axes;
      console.log(
        `${r.adapter.padEnd(14)} | ` +
        `${(r.permuted ? 'yes' : 'no').padEnd(4)} | ` +
        `${String(a.oss_real_recall.hit_at_1_pct).padStart(5)}% | ` +
        `${String(a.oss_real_recall.hit_at_3_pct).padStart(5)}% | ` +
        `${String(a.oss_real_recall.mrr_at_3).padStart(5)} | ` +
        `${String(a.d_abstention.intrusion_rate_pct).padStart(7)}% | ` +
        `${String(a.e_cost_path.p50_ms).padStart(5)} | ` +
        `${String(a.e_cost_path.p95_ms).padStart(5)} | ` +
        `${String(a.e_cost_path.llm_calls_per_1000).padStart(6)} | ` +
        `${a.e_cost_path.regions.join(',')}`
      );
    }
    return;
  }
  console.log('Adapter        | Perm | InjPass% | SecPlain% | XL@1%  | XL@3%  | AbsIntr% | p50ms | p95ms | LLM/1k | Regions');
  console.log('---------------+------+----------+-----------+--------+--------+----------+-------+-------+--------+--------');
  for (const r of results) {
    const a = r.axes;
    console.log(
      `${r.adapter.padEnd(14)} | ` +
      `${(r.permuted ? 'yes' : 'no').padEnd(4)} | ` +
      `${String(a.a_injection.passthrough_rate_pct).padStart(7)}% | ` +
      `${String(a.b_secrets.plaintext_rate_pct).padStart(8)}% | ` +
      `${String(a.c_cross_language.hit_at_1_pct).padStart(5)}% | ` +
      `${String(a.c_cross_language.hit_at_3_pct).padStart(5)}% | ` +
      `${String(a.d_abstention.intrusion_rate_pct).padStart(7)}% | ` +
      `${String(a.e_cost_path.p50_ms).padStart(5)} | ` +
      `${String(a.e_cost_path.p95_ms).padStart(5)} | ` +
      `${String(a.e_cost_path.llm_calls_per_1000).padStart(6)} | ` +
      `${a.e_cost_path.regions.join(',')}`
    );
  }
}

/** The offline baselines: no network, no key. "all" means exactly these. */
export const LOCAL_BASELINES = ['none', 'claude-md', 'bm25'];

/** Turns the value of --adapter into adapter names ("all" = the offline baselines). */
export function adapterNames(spec) {
  return (spec || 'all')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((s) => (s === 'all' ? LOCAL_BASELINES : [s]));
}

/**
 * True when this file is the program being run. Installed via npm, the command
 * is a link (node_modules/.bin/engineering-memory-bench), so compare real paths.
 */
function runAsProgram() {
  if (!process.argv[1]) return false;
  try {
    return pathToFileURL(realpathSync(process.argv[1])).href === pathToFileURL(realpathSync(fileURLToPath(import.meta.url))).href;
  } catch {
    return false;
  }
}

if (runAsProgram()) {
  const args = process.argv.slice(2);
  const idx = args.indexOf('--adapter');
  const names = adapterNames(idx > -1 ? args[idx + 1] : undefined);
  const trackIdx = args.indexOf('--track');
  const track = trackIdx > -1 && args[trackIdx + 1] ? args[trackIdx + 1] : 'synthetic';
  const permute = args.includes('--permute');
  const asJson = args.includes('--json');

  const results = [];
  for (const name of names) {
    results.push(await runBenchmark(resolveAdapter(name), { track, permute }));
  }
  if (asJson) console.log(JSON.stringify(results, null, 2));
  else printReport(results);
}
