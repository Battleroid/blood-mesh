// Models and paints a 20 inch television of the mid 90s the way a person would, with the mouse, keys and panels alone: node tests/app/tv.mjs [folder]
// Ten times its real size, 5.2 wide. Export shrinks it.
import { hands, back, front } from './hands.mjs'; import { readFileSync } from 'node:fs';
const { p, end, shoot, see, face, pick, set, add, list, name, title, material, layer, save, learn, dot_at, F, pens, rect, dots, words } = await hands((process.argv[2] ?? new URL('../../build/tv', import.meta.url).pathname) + '/', +(process.argv[3] ?? 99), 256);
const up = (d, size = 100) => { p.press('Extrude', -1); set({ Distance: d, 'End size': size }); };
// The front frame with four round corners.
set({ W: 5.2, H: 4.55, D: .5, Y: .2, Z: 2 }); p.key('h'); p.rest(); p.key('3');
for (const [x, y, n] of [[2.6, 4.75, [.6, .6, .5]], [-2.6, 4.75, [-.6, .6, .5]], [-2.6, .2, [-.6, -.6, .5]], [2.6, .2, [.6, -.6, .5]]]) { see(n); p.key('h'); p.rest(); p.click(...p.spot(x, y, 2), x > 0 && y > 1 ? 0 : 1); }
p.press('Bevel', -1); set({ Width: .2, Steps: 2 }); await shoot('corners');
// Its front edge slants. Then the screen: a round-cornered opening above a strip for the controls.
p.key('2'); pick([0, 2.4, 2.25], front); up(.1, 96.5);
face(1); p.key('k'); p.drag(...p.spot(-2.9, .93, 2.35), ...p.spot(2.9, .93, 2.35)); p.rest(); p.key('2'); pick([0, 2.6, 2.35], front);
p.press('Round corners'); set({ Width: .15, 'Round corners': .16, Steps: 2 }); set({ W: 4.44, H: 3.44, Y: 2.7 }); await shoot('opening');
up(-.14, 96); p.press('Bulge'); set({ Height: .13, Steps: 3 }); p.press('Texture detail'); p.press('Double'); p.press('Detach'); p.key('1'); list('Box'); p.key('2'); pick([0, .5, 2.35], front); p.press('Texture detail'); p.press('Double'); p.key('h'); p.rest(); await shoot('glass');
// Backward from the frame: a seam, the straight shell, then the slope to the back.
pick([0, 2.4, 1.75], back); up(.03, 97); up(1.05); up(1.95); set({ W: 3.9, H: 2.75, Y: 1.65 }); p.key('h'); p.rest(); await shoot('shell');
p.key('1'); add('Box', { W: 2.1, H: 1.75, D: .95 }, { X: 0, Y: .85, Z: -1.7 }); p.key('2'); pick([0, 1.6, -2.175], back); set({ W: 1.75, H: 1.4, Y: 1.6 });
p.key('1'); add('Box', { W: 4.5, H: .22, D: 2.7 }, { X: 0, Y: 0, Z: .85 }); p.key('h'); p.rest(); await shoot('back');
name('Box part', 'Glass'); name('Box', 'Case'); name('Box 2', 'Tube'); name('Box 3', 'Foot'); list('Foot'); p.press('Texture detail'); p.press('Half'); for (const n of ['Glass', 'Tube', 'Foot']) { list(n); p.press('Attached to'); p.press('Case', -1); p.rest(); }
p.key('a', 2); p.put('Round shading', 35); p.key('esc'); p.rest(); title('television');
face(4); await shoot('left'); face(2); await shoot('behind');
p.key('f2'); p.rest(); p.press('Size', -1); p.press('256'); p.rest(); p.reach('Lay out again');
const smooth = (r) => { p.put('Roughness', r, -1); p.rest(); };
material('Black plastic', [], '3d3e43'); material('Rubber', ['Foot'], '232427'); material('Black plastic', ['Glass'], '555c58'); smooth(.14); p.press('Paint', -1); p.rest(); learn(); pens(); await shoot('plain');
// A strip or a block between two points of the model.
const bar = (a, b, h) => { const [x0, y0] = F(...a), [x1, y1] = F(...b); rect(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), h); };
const cover = (z) => 2.6 + (z + 1.225) * .3 / .95, slope = (y) => .67 + (y - 4.682) * 1.95 / 1.657, dark = '131416', gray = 'a6a8ac';
// The strip under the screen: a groove, power, a light, volume, channel, sockets, speaker.
const [cx, cy] = F(-2.45, .92, 2.35), [ex] = F(2.45, .5, 2.35), wide = ex - cx + 1, at = (x, y, w, h, c) => rect(cx + x, cy + y, cx + x + w - 1, cy + y + h - 1, c), mid = '55575c', light = '7a7c82';
at(0, 0, wide, 1, dark);
at(7, 6, 8, 8, dark); at(8, 7, 6, 6, mid); at(8, 7, 6, 1, light); at(20, 9, 2, 2, 'c8342a');
const button = (x) => { at(x, 12, 7, 3, dark); at(x, 11, 7, 3, mid); at(x, 11, 7, 1, light); };
words('VOL', cx + 40, cy + 6.5, gray); button(32); button(41); words('CH', cx + 64, cy + 6.5, gray); button(56); button(65);
for (const [i, c] of [['0', 'd0ac30'], ['1', 'd2d2cc'], ['2', 'b8382e']]) { const x = 84 + i * 9; at(x, 7, 7, 7, dark); at(x + 1, 8, 5, 5, c); at(x + 2, 9, 3, 3, dark); }
for (let x = 0; x < 20; x++) at(wide - 47 + x * 2, 4, 1, 12, dark);
await shoot('strip');
// Behind: slots on the slope and on the tube's cover, a label, sockets, screws.
const slots = (x, from, to) => { const [a, b, side] = [F(...from(x)), F(...to(x)), F(...from(x + .5))], d = [Math.sign(side[0] - a[0]) * (Math.abs(side[0] - a[0]) > Math.abs(side[1] - a[1])), Math.sign(side[1] - a[1]) * (Math.abs(side[1] - a[1]) > Math.abs(side[0] - a[0]))]; for (let i = -2; i <= 2; i++) { const X = [a[0], b[0]].map((v) => v + 2 * i * d[0]), Y = [a[1], b[1]].map((v) => v + 2 * i * d[1]); if (d[0]) X[1] = X[0]; else Y[1] = Y[0]; rect(Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y), dark); } };
for (const g of [-1.3, -.45, .4, 1.25]) for (const y of [4.1, 3.78, 3.46]) slots(g, (x) => [x, y, slope(y)], (x) => [x, y - .24, slope(y - .24)]);
for (const g of [-.42, .37]) slots(g, (x) => [x, cover(-1.38), -1.38], (x) => [x, cover(-1.85), -1.85]);
bar([-.6, 1.95, -2.175], [.6, 1.25, -2.175], '9a9c9f'); bar([-.52, 1.86, -2.175], [.52, 1.78, -2.175], '2c2d31'); for (const [y, x] of [[1.65, .5], [1.52, .3], [1.39, .42]]) bar([-.5, y, -2.175], [x, y, -2.175], '55575c');
bar([1.78, .95, -1.28], [.62, .45, -1.28], '2a2b2f'); { const [x0, y0] = F(1.6, .7, -1.28), way = Math.sign(F(1, .7, -1.28)[0] - x0); [['b4b6ba', 0], ['d0ac30', 6], ['d2d2cc', 10], ['b8382e', 14]].forEach(([c, k]) => { const x = x0 + way * k; rect(x - 1, y0 - 1, x + 1, y0 + 1, c); dots([[x, y0]], dark); }); }
bar([-1.35, .8, -1.28], [-1.6, .5, -1.28], dark);
for (const q of [[1.75, 2.8, -1.28], [-1.75, 2.8, -1.28], [-1.75, 1.2, -1.28], [1.75, 1.2, -1.28]]) bar(q, q, dark);
// One soft reflection on the glass, in layers of its own: a slanted band, brighter toward its middle.
const [gx, gy] = F(-2.05, 4.3, 2.22, .1), [hx, hy] = F(2.05, 1.15, 2.22, .1), faint = (n) => { p.put('Opacity', n, -1); p.rest(); };
for (const [from, w] of [[.14, .28], [.165, .23], [.19, .18], [.215, .13]]) { layer(); for (let y = gy; y <= hy; y++) { const x = gx + (from + .22 * (1 - (y - gy) / (hy - gy))) * (hx - gx); rect(Math.round(x), y, Math.round(x + w * (hx - gx)), y, 'dfe8e4'); } faint(3); }
await shoot('details');
const save_all = (n) => { save('s', `${n}.bmesh`); save('e', `${n}.glb`); };
const turn = (x, y) => { const q = p.port(); p.drag(q.x + 40, q.y + q.h - 60, q.x + 40 + x, q.y + q.h - 60 + y, { button: 1, steps: 6 }); p.key('h'); p.rest(); };
p.key('f4'); p.rest(); p.press('Studio'); face(1); await shoot('front'); turn(110, 50); await shoot('corner'); face(2); turn(110, 60); await shoot('rear'); face(4); await shoot('side'); p.put('Scale', .1, -1); save_all('tv');
// Switched on: a picture on the glass that glows.
p.key('f1'); p.key('1'); list('Glass'); face(1); p.desk.file(3, 'tv-picture.png', new Uint8Array(readFileSync(new URL('../photos/tv-picture.png', import.meta.url)))); p.rest(); await shoot('picture');
p.put('Glow', 100, -1); p.put('Colors', 0); p.rest(); await shoot('glow'); p.key('f4'); p.rest(); face(1); await shoot('front-on'); turn(110, 50); await shoot('corner-on'); save_all('tv-on');
end();
