// Models an old terminal the way a person would, with the mouse, keys and panels alone: node tests/app/terminal.mjs [folder]
import { Person } from './drive.mjs'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = (process.argv[2] ?? new URL('../../build/terminal', import.meta.url).pathname) + '/', till = +(process.argv[3] ?? 99); mkdirSync(out, { recursive: true });
const p = await Person.make(1600, 1000); p.rest(); let shots = 0; const shoot = async (n) => { p.move(1000, 22); p.rest(); await p.shoot(`${out}${++shots}-${n}.png`); if (shots >= till) { console.log(p.desk.fault?.stack ?? 'stopped'); process.exit(); } };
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
inset(.008, .012); await shoot('lip');
p.press('Front'); p.rest(); p.key('k'); const a = p.spot(.092, .41, .058), b = p.spot(.092, .05, .058); p.drag(...a, ...b, { mods: 0 }); p.rest(); await shoot('knife');
// The screen: a deep opening with sloped sides, and glass that bulges both ways.
p.key('2'); pick([-.03, .23, .058], front); const inset2 = (x, w, d) => { p.key('i'); const q = p.spot(x, .23, .058); p.drag(...q, q[0] + 30, q[1]); set({ Width: w, Depth: d }); };
inset2(-.03, .016, .026); p.press('Bulge'); set({ Height: .026, Steps: 6 }); await shoot('glass');
// The strip for the controls, with two knobs and a switch standing on it.
pick([.12, .23, .058], front); inset2(.12, .004, .006); p.press('Cylinder'); p.rest(); set({ W: .026, H: .014, D: .026, Sides: 10 }); p.put('Y', .215); p.press('Round edges'); set({ Width: .003, Steps: 1 });
p.key('d', 2); p.rest(); set({ X: .121, Y: .17 }); p.key('2'); pick([.12, .3, .052], front); p.press('Box'); p.rest(); set({ W: .02, H: .008, D: .014 }); p.put('Y', .125); await shoot('controls');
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
name('Cable', 'Cord'); name('Box 5', 'Keys'); name('Box 4', 'Keyboard'); name('Box 3', 'Foot'); name('Cylinder 3', 'Neck'); name('Box 2', 'Switch'); name('Cylinder 2', 'Knob low'); name('Cylinder', 'Knob high'); name('Box', 'Case');
{ const t = p.find('Name'); p.click(t.x + 100, t.y + t.h / 2); p.key('a', 2); p.type('terminal'); p.key('enter'); p.rest(); }

// Texture. Beige plastic all over, dark plastic on the knobs, a red switch.
p.key('f2'); p.rest(); p.reach('Lay out again'); p.press('Size', -1); p.press('512'); p.rest();
const color = (n, hex) => { const t = p.reach('Color', n); p.click(p.w - 40, t.y + t.h / 2); p.rest(); const h = p.find('Hex', -1); p.click(h.x + 90, h.y + h.h / 2); p.key('a', 2); p.type(hex); p.key('enter'); p.key('esc'); p.rest(); };
const material = (m, on, hex) => { p.reach('Material', -1); p.press('Material', -1); p.press(m, -1); p.rest(); if (hex) color(-1, hex); if (on.length) { p.press('Mask'); for (const o of on) { p.press('Objects', -1); p.press(o, -1); } p.press('Mask'); } p.rest(); };
material('Office plastic', []); material('Black plastic', ['Knob high', 'Knob low']); material('Toy plastic', ['Switch']); await shoot('plastic');
const wear = (m, amount) => { p.press('Wear'); p.press(m, -1); p.rest(); if (amount) p.put('Opacity', amount, -1); p.rest(); }; wear('Crevice dirt', 35); wear('Grime', 25); wear('Scuffed edges', 35);
// The picture on the glass: pick its faces with a box from the front, then drop the picture.
p.key('f1'); p.key('2'); see(front); p.press('Front'); p.key('h'); p.rest(); p.key('v'); p.drag(...p.spot(-.13, .33, .04), ...p.spot(.072, .13, .04)); p.rest(); p.press('Texture detail'); p.press('4 times'); p.rest(); await shoot('glass-picked');
p.desk.file(3, 'screen.png', new Uint8Array(readFileSync(new URL('../photos/terminal-screen.png', import.meta.url)))); p.rest(); p.key('f2'); p.rest(); p.press('Placement'); p.press('Straight through'); p.put('Glow', 100, -1); p.put('Colors', 0); p.rest();
p.press('Other maps'); const tick = (n, v) => { const t = p.reach(n, -1); p.click(t.x - 14, t.y + t.h / 2); p.rest(); p.put(n, v, -1); }; tick('Roughness', .08); await shoot('screen');
// Preview: dark, with the screen as a light.
p.key('f4'); p.rest(); const turn = (x, y) => { const q = p.port(); p.drag(q.x + 200, q.y + 300, q.x + 200 + x, q.y + 300 + y, { steps: 5 }); }; turn(-70, 45); p.key('h'); p.rest(); const near = (n) => { const q = p.port(); for (let i = 0; i < n; i++) p.wheel(q.x + q.w * .5, q.y + q.h * .47, -100); p.rest(); }; near(2); await shoot('studio');
p.press('Rim light'); p.rest(); p.press('Sun'); p.put('Strength', .35, -1); p.press('Sun'); p.put('Glow', 2.2, -1); p.press('Lamp 1'); if (!p.texts().some((t) => t.text === 'Beam')) p.press('On', -1); p.rest();
const lamp = (n, v) => p.put(n, v, -1); { const t = p.reach('Color', -1); p.click(p.w - 40, t.y + t.h / 2); p.rest(); const h = p.find('Hex', -1); p.click(h.x + 90, h.y + h.h / 2); p.key('a', 2); p.type('40ff80'); p.key('enter'); p.key('esc'); p.rest(); }
lamp('Strength', .14); lamp('Size', .1); await shoot('lamp'); lamp('X', -.03); lamp('Y', .22); lamp('Z', .2); p.press('Lamp 1'); p.rest(); await shoot('dark');
p.press('PlayStation'); near(3); await shoot('dark-playstation'); p.key('h'); p.rest(); p.press('Clean'); p.press('All maps'); p.rest(); await shoot('maps'); p.press('Finished');
p.key('f1'); p.key('1'); p.key('esc'); p.rest(); await shoot('wireframe');
const save = (key, name) => { p.key(key, 2); p.frame(); p.frame(); writeFileSync(out + name, p.files.at(-1).bytes); }; save('e', 'terminal.glb'); save('s', 'terminal.bmesh');
console.log(p.desk.fault?.stack ?? 'fine'); process.exit();
