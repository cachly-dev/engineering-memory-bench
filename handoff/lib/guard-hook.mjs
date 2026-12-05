#!/usr/bin/env node
// PreToolUse hook for stage 0J. Forwards the planned tool call to the local
// guard (jev-guard.mjs) and denies it when the guard says so. Lets the call
// pass on any error and after 3 s.
//   node guard-hook.mjs <port>
const port = process.argv[2];
let raw = '';
process.stdin.on('data', (d) => (raw += d));
process.stdin.on('end', async () => {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: raw || '{}',
      signal: AbortSignal.timeout(3000),
    });
    const out = await res.json();
    if (out.decision === 'deny' && out.lesson) {
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'deny',
          permissionDecisionReason: `Stored lesson for this project: ${out.lesson}`,
        },
      }));
    }
  } catch {
    // pass through
  }
  process.exit(0);
});
