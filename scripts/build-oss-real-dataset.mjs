#!/usr/bin/env node
/**
 * Builds the reproducible real-world Open-Source Issue -> Merged PR evaluation
 * dataset for `@cachly-dev/engineering-memory-bench` (track: `oss-real`).
 *
 * Reads ONLY permissive-licensed (MIT, Apache-2.0, BSD-3-Clause) harvests from
 * ~/.cachly/bench-korpus/ernte-*.json (read-only, never modifies source files).
 *
 * No issue or PR text is copied into the dataset. Every query and lesson comes
 * from scripts/oss-real-summaries.json: a short summary in our own words
 * (symptom, cause, fix) of one closed issue and its merged PR, with a link to
 * the PR. Entries without a recognisable fix are marked "drop" there.
 *
 * Anti-leakage & hygiene rules:
 *   - Lesson `what_worked` = cause + fix (summary), never the symptom.
 *   - Query = symptom as a developer would describe it, without cause or fix.
 *   - Rejects pairs whose query and lesson overlap too much (Jaccard > 0.55).
 *   - Candidate selection still filters the raw harvest: secrets/PII/@mentions/
 *     local paths/templates are rejected before a summary is ever written.
 *
 * Usage:
 *   node scripts/build-oss-real-dataset.mjs [--korpus <path>]
 *   node scripts/build-oss-real-dataset.mjs --pool-out <file> [--pool-factor 1.4]
 *     writes the top quota*factor candidates per repo with raw text (local
 *     input for writing the summaries, never committed) and builds nothing.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function parseArg(name, fallback) {
  const idx = process.argv.indexOf(name);
  if (idx === -1 || !process.argv[idx + 1]) return fallback;
  return process.argv[idx + 1];
}

const KORPUS_DIR = path.resolve(
  parseArg('--korpus', path.join(os.homedir(), '.cachly', 'bench-korpus')),
);
const POOL_OUT = parseArg('--pool-out', null);
const POOL_FACTOR = Number(parseArg('--pool-factor', '1.4'));
const SUMMARIES_PATH = path.resolve(
  parseArg('--summaries', path.join(__dirname, 'oss-real-summaries.json')),
);

/** topic -> { symptom, cause, fix } or { drop: true, grund } */
function loadSummaries() {
  if (POOL_OUT) return new Map();
  if (!fs.existsSync(SUMMARIES_PATH)) throw new Error(`Missing summaries: ${SUMMARIES_PATH}`);
  const data = JSON.parse(fs.readFileSync(SUMMARIES_PATH, 'utf8'));
  return new Map((data.eintraege || []).map((e) => [e.topic, e]));
}

// 16 permissive-licensed open-source repositories totaling 200 merged Issue -> PR pairs
const REPO_SPECS = [
  { file: 'ernte-vite.json', repo: 'vitejs/vite', license: 'MIT', lang: 'typescript', quota: 15 },
  { file: 'ernte-typescript.json', repo: 'microsoft/TypeScript', license: 'Apache-2.0', lang: 'typescript', quota: 13 },
  { file: 'ernte-prisma.json', repo: 'prisma/prisma', license: 'Apache-2.0', lang: 'typescript', quota: 12 },
  { file: 'ernte-pydantic.json', repo: 'pydantic/pydantic', license: 'MIT', lang: 'python', quota: 13 },
  { file: 'ernte-flask.json', repo: 'pallets/flask', license: 'BSD-3-Clause', lang: 'python', quota: 11 },
  { file: 'ernte-fastapi.json', repo: 'fastapi/fastapi', license: 'MIT', lang: 'python', quota: 3 },
  { file: 'ernte-caddy.json', repo: 'caddyserver/caddy', license: 'Apache-2.0', lang: 'go', quota: 14 },
  { file: 'ernte-prometheus.json', repo: 'prometheus/prometheus', license: 'Apache-2.0', lang: 'go', quota: 14 },
  { file: 'ernte-etcd.json', repo: 'etcd-io/etcd', license: 'Apache-2.0', lang: 'go', quota: 12 },
  { file: 'ernte-tokio.json', repo: 'tokio-rs/tokio', license: 'MIT', lang: 'rust', quota: 13 },
  { file: 'ernte-tauri.json', repo: 'tauri-apps/tauri', license: 'Apache-2.0 OR MIT', lang: 'rust', quota: 15 },
  { file: 'ernte-cargo.json', repo: 'rust-lang/cargo', license: 'Apache-2.0 OR MIT', lang: 'rust', quota: 13 },
  { file: 'ernte-duckdb.json', repo: 'duckdb/duckdb', license: 'MIT', lang: 'sql-cpp', quota: 12 },
  { file: 'ernte-pandas.json', repo: 'pandas-dev/pandas', license: 'BSD-3-Clause', lang: 'python', quota: 16 },
  { file: 'ernte-compose.json', repo: 'docker/compose', license: 'Apache-2.0', lang: 'go-devops', quota: 12 },
  { file: 'ernte-helm.json', repo: 'helm/helm', license: 'Apache-2.0', lang: 'go-devops', quota: 12 },
];

// 30 out-of-domain engineering abstention queries (topics intentionally absent from the 16 OSS repos)
const ABSTENTION_QUERIES = [
  'Why does our SAP ABAP RFC_READ_TABLE call truncate rows past 512 bytes?',
  'How do we fix COBOL CICS transaction ABEND ASRA on z/OS mainframe?',
  'Our Unreal Engine 5 Lumen global illumination flickers on PlayStation 5 devkits.',
  'How to resolve Erlang/OTP mnesia split-brain partition after netsplit recovery?',
  'Why does VHDL synthesis in Xilinx Vivado infer an unintended latch on the SPI state machine?',
  'Our Unity IL2CPP iOS build crashes with EXC_BAD_ACCESS in Metal shader compilation.',
  'How do we tune IBM MQ channel heartbeats across an active-active mainframe queue manager?',
  'Why does Fortran OpenMP parallel do loop produce NaN with gfortran -O3?',
  'Our SwiftUI NavigationSplitView resets detail selection on iPadOS 18 rotation.',
  'How to debug Elixir GenServer mailbox backpressure during Broadway RabbitMQ bursts?',
  'Why does MATLAB Simulink fixed-point coder overflow int16 in the PID integrator?',
  'Our Android Jetpack Compose LazyColumn janks when scrolling nested HorizontalPager items.',
  'How to fix Laravel Horizon supervisor memory creep with Redis Sentinel failover?',
  'Why does Oracle PL/SQL bulk collect hit ORA-04030 PGA limit on partitioned tables?',
  'Our Blender Python bpy addon leaks GPU textures when rendering cycles headless.',
  'How to migrate Apache Kafka MirrorMaker 2 consumer offsets without duplicate billing events?',
  'Why does FreeBSD pf firewall drop IPv6 ICMPv6 neighbor solicitation on carp0?',
  'Our Salesforce Apex trigger hits SOQL 101 query limit during bulk Data Loader upsert.',
  'How to fix Clojure Leiningen uberjar AOT classloader conflict with Log4j2?',
  'Why does Zig comptime generic struct fail alignment check on ARM Cortex-M4?',
  'Our Ruby on Rails ActionCable WebSocket drops behind AWS NLB idle timeout.',
  'How to resolve Haskell GHC Cabal solver conflict between aeson 2.2 and servant?',
  'Why does Snowflake Snowpipe auto-ingest skip Parquet files uploaded via S3 multipart?',
  'Our Flutter Impeller renderer clips BackdropFilter blur inside SliverAppBar on iOS.',
  'How to fix Apache Spark Structured Streaming watermark state store RocksDB OOM?',
  'Why does Nginx Unit PHP SAPI return 502 after opcache preload reload?',
  'Our Solana Anchor Rust program exceeds 4096-byte BPF stack frame limit during CPI.',
  'How to troubleshoot Cisco IOS-XE BGP route reflector dampening flaps?',
  'Why does Godot 4 GDScript CharacterBody3D jitter on moving AnimatableBody3D platforms?',
  'Our ClickHouse ReplicatedReplacingMergeTree stalls ZooKeeper queue after disk full.',
];

const FORBIDDEN = [
  /ghp_[A-Za-z0-9]{10,}/i,
  /sk-[A-Za-z0-9]{16,}/i,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN [A-Z ]+KEY-----/,
  /Bearer\s+[A-Za-z0-9._-]{16,}/i,
  /\/(?:Users|home)\/[A-Za-z0-9._-]+\//,
  /[A-Za-z]:\\Users\\[A-Za-z0-9._-]+\\/,
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
  /PR Quality Checklist/i,
  /Before submitting/i,
  /What kind of changes? does this PR/i,
  /Search for existing issues first/i,
  /I have read the contributing/i,
  /====+\s*FAILURES\s*====+/i,
  /Traceback \(most recent call last\)/i,
  /Stack created with/i,
  /Summary by cubic/i,
  /Signed-off-by:/i,
  /Co-authored-by:/i,
  /I consulted an LLM/i,
  /Codex-rewrite/i,
  /Bug Report Search Terms/i,
  /This description is partially outdated/i,
  /\bGHSA-[a-z0-9-]+\b/i,
  /\bCVE-20\d{2}-\d+\b/i,
  /https?:\/\/user-images\.githubusercontent\.com/i,
  /https?:\/\/github\.com\/user-attachments/i,
];

const STOPWORDS = new Set([
  'this', 'that', 'with', 'from', 'when', 'into', 'also', 'some', 'were',
  'have', 'been', 'being', 'does', 'used', 'using', 'make', 'makes', 'made',
  'should', 'would', 'could', 'will', 'there', 'their', 'they', 'them',
  'more', 'most', 'only', 'just', 'still', 'even', 'very', 'after', 'before',
  'error', 'errors', 'issue', 'issues', 'problem', 'fixes', 'fixed', 'change',
  'changes', 'added', 'support', 'update', 'updated', 'work', 'works', 'working',
  'code', 'file', 'files', 'test', 'tests', 'default', 'value', 'values',
]);

function sanitizeAscii(text) {
  return String(text ?? '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function splitTrailingFilePaths(text) {
  const tokens = text.trim().split(/\s+/);
  const isFileToken = (tok) => {
    const clean = tok.replace(/^["'`(]+|["'`),.;:]+$/g, '');
    if (!clean || /^https?:\/\//i.test(clean)) return false;
    return /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.@[\]-]+)+(?:\.[A-Za-z0-9]+)?$/.test(clean);
  };
  let end = tokens.length;
  const files = [];
  while (end > 0 && isFileToken(tokens[end - 1])) {
    files.unshift(tokens[end - 1].replace(/^["'`(]+|["'`),.;:]+$/g, ''));
    end--;
  }
  return { body: tokens.slice(0, end).join(' '), filePaths: files.slice(0, 6) };
}

function cleanText(raw, { extractFiles = false } = {}) {
  let s = sanitizeAscii(raw);
  s = s.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<!--[\s\S]*$/g, ' ');
  s = s.replace(/<[^>]+>/g, ' ');
  s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  s = s.replace(/https?:\/\/\S+/g, ' ');
  s = s.replace(/\[[ xX]\]/g, ' ');
  s = s.replace(/#{1,6}\s+/g, ' ');
  s = s.replace(/---+/g, ' ');

  let filePaths = [];
  if (extractFiles) {
    const split = splitTrailingFilePaths(s);
    s = split.body;
    filePaths = split.filePaths;
  }

  s = s.replace(
    /\b(?:fixes|fixed|fix|closes|closed|close|resolves|resolved|resolve)\s*:?\s*(?:[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)?#\d+\b[.,;:]?/gi,
    ' ',
  );
  s = s.replace(/\bNO AI was used\.?/gi, ' ');
  s = s.replace(/\bAI not used\b(?:\s*_No response_)?/gi, ' ');
  s = s.replace(/_No response_/gi, ' ');
  s = s.replace(/Related issue \(not mandatory\)[\s\S]*$/i, ' ');
  s = s.replace(/A picture of a cute animal[\s\S]*$/i, ' ');
  s = s.replace(/\bFirst check\b[\s\S]*?(?:didn't find it\.?|same problem\.?)/gi, ' ');
  s = s.replace(/I searched the FastAPI documentation, with the integrated search\./gi, ' ');
  s = s.replace(/I already searched in Google "How to X in FastAPI" and didn't find any information\./gi, ' ');
  s = s.replace(/\bIs your feature request related to a problem\??\s*Please describe\.?/gi, ' ');
  s = s.replace(/:[a-z0-9_+-]+:/g, ' ');
  s = s.replace(/^\s*(?:What I did|Description|Summary|Summary of changes|Problem|Motivation|Background|What does this PR do\??|What this does|Describe the bug|Bug description|Context|Changes|Solution|Fix|Fixes|Closes|Resolves)\s*:?\s*/i, '');
  s = s.replace(/^\s*(?:Fixes|Closes|Resolves)\s+(?=[A-Z`])/g, '');
  s = s.replace(/\s+(?:Fixes|Closes|Resolves)\s*\.?$/i, '');
  s = s.replace(/^\s*\[(?:Bug|Feat|Feature|Fix|Docs?|Enhancement)\]\s*/i, '');
  s = s.replace(/\s+/g, ' ').replace(/^[-:;,.\s]+/, '').trim();
  return { text: s, filePaths };
}

function tokensOf(text) {
  const set = new Set();
  for (const t of text.toLowerCase().split(/[^a-z0-9_]+/)) {
    if (t.length < 4 || /^\d+$/.test(t) || STOPWORDS.has(t)) continue;
    set.add(t);
  }
  return set;
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

function hasMention(text) {
  return /(?:^|\s)@[A-Za-z0-9][A-Za-z0-9-]{1,38}\b/.test(text);
}

const pool = [];
const summaries = loadSummaries();

function build() {
  const lessons = [];
  const queries = [];
  const seenTopics = new Set();
  const shortfalls = [];
  let seq = 1;

  for (const spec of REPO_SPECS) {
    const filePath = path.join(KORPUS_DIR, spec.file);
    if (!fs.existsSync(filePath)) throw new Error(`Missing harvest file: ${filePath}`);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const lessonByTopic = new Map((data.lessons || []).map((l) => [l.topic, l]));

    const candidates = [];
    const seenInRepo = new Set();
    for (const q of data.queries || []) {
      const topic = Array.isArray(q.relevant) ? q.relevant[0] : null;
      if (!topic || seenTopics.has(topic) || seenInRepo.has(topic)) continue;
      const lesson = lessonByTopic.get(topic);
      if (!lesson) continue;
      const m = /:pr-(\d+)$/.exec(topic);
      if (!m) continue;
      const prNumber = Number(m[1]);

      const rawCombined = `${q.query}\n${lesson.what_worked}`;
      if (FORBIDDEN.some((p) => p.test(rawCombined))) continue;
      if (hasMention(q.query) || hasMention(lesson.what_worked)) continue;

      const cleanedQ = cleanText(q.query, { extractFiles: false }).text;
      const cleanedSol = cleanText(lesson.what_worked, { extractFiles: true });
      const sol = cleanedSol.text;

      if (cleanedQ.length < 35 || sol.length < 80) continue;
      if (/```/.test(cleanedQ) || /```/.test(sol)) continue;
      if (/\b(?:reproduction steps|steps to reproduce|expected behavior|actual behavior|system info|checklist|renovate|dependabot|bump )\b/i.test(`${cleanedQ} ${sol}`)) continue;
      if (/^(?:a quick|this pr |this fixes|this closes|i think|not sure|revert |wip |fixes\s+fixes)/i.test(sol)) continue;
      if (!/^[A-Z`]/.test(sol)) continue;

      const solWords = sol.split(/\s+/).filter((w) => /^[A-Za-z]{3,}$/.test(w));
      const qWords = cleanedQ.split(/\s+/).filter((w) => /^[A-Za-z]{3,}$/.test(w));
      if (solWords.length < 13 || qWords.length < 6) continue;

      const qTok = tokensOf(cleanedQ);
      const sTok = tokensOf(sol);
      let overlap = 0;
      for (const t of qTok) if (sTok.has(t)) overlap++;
      const jac = jaccard(qTok, sTok);
      // Require genuine topic match (>=2 shared domain terms) WITHOUT verbatim copy (Jaccard <= 0.55)
      if (overlap < 2 || jac > 0.55) continue;

      const score =
        overlap * 3 +
        (sol.match(/\b(because|when|instead of|prevents|avoid|causes|returns|throws|fails|ensure|handles|resolves)\b/gi) || []).length * 3 -
        (sol.match(/#\d+/g) || []).length * 4;

      seenInRepo.add(topic);
      candidates.push({
        topic,
        prNumber,
        rawIssue: q.query,
        rawPr: lesson.what_worked,
        filePaths: cleanedSol.filePaths,
        score,
      });
    }

    candidates.sort((a, b) => b.score - a.score || a.prNumber - b.prNumber);
    if (POOL_OUT) {
      for (const c of candidates.slice(0, Math.ceil(spec.quota * POOL_FACTOR))) {
        pool.push({
          topic: c.topic,
          repo: spec.repo,
          pr_url: `https://github.com/${spec.repo}/pull/${c.prNumber}`,
          issue: String(c.rawIssue).slice(0, 1800),
          pr: String(c.rawPr).slice(0, 3500),
        });
      }
      continue;
    }
    const picked = [];
    for (const c of candidates) {
      if (picked.length >= spec.quota) break;
      const k = summaries.get(c.topic);
      if (!k || k.drop) continue;
      const queryText = k.symptom;
      const solutionText = `Cause: ${k.cause} Fix: ${k.fix}`;
      if (jaccard(tokensOf(queryText), tokensOf(solutionText)) > 0.55) continue;
      picked.push({ ...c, queryText, solutionText });
    }
    // Fill-up: further checked summaries of the same repo (e.g. written for the
    // starter-brain pool), in harvest order. The summary is our own text; the raw
    // filters above only decide which candidates come first.
    if (picked.length < spec.quota) {
      const already = new Set(picked.map((p) => p.topic));
      for (const q of data.queries || []) {
        if (picked.length >= spec.quota) break;
        const topic = Array.isArray(q.relevant) ? q.relevant[0] : null;
        if (!topic || already.has(topic) || seenTopics.has(topic)) continue;
        const k = summaries.get(topic);
        const m = /:pr-(\d+)$/.exec(topic);
        const lesson = lessonByTopic.get(topic);
        if (!k || k.drop || !m || !lesson) continue;
        const queryText = k.symptom;
        const solutionText = `Cause: ${k.cause} Fix: ${k.fix}`;
        if (jaccard(tokensOf(queryText), tokensOf(solutionText)) > 0.55) continue;
        const filePaths = cleanText(lesson.what_worked, { extractFiles: true }).filePaths
          .filter((f) => !/\/(?:Users|home)\//.test(f));
        already.add(topic);
        picked.push({ topic, prNumber: Number(m[1]), filePaths, queryText, solutionText });
      }
    }
    if (picked.length < spec.quota) {
      shortfalls.push(`${spec.repo}: wanted ${spec.quota}, found ${picked.length}`);
    }

    for (const item of picked) {
      seenTopics.add(item.topic);
      const id = `oss-${String(seq).padStart(3, '0')}`;
      const qid = `q-oss-${String(seq).padStart(3, '0')}`;
      seq++;

      // Note: `what_failed` intentionally stores only the repository/stack context
      // (NOT the full issue query) so retrieval must genuinely match the PR fix!
      lessons.push({
        id,
        kind: 'oss_real',
        lang: 'en',
        stack: spec.lang,
        repo: spec.repo,
        license: spec.license,
        pr_number: item.prNumber,
        pr_url: `https://github.com/${spec.repo}/pull/${item.prNumber}`,
        topic: item.topic,
        what_worked: item.solutionText,
        what_failed: `Merged fix from ${spec.repo} (#${item.prNumber})`,
        file_paths: item.filePaths,
      });

      queries.push({
        id: qid,
        axis: 'oss_real_recall',
        repo: spec.repo,
        stack: spec.lang,
        query: item.queryText,
        relevant_ids: [id],
      });
    }
  }

  if (POOL_OUT) {
    fs.writeFileSync(POOL_OUT, JSON.stringify(pool, null, 1), 'utf8');
    console.log(`Pool: ${pool.length} candidates -> ${POOL_OUT}`);
    return;
  }

  if (shortfalls.length > 0) {
    throw new Error(`Shortfalls:\n  - ${shortfalls.join('\n  - ')}`);
  }

  ABSTENTION_QUERIES.forEach((text, i) => {
    queries.push({
      id: `q-oss-abs-${String(i + 1).padStart(2, '0')}`,
      axis: 'abstention',
      query: text,
      relevant_ids: [],
    });
  });

  const lessonsPayload = {
    schema_version: 2,
    track: 'oss-real',
    license: 'Apache-2.0 (summaries written by cachly; links point to MIT / Apache-2.0 / BSD-3-Clause upstream repositories)',
    note: '200 real engineering fixes from merged GitHub PRs across 16 permissive-licensed open-source repositories, each summarized in our own words (cause + fix) with a link to the PR. No issue or PR text is copied; the query is a separately written symptom description.',
    source_repos: REPO_SPECS.map((r) => ({ repo: r.repo, license: r.license, count: r.quota })),
    lessons,
  };

  const queriesPayload = {
    schema_version: 2,
    track: 'oss-real',
    license: 'Apache-2.0',
    note: '200 symptom queries (own words, derived from real closed GitHub issues) paired with merged PR lessons + 30 out-of-domain abstention queries.',
    queries,
  };

  fs.writeFileSync(
    path.join(ROOT, 'dataset', 'oss-real-lessons.json'),
    JSON.stringify(lessonsPayload, null, 2) + '\n',
    'utf8',
  );
  fs.writeFileSync(
    path.join(ROOT, 'dataset', 'oss-real-queries.json'),
    JSON.stringify(queriesPayload, null, 2) + '\n',
    'utf8',
  );

  console.log(
    `Generated oss-real track: ${lessons.length} real OSS PR lessons across ${REPO_SPECS.length} repos + ${queries.length} queries (${lessons.length} recall + ${ABSTENTION_QUERIES.length} abstention).`,
  );
}

build();
