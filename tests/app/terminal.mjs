// Models an old terminal the way a person would, with the mouse, keys and panels alone: node tests/app/terminal.mjs [folder]
import { Person } from './drive.mjs'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = (process.argv[2] ?? new URL('../../build/terminal', import.meta.url).pathname) + '/', till = +(process.argv[3] ?? 99); mkdirSync(out, { recursive: true });
const p = await Person.make(1600, 1000); p.rest(); let shots = 0; const shoot = async (n) => { p.move(400, 980); p.rest(); await p.shoot(`${out}${++shots}-${n}.png`); if (shots >= till) { console.log(p.desk.fault?.stack ?? 'stopped'); process.exit(); } };
const ahead = () => { const m = p.port().m; return [m[3], m[7], m[11]]; }, dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
/** Turns the view until a side that looks along `n` can be seen. */
const see = (n) => { for (let i = 0; i < 40 && dot(ahead(), n) > -0.45; i++) { const q = p.port(), up = Math.abs(n[1]) > 0.5; p.drag(q.x + 40, q.y + q.h - 60, q.x + 40 + (up ? 0 : 90), q.y + q.h - 60 + (up ? (n[1] > 0 ? 40 : -40) : 0), { button: 1, steps: 3 }); } };
const pick = (at, n, mods = 0) => { see(n); p.key('h'); p.rest(); p.key('v'); p.click(...p.spot(...at), mods); p.rest(); };
const set = (o) => { for (const k in o) p.put(k, o[k]); }, add = (shape, size, at) => { p.press(shape); p.rest(); set(size); set(at); p.rest(); };
const back = [0, 0, -1], front = [0, 0, 1], top = [0, 1, 0];

// The case: a box that gets narrower toward the back, rounded.
p.put('W', .38); p.put('H', .32); p.put('D', .14); p.put('Y', .07); p.key('h'); p.rest();
p.key('2'); pick([0, .23, -.07], back); p.press('Extrude', -1); set({ Distance: .2, 'End size': 76 }); p.key('h'); p.rest(); await shoot('taper');
p.key('1'); p.press('Round edges'); set({ Width: .03, Steps: 3 }); await shoot('rounded');
// The front: a lip, then a cut into screen and controls.
p.key('2'); pick([0, .23, .07], front); const inset = (w, d) => { p.key('i'); const q = p.spot(0, .23, .07); p.drag(...q, q[0] + 30, q[1]); set({ Width: w, Depth: d }); };
inset(.01, .006); await shoot('lip');
p.press('Front'); p.rest(); p.key('k'); const a = p.spot(.092, .41, .064), b = p.spot(.092, .05, .064); p.drag(...a, ...b, { mods: 0 }); p.rest(); await shoot('knife');
// The screen: a deep opening with sloped sides, and glass that bulges both ways.
p.key('2'); pick([-.03, .23, .064], front); const inset2 = (x, w, d) => { p.key('i'); const q = p.spot(x, .23, .064); p.drag(...q, q[0] + 30, q[1]); set({ Width: w, Depth: d }); };
inset2(-.03, .016, .026); p.press('Bulge'); set({ Height: .02, Steps: 5 }); await shoot('glass');
// The strip for the controls, with two knobs and a switch standing on it.
pick([.12, .23, .064], front); inset2(.12, .006, .004); p.press('Cylinder'); p.rest(); set({ W: .026, H: .014, D: .026, Sides: 10 }); p.put('Y', .215); p.press('Round edges'); set({ Width: .003, Steps: 1 });
p.key('d', 2); p.rest(); set({ X: .121, Y: .17 }); p.key('2'); pick([.12, .3, .06], front); p.press('Box'); p.rest(); set({ W: .02, H: .008, D: .014 }); p.put('Y', .125); await shoot('controls');
// What it stands on.
add('Cylinder', { W: .15, H: .05, D: .15, Sides: 14 }, { X: 0, Y: .03, Z: -.06 }); add('Box', { W: .27, H: .03, D: .25 }, { X: 0, Y: 0, Z: -.05 }); p.press('Round edges'); set({ Width: .012, Steps: 2 }); p.key('h'); p.rest(); await shoot('foot');
// The keyboard, higher at the back, and its keys in rows.
add('Box', { W: .42, H: .02, D: .17 }, { X: 0, Y: 0, Z: .3 }); p.key('3'); see(top); pick([0, .02, .215], top); p.put('Y', .038); p.key('1'); p.press('Round edges'); set({ Width: .006, Steps: 2 }); await shoot('keyboard');
const keys = (w, x, z, nx, nz) => { add('Box', { W: w, H: .012, D: .0165 }, { X: x, Y: .03, Z: z }); p.key('2'); pick([x, .042, z], top); set({ W: w - .004, D: .012 }); p.key('1'); p.rest(); if (nx * nz > 1) { p.press('Repeat'); set({ 'Along X': nx, 'Step X': .0195, 'Along Z': nz, 'Step Z': .0195 }); } p.rest(); };
keys(.0165, -.185, .238, 14, 1); keys(.0165, -.185, .262, 14, 4); keys(.12, -.06, .34, 1, 1); keys(.0165, .11, .262, 4, 5); await shoot('keys');
// All keys together, leaning like the keyboard.
p.click(...p.spot(-.185, .042, .238)); for (const [x, z] of [[-.185, .262], [-.06, .34], [.11, .262]]) p.click(...p.spot(x, .042, z), 1); p.press('Join'); p.press('Turn X'); p.put('Around X', 6); p.put('Y', .034, -1); p.rest(); await shoot('leaning-keys');
// The coiled cable from the keyboard to the back of the foot.
p.press('Cable'); p.rest(); const points = [[-.14, .02, .222], [-.1, .013, .16], [.08, .013, .155], [.1, .013, .06]]; points.forEach((q, i) => { p.put('Point', i + 1); set({ X: q[0], Y: q[1], Z: q[2] }); });
set({ Thickness: .005, Sides: 4, Coils: 16, 'Coil width': .02 }); see([.5, .4, .7]); p.key('h'); p.rest(); await shoot('cable');
const name = (was, is) => { const t = p.reach(was, -1); p.twice(t.x + 10, t.y + t.h / 2); p.key('a', 2); p.type(is); p.key('enter'); p.rest(); };
console.log(p.desk.fault?.stack ?? 'fine'); process.exit();
