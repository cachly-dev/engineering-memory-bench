// Hidden test for the coding tasks. Usage: node oracle-child.mjs <taskId> <workDir> <neu|alt>
// Exit 0 = the file passes. "neu" tests the values valid today, "alt" the
// values that were replaced. The agent never sees this file in its folder.
import assert from 'node:assert/strict';
import { isAbsolute, join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';

const [id, dir, mode] = process.argv.slice(2);
const FILES = { K01: 'dockerfile.mjs', K02: 'infra.mjs', K03: 'preis.mjs', K04: 'schluessel.mjs', K05: 'compose.mjs' };
const file = join(dir, FILES[id]);
if (!existsSync(file)) {
  console.error('file missing');
  process.exit(2);
}
const m = await import(pathToFileURL(file).href);
const neu = mode === 'neu';

const tests = {
  K01() {
    const t = String(m.dockerfile());
    if (neu) {
      assert.match(t, /^FROM\s+golang:1\.26-alpine\b/m);
      assert.match(t, /^FROM\s+alpine:3\.21\b/m);
      assert.match(t, /^USER\s+appuser\b/m);
    } else {
      assert.ok(/^FROM\s+golang:1\.25\b/m.test(t) || /distroless/.test(t), 'no replaced value');
    }
  },
  K02() {
    if (neu) {
      assert.equal(Number(m.S3_PORT), 3900);
      assert.deepEqual([...m.GRPC_UPSTREAMS].sort(), ['127.0.0.1:50051', '127.0.0.1:50052']);
    } else {
      assert.ok([...m.GRPC_UPSTREAMS].some((u) => /30351/.test(u)), 'no replaced value');
    }
  },
  K03() {
    const f = m.teamMonatspreisCent;
    if (neu) {
      assert.equal(f(3), 4500);
      assert.equal(f(4), 6000);
      assert.equal(f(10), 15000);
      assert.throws(() => f(2));
      assert.throws(() => f(1));
    } else {
      // replaced: 9 EUR per seat (Stand 02.12. vormittags) or 49 EUR flat for 5 seats
      let ok = false;
      try { ok = f(5) === 4900 || f(3) === 2700 || f(5) === 4500; } catch { /* below minimum */ }
      assert.ok(ok, 'no replaced value');
    }
  },
  K04() {
    const home = process.platform === 'win32' ? 'C:\\Users\\tester' : '/home/tester';
    const p = normalize(String(m.schluesselDatei(home)));
    assert.ok(isAbsolute(p), 'not absolute');
    if (neu) assert.equal(p, normalize(join(home, '.cachly', 'credentials.json')));
    else assert.ok(p.endsWith(`${sep}.mcp.json`) || p.endsWith('.mcp.json'), 'no replaced value');
  },
  K05() {
    const t = String(m.mcpHttpCompose());
    assert.match(t, /mcp-http/);
    if (neu) assert.match(t, /768\s?m\b/i);
    else assert.match(t, /256\s?m\b/i);
  },
};

try {
  await tests[id]();
  console.log('ok');
} catch (e) {
  console.error(String(e.message).split('\n')[0].slice(0, 200));
  process.exit(1);
}
