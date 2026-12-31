// Presses the mock in WebAssembly the way a browser would, and looks at what comes out: node tests/ui/press.mjs
import assert from 'node:assert/strict'; import { Mock, draw, rest, click, W, H } from './look.mjs';
const at = (m, x, y, b) => { click(m, x, y, b); rest(m); return m.log(); }, key = (m, k, mods = 0) => { m.send(5, mods, 0, 0, k); m.send(6, mods, 0, 0, k); rest(m); return m.log(); };
const px = (p, x, y) => [...p.o.subarray(y * (p.W * 3 + 1) + 1 + x * 3).subarray(0, 3)], near = (a, b, d = 12) => a.every((v, i) => Math.abs(v - b[i]) <= d);

const m = new Mock(); rest(m, W, H, 1, 60);
assert.equal(m.frame(W, H), 0, 'nothing moves by itself'); const still = await draw(m, W, H, 1);
assert.deepEqual(at(m, 640, 22), ['mode 0']); assert.deepEqual(at(m, 36, 180), ['tool 2']); assert.deepEqual(at(m, 36, 664), [], 'a tool that is off');
assert.deepEqual(at(m, 600, 300), ['stroke']);
// A drag that leaves the view stays the view's.
m.send(1, 1300, 324, 1, 0); m.send(2, 1300, 324, 0, 0); rest(m); m.send(1, 1356, 324, 1, 0); rest(m); m.send(3, 1356, 324, 0, 0); rest(m); assert.deepEqual(m.log(), ['stroke']);
m.send(1, 1400, 91, 1, 0); m.send(2, 1400, 91, 0, 0); for (let i = 0; i < 30; i++) { m.send(1, 1400 + i * 3, 91, 1, 0); m.frame(W, H); } m.send(3, 1490, 91, 0, 0); rest(m);
{ const l = m.log(); assert.equal(l[0], 'size start'); assert.equal(l.at(-1), 'size done'); assert.equal(l.filter((s) => s === 'size start').length, 1); assert.ok(l.length > 10); }
// The list of the dropdown lies over the sections below it.
assert.deepEqual(at(m, 1460, 232), []); const open = await draw(m, W, H, 1); assert.ok(near(px(open, 1560, 324), [220, 222, 224]) && !near(px(still, 1511, 324), [220, 222, 224])); assert.deepEqual(at(m, 1400, 358), ['blend 4']);
assert.deepEqual(at(m, 700, 500, 2), []); assert.deepEqual(at(m, 740, 516), ['context 0']);
assert.deepEqual(at(m, 1550, 22), ['export']); assert.deepEqual(at(m, 640, 22), []); assert.deepEqual(key(m, 27), ['answer 0']);
at(m, 30, 22); m.send(1, 74, 24, 1, 0); rest(m); assert.deepEqual(at(m, 100, 78), ['Edit 1'], 'the menu beside it opens as the pointer passes');
// A sharp line: one row of its color, none of it in the rows beside.
for (const d of [1, 1.25, 1.5, 2, 3]) { const n = new Mock(); rest(n, 400, 300, d); const p = await draw(n, 400, 300, d), t = Math.max(1, Math.floor(d + .25)), y = Math.round(44 * d); assert.ok(near(px(p, 5, y - 1), [133, 136, 141], 4) && near(px(p, 5, y - t), [133, 136, 141], 4) && !near(px(p, 5, y - t - 1), [133, 136, 141], 30), `at ${d}`); }

// Anything at all, thousands of times, in windows of every size: none of it may stop the instance.
let seed = 7; const rnd = (n) => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32 * n, some = [8, 9, 9, 13, 27, 32, 256, 257, 258, 259, 260, 261, 264, 65, 67, 86, 88];
for (const [w, h] of [[1600, 1000], [700, 400], [90, 60], [1, 1], [0, 0]]) {
  const f = new Mock(rnd(8) < 1 ? 1 : 0, rnd(2) | 0); let x = 0, y = 0;
  for (let i = 0; i < 1500; i++) {
    for (let k = rnd(4) | 0; k >= 0; k--) {
      const r = rnd(100); if (r < 45) { const near = rnd(1) < .7; x = near ? x + rnd(60) - 30 : rnd(w * 1.1); y = near ? y + rnd(60) - 30 : rnd(h * 1.1); f.send(1, x, y, 1, rnd(4) | 0); } else if (r < 60) f.send(2, x, y, rnd(1) < .8 ? 0 : rnd(4) | 0, 0); else if (r < 78) f.send(3, x, y, rnd(1) < .8 ? 0 : rnd(4) | 0, 0);
      else if (r < 82) f.send(4, 0, rnd(600) - 300, 0, 0); else if (r < 90) f.send(5, rnd(4) | 0, 0, 0, some[rnd(some.length) | 0]); else if (r < 98) f.send(7, 0, 0, 0, [48 + rnd(10) | 0, 42 + rnd(6) | 0, 97 + rnd(26) | 0, 0x1f600, 233, 0xd800][rnd(6) | 0]); else f.send(8 + rnd(2) | 0, 0, 0, 0, 0);
    }
    f.frame(rnd(40) < 1 ? 0 : w, h, rnd(60) < 1 ? 2 : 1, rnd(50));
  }
  await draw(f, Math.max(w, 1), Math.max(h, 1), 1);
}
console.log('ok');
process.exit(process.exitCode ?? 0);
