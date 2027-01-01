// Presses, drags and types at random for a while: node tests/app/fuzz.mjs [seed] [seconds]. Nothing may trap, and undo and redo have to bring back exactly what was there.
import { Person } from './drive.mjs';
let seed = +(process.argv[2] ?? 1); const until = Date.now() + 1000 * +(process.argv[3] ?? 40), rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }, any = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const p = await Person.make(1300, 820); p.rest(); const said = []; let acts = 0, checks = 0;
const state = () => { const d = p.desk; return d.safe(() => [...d.take(Uint32Array, 'bm_digest', 5)], [0, 0, 0, 0, 0]); }, at = () => [int(80, 1000), int(50, 810)];
const pic = new Uint8Array(await (async () => { const { png } = await import('./drive.mjs'), o = Buffer.alloc((40 * 3 + 1) * 30); for (let i = 0; i < o.length; i++) o[i] = i % 121 ? int(0, 255) : 0; return png(40, 30, o); })());
const deeds = {
  press() { const t = any(p.texts().filter((t) => !/^(1024|2048|New|Open|Night colors)$/.test(t.text))); if (!t) return; said.push(`press ${t.text}`); p.click(Math.min(t.x + t.w * rnd(), 1295), Math.min(t.y + t.h / 2, 815), any([0, 0, 0, 1, 2])); },
  pull() { const t = any(p.texts().filter((t) => t.x > 1000)); if (!t) return; said.push(`pull ${t.text}`); p.drag(t.x + 4, t.y + t.h / 2, t.x + int(-80, 160), t.y + int(-10, 60), { steps: 4 }); },
  click() { const q = at(); said.push(`click ${q}`); p.click(...q, any([0, 0, 1, 2])); }, twice() { const q = at(); said.push(`twice ${q}`); p.twice(...q); },
  drag() { const q = at(), r = at(); said.push(`drag ${q} ${r}`); p.drag(...q, ...r, { mods: any([0, 0, 0, 1, 2, 4]), button: any([0, 0, 0, 0, 1, 2]), steps: int(2, 9) }); }, wheel() { p.wheel(...at(), int(-300, 300)); },
  key() { const k = any([...'1234wrseibckdvfmlgtzqphyo[]', 'del', 'esc', 'up', 'left', 'enter', 'tab', 'f1', 'f2', 'f3', 'f4', 'f5']), m = any([0, 0, 0, 1]); said.push(`key ${k} ${m}`); p.key(k, m); }, all() { said.push('all'); p.key('a', 2); }, copy() { said.push('copy'); p.key('d', 2); },
  mode() { const k = any(['f1', 'f1', 'f2', 'f3', 'f4', 'f5']); said.push(k); p.key(k); }, picture() { if (rnd() < 0.3) { said.push('picture'); p.desk.file(any([3, 4, 6, 7, 5, 13, 13]), 'noise.png', pic); } }, half() { said.push('half'); p.move(...at()); p.down(); p.move(...at()); if (rnd() < 0.5) p.key(any(['esc', 'f2', 'f1', 'del'])); p.up(); },
};
const names = Object.keys(deeds); let past = {}; const calm = () => { p.up(); p.key('esc'); p.key('esc'); p.key('esc'); for (let i = 0; i < 3; i++) p.frame(300); }, same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2], bad = (why) => { console.log(`seed ${process.argv[2] ?? 1}: ${why}\n  ${said.slice(-25).join('\n  ')}`); process.exit(1); };
while (Date.now() < until) {
  for (let i = 0; i < 25; i++) { const n = any(names); deeds[n](); acts++; if (p.desk.fault) bad(`trap: ${p.desk.fault.stack.split('\n').slice(0, 8).join('\n    ')}`); if (/^(press|pull)/.test(said.at(-1) ?? '')) { calm(); } const s = state(); if (p.desk.fault) bad(`trap: ${p.desk.fault.stack.split('\n').slice(0, 8).join('\n    ')}`); said[said.length - 1] += `   (${s[3]} back, ${s[4]} forward)`; past[s[3]] = s; for (const k in past) if (+k > s[3]) delete past[k]; }
  calm(); p.key('f1'); p.frame(); const end = state(); past[end[3]] = end; const back = {}; let n = end[3];
  for (let i = 0; n > 0 && i < 60; i++) { p.key('z', 2); const s = state(); if (s[3] !== n - 1) bad(`undo went from ${n} to ${s[3]}`); n = s[3]; back[n] = s; if (past[n] && !same(past[n], s)) bad(`undo to ${n} differs: ${past[n]} / ${s}`); }
  const from = n; while (n < end[3]) { p.key('y', 2); const s = state(); if (s[3] !== n + 1) bad(`redo went from ${n} to ${s[3]}`); n = s[3]; const w = n === end[3] ? end : back[n]; if (w && !same(w, s)) bad(`redo to ${n} differs: ${w} / ${s}`); }
  checks++; if (from > 80) { p.desk.start(); p.rest(); past = {}; }
}
console.log(`seed ${process.argv[2] ?? 1}: ${acts} actions, undone and redone ${checks} times, no trap`); process.exit();
