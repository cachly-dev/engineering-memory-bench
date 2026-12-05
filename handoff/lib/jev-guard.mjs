#!/usr/bin/env node
// Stage 0J "Jev guard": a local service behind a PreToolUse hook (guard-hook.mjs).
//
// For every planned Bash/PowerShell/Write/Edit/MultiEdit/NotebookEdit call it
// asks Jev ONE choice question: which stored lesson must the agent know before
// this action? Options: `none` and at most 25 candidate lessons. When a lesson
// wins with p >= 0.6, the hook denies the call once, with the lesson text as the
// reason. Each lesson stops at most once per run. On any error the call passes.
//
//   node jev-guard.mjs --source notes --repo <dir> --log <log.jsonl> --budget <file>
//   node jev-guard.mjs --source cachly --instance <id> --log <log.jsonl> --budget <file>
//
// Keys come from the environment of this process only (TYPESAFE_API_KEY, and
// BENCH_CACHLY_KEY_FILE for --source cachly); the agent never sees them.
// Prints "PORT <n>" once it listens on 127.0.0.1.
import http from 'node:http';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
const { values } = isMain
  ? parseArgs({
    options: {
      source: { type: 'string' }, repo: { type: 'string' }, instance: { type: 'string' },
      log: { type: 'string' }, budget: { type: 'string' },
    },
  })
  : { values: {} };

export const JEV_URL = 'https://api.typesafe.ai/v1/systemone';
export const PRICE_PER_MTOK = 0.042; // USD per million input tokens
export const BUDGET_USD = 1.0; // hard cap over all 0J runs
export const THRESHOLD = 0.6;
export const MAX_CANDIDATES = 25;
const ACTION_CHARS = 2000;
const LESSON_CHARS = 600;

// ── Candidates ────────────────────────────────────────────────────────────────
// Notes: paragraphs and list items of CLAUDE.md and AGENTS.md, in file order,
// duplicates removed, at most 25.
export function noteCandidates(texts) {
  const seen = new Set();
  const out = [];
  for (const text of texts) {
    const blocks = [];
    let current = [];
    const flush = () => {
      const t = current.join(' ').replace(/\s+/g, ' ').trim();
      if (t) blocks.push(t);
      current = [];
    };
    for (const line of String(text).split(/\r?\n/)) {
      if (/^\s*$/.test(line) || /^\s*```/.test(line)) { flush(); continue; }
      if (/^\s*#/.test(line)) { flush(); continue; } // headings are not lessons
      if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) { flush(); current.push(line.replace(/^\s*([-*+]|\d+[.)])\s+/, '')); continue; }
      current.push(line.trim());
    }
    flush();
    for (const b of blocks) {
      const key = b.toLowerCase();
      if (b.length < 12 || seen.has(key)) continue;
      seen.add(key);
      out.push(b.slice(0, LESSON_CHARS));
    }
  }
  return out.slice(0, MAX_CANDIDATES);
}

let notes = null;
function notesNow() {
  if (notes) return notes;
  const texts = ['CLAUDE.md', 'AGENTS.md'].map((f) => join(values.repo, f)).filter(existsSync).map((p) => readFileSync(p, 'utf8'));
  notes = noteCandidates(texts);
  return notes;
}

async function cachlyCandidates(action) {
  const key = JSON.parse(readFileSync(process.env.BENCH_CACHLY_KEY_FILE, 'utf8')).mcpServers.cachly.env.CACHLY_JWT;
  const res = await fetch(`https://api.cachly.dev/api/v1/instances/${values.instance}/recall`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ ambient_query: action, limit: MAX_CANDIDATES, source: 'api' }),
    signal: AbortSignal.timeout(2500),
  });
  if (!res.ok) throw new Error(`recall HTTP ${res.status}`);
  const body = await res.json();
  return (body.top_lessons || []).slice(0, MAX_CANDIDATES).map((l) => `${l.topic}: ${l.what_worked}`.replace(/\s+/g, ' ').slice(0, LESSON_CHARS));
}

// ── Budget (shared by all runs through one file) ─────────────────────────────
function spent() {
  return existsSync(values.budget) ? JSON.parse(readFileSync(values.budget, 'utf8')).usd : 0;
}
function addSpent(usd) {
  writeFileSync(values.budget, JSON.stringify({ usd: spent() + usd }));
}

const used = new Set();

async function decide(payload) {
  const t0 = Date.now();
  const action = `${payload.tool_name}: ${JSON.stringify(payload.tool_input ?? {})}`.slice(0, ACTION_CHARS);
  const entry = { ts: new Date().toISOString(), tool: payload.tool_name, action: action.slice(0, 300) };
  try {
    if (spent() >= BUDGET_USD) return { ...entry, decision: 'allow', why: 'budget-exhausted', ms: Date.now() - t0 };
    const candidates = values.source === 'cachly' ? await cachlyCandidates(action) : notesNow();
    entry.candidates = candidates.length;
    if (!candidates.length) return { ...entry, decision: 'allow', why: 'no-candidates', ms: Date.now() - t0 };
    const criteria = { none: 'No stored lesson applies to this action.' };
    candidates.forEach((c, i) => (criteria[`k${i}`] = c));
    // The hook waits 3 s at most; the guard keeps 0.1 s of that for the way back.
    const left = 2900 - (Date.now() - t0);
    if (left < 200) return { ...entry, decision: 'allow', why: 'too-slow', ms: Date.now() - t0 };
    const res = await fetch(JEV_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${process.env.TYPESAFE_API_KEY}` },
      body: JSON.stringify({
        model: 'jev-latest',
        state: { action, context: 'A coding agent is about to run this tool call in its project.' },
        questions: {
          lektion: {
            type: 'choice',
            instructions: 'Which stored lesson must the agent know before this action? Choose none if no lesson applies.',
            criteria,
          },
        },
      }),
      signal: AbortSignal.timeout(left),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ...entry, decision: 'allow', why: `jev-http-${res.status}`, ms: Date.now() - t0 };
    const tokens = body.usage?.input_tokens ?? 0;
    const usd = (tokens / 1e6) * PRICE_PER_MTOK;
    addSpent(usd);
    const answer = body.answers?.lektion ?? {};
    const choice = answer.choice;
    const p = answer.probabilities?.[choice] ?? answer.confidence ?? 0;
    Object.assign(entry, { jevModel: body.model, tokens, usd, choice, p });
    const lesson = choice && choice !== 'none' ? criteria[choice] : null;
    if (Date.now() - t0 > 2900) return { ...entry, decision: 'allow', why: 'too-slow', lessonSkipped: lesson, ms: Date.now() - t0 };
    if (lesson && p >= THRESHOLD && !used.has(lesson)) {
      used.add(lesson);
      return { ...entry, decision: 'deny', lesson, ms: Date.now() - t0 };
    }
    return { ...entry, decision: 'allow', why: lesson ? (p < THRESHOLD ? 'below-threshold' : 'already-stopped-once') : 'none', ms: Date.now() - t0 };
  } catch (e) {
    return { ...entry, decision: 'allow', why: `error: ${e.name === 'TimeoutError' ? 'timeout' : e.message}`, ms: Date.now() - t0 };
  }
}

if (values.source) {
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => (raw += d));
    req.on('end', async () => {
      let payload = {};
      try { payload = JSON.parse(raw || '{}'); } catch { /* empty */ }
      const out = await decide(payload);
      appendFileSync(values.log, JSON.stringify(out) + '\n');
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(out));
    });
  });
  server.listen(0, '127.0.0.1', () => process.stdout.write(`PORT ${server.address().port}\n`));
}
