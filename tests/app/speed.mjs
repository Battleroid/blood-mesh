// How long frames take without the drawing: node tests/app/speed.mjs
import { Person } from './drive.mjs';
const p = await Person.make(1600, 1000); p.rest(); const time = (f) => { const t = performance.now(); f(); return performance.now() - t; }, say = (what, v) => { v.sort((a, b) => a - b); console.log(`${what.padEnd(44)} usual ${v[v.length >> 1].toFixed(1)} ms, worst ${v.at(-1).toFixed(1)} ms`); };
const frames = (n, f) => Array.from({ length: n }, (_, i) => time(() => { f?.(i); p.frame(); }));
say('resting', frames(30)); for (let i = 0; i < 5; i++) { p.press('Ball'); p.put('X', (i - 2) * 1.2); } p.key('h'); p.rest();
const drag = (what) => { const c = p.spot(0, .5, .4); p.move(...c); p.down(); say(what, frames(40, (i) => p.send(1, c[0] + i * 3, c[1] + Math.sin(i / 3) * 40, 1, 0))); say(`${what}, letting go`, [time(() => p.up())]); p.rest(); };
p.key('w'); drag('moving a ball');
for (const side of [256, 512, 1024, 2048]) { p.key('f2'); p.rest(); p.reach('Lay out again'); p.press('Size', -1); say(`size ${side}`, [time(() => p.press(String(side)))]); if (side === 256) { p.press('Material'); p.press('Black plastic'); p.press('Wear'); p.press('Rust in crevices'); p.press('Paint', -1); p.rest(); } p.key('f3'); p.rest(); drag(`painting at ${side}`); say(`undo at ${side}`, [time(() => { p.key('z', 2); p.rest(); })]); }
p.key('f4'); say('preview', frames(30)); process.exit();
