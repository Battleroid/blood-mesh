// Models and paints a flip phone the way a person would, with the mouse, keys and panels alone: node tests/app/phone.mjs [folder]
// Ten times its real size, so whole numbers are easy to type. Export shrinks it.
import { Person } from './drive.mjs'; import { mkdirSync, writeFileSync } from 'node:fs';
const out = (process.argv[2] ?? new URL('../../build/phone', import.meta.url).pathname) + '/', till = +(process.argv[3] ?? 99); mkdirSync(out, { recursive: true });
const p = await Person.make(1600, 1000); p.rest(); let shots = 0; const end = () => { console.log(p.desk.fault?.stack ?? 'fine'); process.exit(); }, shoot = async (n) => { p.move(1000, 12); p.rest(); await p.shoot(`${out}${++shots}-${n}.png`); if (shots >= till) end(); };
const ahead = () => { const m = p.port().m; return [m[3], m[7], m[11]]; }, dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const see = (n) => { for (let i = 0; i < 40 && dot(ahead(), n) > -0.45; i++) { const q = p.port(), up = Math.abs(n[1]) > 0.5; p.drag(q.x + 40, q.y + q.h - 60, q.x + 40 + (up ? 0 : 90), q.y + q.h - 60 + (up ? (n[1] > 0 ? 40 : -40) : 0), { button: 1, steps: 3 }); } };
const pick = (at, n, mods = 0) => { see(n); p.key('h'); p.rest(); p.key('v'); p.click(...p.spot(...at), mods); p.rest(); };
const set = (o) => { for (const k in o) p.put(k, o[k]); }, add = (shape, size, at) => { p.press(shape); p.rest(); set(size); set(at); p.rest(); };
const back = [0, 0, -1], front = [0, 0, 1], top = [0, 1, 0], under = [0, -1, 0], right = [1, 0, 0], left = [-1, 0, 0];
/** Where a point of the closed cover is once it is open, and which way its outside looks. */
const at_flip = (x, y, z) => { const t = 155 * Math.PI / 180, a = y - .135, b = z - .125; return [x, .135 + a * Math.cos(t) - b * Math.sin(t), .125 + a * Math.sin(t) + b * Math.cos(t)]; }, out_flip = [0, -Math.sin(155 * Math.PI / 180), Math.cos(155 * Math.PI / 180)];
const name = (was, is) => { const t = p.reach(was, -1); p.twice(t.x + 10, t.y + t.h / 2); p.key('a', 2); p.type(is); p.key('enter'); p.rest(); };
// The body from the keys up: each part is the top face pulled up, the thick part first made deeper.
set({ W: .58, H: .86, D: .18, Y: .06 }); p.key('h'); p.rest(); p.key('2'); pick([0, .92, 0], top); const up = (d, size = 100) => { p.press('Extrude', -1); set({ Distance: d, 'End size': size }); };
up(.1); set({ D: .26, Z: .02 }); up(.52); up(.09, 66); pick([0, .06, 0], under); up(.06, 74); p.key('h'); p.rest(); await shoot('body');
// The four long edges, with all that goes on from them.
p.key('3'); for (const [x, z, n] of [[.29, .09, [.7, 0, .7]], [-.29, .09, [-.7, 0, .7]], [-.29, -.09, [-.7, 0, -.7]], [.29, -.09, [.7, 0, -.7]]]) { see(n); p.key('h'); p.rest(); p.click(...p.spot(x, .5, z), x > 0 && z > 0 ? 0 : 1); } p.key('l'); p.rest(); p.press('Bevel', -1); set({ Width: .04, Steps: 1 }); await shoot('edges');
// The earpiece: a round opening, put in place, then pushed in.
p.key('2'); pick([0, 1.3, .15], front); p.press('Front'); p.rest(); p.key('k'); p.drag(...p.spot(-.4, 1.22, .15), ...p.spot(.4, 1.22, .15)); p.rest(); p.key('2'); pick([0, 1.3, .15], front); p.press('Round corners'); set({ Width: .03, 'Round corners': .3, Steps: 2 }); set({ W: .27, H: .27, Y: 1.38 }); p.press('Extrude', -1); set({ Distance: -.035, 'End size': 82 }); p.key('h'); p.rest(); await shoot('earpiece');
// The cover, closed: a slab with a narrower end, a neck and a round bar, all one part that turns around the bar.
p.key('1'); add('Box', { W: .55, H: .6, D: .057 }, { X: 0, Y: .185, Z: .1435 }); p.key('2'); pick([0, .785, .1435], top); up(.075, 76); p.key('1');
add('Box', { W: .3, H: .06, D: .045 }, { X: 0, Y: .13, Z: .148 }); add('Cylinder', { W: .086, H: .3, D: .086, Sides: 6 }, { X: 0, Y: .3, Z: .125 }); p.press('Turn Z'); set({ Y: .135 }); p.press('Pivot to middle'); await shoot('bar');
const list = (n, mods = 0) => { const t = p.reach(n, -1); p.click(t.x + 6, t.y + t.h / 2, mods); p.rest(); };
list('Box 2'); list('Box 3', 1); list('Cylinder', 1); p.press('Join'); name('Box 2', 'Flip'); 
name('Box', 'Body'); list('Flip'); p.press('Attached to'); p.press('Body', -1); p.rest(); await shoot('hinge');
// Two lugs that hold the bar.
add('Cylinder', { W: .09, H: .115, D: .09, Sides: 6 }, { X: 0, Y: .3, Z: .125 }); p.press('Turn Z'); set({ X: -.157, Y: .135 }); p.press('Repeat'); set({ 'Along X': 2, 'Step X': .43 }); name('Cylinder', 'Lugs');
// The antenna: a stub with a rod and a tip.
add('Cylinder', { W: .13, H: .16, D: .13, Sides: 6 }, { X: .185, Y: 1.56, Z: .02 }); p.key('2'); pick([.185, 1.72, .02], top); set({ W: .09, D: .09 }); p.key('1');
add('Cylinder', { W: .03, H: .34, D: .03, Sides: 4 }, { X: .185, Y: 1.71, Z: .02 }); add('Cylinder', { W: .06, H: .08, D: .06, Sides: 6 }, { X: .185, Y: 2.03, Z: .02 }); list('Cylinder 2', 1); list('Cylinder', 1); p.press('Join'); name('Cylinder', 'Antenna'); p.key('h'); p.rest(); await shoot('closed');
// Opened at the hinge to look inside.
list('Flip'); p.press('Turn X'); p.put('Around X', 155);  see([.4, .2, .8]); p.key('h'); p.rest(); await shoot('open');
for (const n of ['Lugs', 'Antenna']) { list(n); p.press('Attached to'); p.press('Body', -1); p.rest(); } p.key('a', 2); p.put('Round shading', 38); p.key('esc'); p.rest();
// More dots for the front and the outside of the cover.
p.key('2'); pick([.2, .5, .09], front); pick([.2, 1.08, .15], front, 1); pick([0, 1.38, .115], front, 1); p.press('Texture detail'); p.press('Double'); p.key('1'); p.key('esc'); p.rest();
{ const t = p.find('Name'); p.click(t.x + 100, t.y + t.h / 2); p.key('a', 2); p.type('phone'); p.key('enter'); p.rest(); }
// Texture: 128 dots, dark plastic.
p.key('f2'); p.rest(); p.press('Size', -1); p.press('128'); p.rest(); p.reach('Lay out again'); await shoot('texture');
const hex = (h) => { const t = p.reach('Hex', 0); p.click(t.x + 90, t.y + t.h / 2); p.key('a', 2); p.type(h); p.key('enter'); p.rest(); };
const color = (h) => { const t = p.reach('Color', -1); p.click(p.w - 40, t.y + t.h / 2); p.rest(); const q = p.find('Hex', -1); p.click(q.x + 90, q.y + q.h / 2); p.key('a', 2); p.type(h); p.key('enter'); p.key('esc'); p.rest(); };
const material = (m, on, h) => { p.reach('Material', -1); p.press('Material', -1); p.press(m, -1); p.rest(); color(h); try { p.reach('Noise', -1); } catch { p.press('Pattern', -1); } p.press('Noise', -1); p.press('Plain', -1); p.rest(); if (on.length) { p.press('Mask'); for (const o of on) { p.press('Objects', -1); p.press(o, -1); } p.press('Mask'); } p.rest(); };
material('Black plastic', [], '34363c'); material('Rubber', ['Antenna'], '1e1f22'); material('Black plastic', ['Lugs'], '26272c'); p.press('Paint', -1); p.rest();
// The dot of the texture that a point of the model has, read off the exported file, and where it is on the screen.
p.key('e', 2); p.rest(); const glb = p.files.at(-1).bytes, view = new DataView(glb.buffer, glb.byteOffset), n = view.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + n)));
const list_of = (i, wide) => { const a = doc.accessors[i], b = doc.bufferViews[a.bufferView], at = 28 + n + (b.byteOffset ?? 0) + (a.byteOffset ?? 0); return Array.from({ length: a.count * wide }, (_, k) => a.componentType === 5126 ? view.getFloat32(at + k * 4, true) : a.componentType === 5123 ? view.getUint16(at + k * 2, true) : view.getUint32(at + k * 4, true)); };
const tris = []; const walk = (i, up) => { const o = doc.nodes[i], t = (o.translation ?? [0, 0, 0]).map((v, k) => v + up[k]); const m = doc.meshes[o.mesh].primitives[0], P = list_of(m.attributes.POSITION, 3), U = list_of(m.attributes.TEXCOORD_0, 2), I = list_of(m.indices, 1); for (let k = 0; k < I.length; k += 3) tris.push([0, 1, 2].map((c) => ({ p: [0, 1, 2].map((d) => P[I[k + c] * 3 + d] + t[d]), u: [U[I[k + c] * 2] * 128, U[I[k + c] * 2 + 1] * 128] }))); (o.children ?? []).forEach((c) => walk(c, t)); }; doc.scenes[0].nodes.forEach((i) => walk(i, [0, 0, 0]));
const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot_at = (q) => { let best = null, far = 1e9; for (const [a, b, c] of tris) { const e = sub(b.p, a.p), g = sub(c.p, a.p), n = cross(e, g), l = dot(n, n); if (l < 1e-14) continue; const w = sub(q, a.p), v = dot(cross(w, g), n) / l, u = dot(cross(e, w), n) / l, d = Math.abs(dot(w, n)) / Math.sqrt(l); if (v < -.001 || u < -.001 || u + v > 1.001 || d > far) continue; far = d; best = [0, 1].map((k) => a.u[k] + (b.u[k] - a.u[k]) * v + (c.u[k] - a.u[k]) * u); } if (far > .01) throw new Error(`nothing at ${q}`); return best; };
const on = (x, y) => { const L = 72, R = p.port().x - 1, z = Math.min(R - L, p.h - 44) * .92 / 128; return [(L + R) / 2 + (x + .5 - 64) * z, (44 + p.h) / 2 + (y + .5 - 64) * z]; };
const rect = (x0, y0, x1, y1, h) => { hex(h); p.key('r'); p.drag(...on(x0, y0), ...on(x1, y1), { steps: 2 }); p.rest(); }, dots = (list, h) => { hex(h); p.key('b'); for (const q of list) p.click(...on(...q)); p.rest(); };
let said = '0'; const words = (s, x, y, h, turn = 0) => { hex(h); p.key('t'); p.rest(); if (String(turn) !== said) { said = String(turn); p.press(said, -1); } const t = p.find('Text', -1); p.click(p.w - 150, t.y + t.h / 2 + 30); p.key('a', 2); p.type(s); p.key('enter'); p.rest(); p.click(...on(x, y)); p.rest(); };
p.key('r'); p.rest(); if (!p.texts().some((t) => t.text === 'Filled')) throw new Error('no Filled'); { const t = p.reach('Filled'); p.click(p.w - 30, t.y + t.h / 2); p.rest(); } await shoot('pens');
const F = (x, y, z) => dot_at([x, y, z]).map(Math.floor), [kx0, ky0] = F(-.24, .9, .09), [kx1] = F(.24, .9, .09), [, ky1] = F(0, .22, .09), kw = Math.floor((kx1 - kx0 + 1 - 2) / 3), kh = Math.floor((ky1 - ky0 - 5) / 5), left0 = kx0 + ((kx1 - kx0 + 1 - kw * 3 - 2) >> 1);
rect(kx0 - 1, ky0 - 1, kx1 + 1, ky0 + kh * 5 + 5, '212226');
const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#', 'C', 'R', 'F'], cell = (i) => [left0 + (i % 3) * (kw + 1), ky0 + 1 + (i / 3 | 0) * (kh + 1)];
for (const [h, low, which] of [['d6d4c6', '8f8d82', (i) => i !== 12 && i !== 14], ['c65428', '7e3216', (i) => i === 12], ['588e56', '34592f', (i) => i === 14]]) for (let i = 0; i < 15; i++) if (which(i)) { const [x, y] = cell(i); rect(x, y, x + kw - 1, y + kh - 1, h); rect(x, y + kh - 1, x + kw - 1, y + kh - 1, low); }
dots([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].flatMap((i) => { const [x, y] = cell(i); return [[x, y], [x + kw - 1, y], [x, y + kh - 1], [x + kw - 1, y + kh - 1]]; }), '212226'); await shoot('keys');
labels.forEach((l, i) => { const [x, y] = cell(i); words(l, x + (kw >> 1), y + 3.5, '222226'); }); await shoot('labels');
// The display: a dark frame, green glass and what it says.
const [dx0, dy0] = F(-.21, 1.2, .15), [dx1, dy1] = F(.21, 1.05, .15); rect(dx0, dy0, dx1, dy1, '0e0f10'); rect(dx0 + 1, dy0 + 1, dx1 - 1, dy1 - 1, '788a5c'); words('12:45', (dx0 + dx1) / 2 + 3, (dy0 + dy1) / 2, '1c261a'); for (let i = 0; i < 4; i++) rect(dx0 + 3 + i, dy1 - 3 - i, dx0 + 3 + i, dy1 - 3, '1c261a');
// Holes to listen through, ribs to hold on to, and a name on the cover.
const [ex, ey] = F(0, 1.38, .115); dots([[0, 0], [0, -3], [0, 3], [-3, 0], [3, 0], [-2, -2], [2, -2], [-2, 2], [2, 2]].map(([x, y]) => [ex + x, ey + y]), '08080a');
for (const x of [.29, -.29]) { const [a0, a1] = F(x, .8, -.045), [b0, b1] = F(x, .3, .045), [u0, u1, v0, v1] = [Math.min(a0, b0), Math.max(a0, b0), Math.min(a1, b1), Math.max(a1, b1)], long = v1 - v0 > u1 - u0; for (let k = 0; k <= (long ? v1 - v0 : u1 - u0); k += 2) long ? rect(u0, v0 + k, u1, v0 + k, '17181b') : rect(u0 + k, v0, u0 + k, v1, '17181b'); }
{ const a = dot_at(at_flip(0, .4, .172)), b = dot_at(at_flip(0, .5, .172)), d = [b[0] - a[0], b[1] - a[1]], turn = Math.abs(d[1]) > Math.abs(d[0]) ? (d[1] < 0 ? 0 : 180) : (d[0] > 0 ? 90 : 270); words('VOLE', ...a, '9a9ea6', turn); }
await shoot('painted');
const wear = (m, amount) => { p.press('Wear'); p.press(m, -1); p.rest(); p.put('Opacity', amount, -1); p.rest(); }; wear('Scuffed edges', 14); wear('Grime', 10);
const save = (key, name) => { p.key(key, 2); p.frame(); p.frame(); writeFileSync(out + name, p.files.at(-1).bytes); }; save('s', 'phone-open.bmesh'); save('e', 'phone-open.glb');
p.key('f4'); p.rest(); p.press('Studio'); p.key('h'); p.rest(); await shoot('studio'); p.press('PlayStation'); p.rest(); await shoot('playstation'); p.press('Clean'); p.put('Scale', .1, -1);
// Closed again, which is how it goes into a game: the cover turns around its own origin.
p.key('f1'); p.key('1'); list('Flip'); p.press('Turn X'); p.put('Around X', -155); p.key('esc'); p.rest(); save('e', 'phone.glb'); save('s', 'phone.bmesh'); await shoot('shut');
end();
