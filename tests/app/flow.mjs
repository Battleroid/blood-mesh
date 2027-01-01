// Slides a loop, picks a ring, moves softly and smooths, on the screen: node tests/app/flow.mjs [folder]. With a folder it saves a picture of each.
import { hands, top } from './hands.mjs'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os';
const out = process.argv[2] ? process.argv[2].replace(/\/?$/, '/') : null, { p, set, pick, end } = await hands(out ?? mkdtempSync(tmpdir() + '/flow-') + '/'); let bad = 0;
const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) { bad++; process.exitCode = 1; } }, near = (a, b, e = 0.002) => Math.abs(a - b) < e, shoot = async (n) => { if (out) { p.rest(); await p.shoot(`${out}${n}.png`); } };
/** The number that stands beside a name in the panel. */
const value = (n) => { const t = p.reach(n, -1); return +p.texts().filter((o) => Math.abs(o.y + o.h / 2 - t.y - t.h / 2) < 3 && o.x + o.w > t.x + 8 && /^-?[\d.]/.test(o.text)).sort((a, b) => a.x + a.w - b.x - b.w)[0].text.replace(/[^-\d.]/g, ''); };
const says = (s) => p.texts().some((t) => t.text.includes(s)), digest = () => [...p.desk.take(Uint32Array, 'bm_digest', 5)], shape = () => digest().slice(0, 3).join();
const back = (was, what) => { const is = shape(); p.key('z', 2); p.rest(); check(shape() === was, `${what} is undone in one step`); p.key('y', 2); p.rest(); check(shape() === is, 'and done again'); };

// A lampshade: narrow on top, with a loop around its middle.
p.key('del'); p.press('Cylinder'); set({ W: 1.5, H: 1, D: 1.5, Sides: 12, X: 0, Y: 0, Z: 0 }); p.key('2'); pick([0, 1, 0], top); set({ W: 0.75, D: 0.75 }); p.key('1', 1); p.rest(); p.key('h'); p.rest(); { const q = p.port(); p.drag(q.x + 60, q.y + q.h - 60, q.x + 90, q.y + q.h + 10, { button: 1, steps: 4 }); } p.key('h'); p.rest();
p.key('c'); p.click(...p.spot(0.151, 0.5, 0.5625)); p.rest(); check(says('12 edges selected') && near(value('Y'), 0.5), 'a loop cut in the middle');
const cut = shape(), wide = value('W'); p.key('esc'); p.key('d'); p.rest(); const from = p.spot(0.1, 0.5, 0.5625), to = p.spot(0.1, 0.76, 0.4725);
p.move(...from); p.rest(); await shoot('slide-1-before'); p.down(); for (let i = 1; i <= 10; i++) p.move(from[0] + (to[0] - from[0]) * i / 10, from[1] + (to[1] - from[1]) * i / 10); await shoot('slide-2-while'); p.up(); p.rest();
check(says('12 edges selected') && near(value('Y'), 0.75), `a press takes the whole loop, and it lands on the grid: ${value('Y')}`); check(near(value('W'), 1.5 - 0.75 * 0.75), `it got narrower with the shape: ${wide} to ${value('W')}`); check(near(Math.abs(value('Way')), 50, 0.6), `the panel says how far: ${value('Way')}`); back(cut, 'sliding');
p.key('z', 2); p.key('d'); p.rest(); p.drag(...p.spot(0.1, 0.5, 0.5625), ...p.spot(0.1, 0.25, 0.65625)); p.rest(); check(near(value('Y'), 0.25), 'down as well'); p.put('Way', 0); check(near(value('Y'), 0.5), 'and back by number');
p.move(...p.spot(0.1, 0.5, 0.5625)); p.down(); p.move(...p.spot(0.1, 0.9, 0.4)); p.key('esc'); p.up(); p.rest(); check(near(value('Y'), 0.5), 'Esc gives up');

// The ring of upright edges.
p.key('v'); p.key('esc'); p.click(...p.spot(0.1, 0.25, 0.64)); p.rest(); p.key('3'); p.key('esc'); { const e = [0.176, 0.25, 0.656]; p.click(...p.spot(...e)); } p.rest(); check(says('1 edge selected'), 'one upright edge'); p.key('l', 1); p.rest(); check(says('12 edges selected') && near(value('H'), 0.5), 'Shift L picks the ring'); await shoot('ring');
p.key('esc'); p.click(...p.spot(0.176, 0.25, 0.656)); p.press('Select ring'); check(says('12 edges selected'), 'so does the button');

// A hill on a sheet.
p.key('1'); p.key('a', 2); p.key('del'); p.press('Plane'); set({ W: 2, D: 2, X: 0, Y: 0, Z: 0 }); for (let i = 0; i < 4; i++) { p.key('2'); p.key('a', 2); p.press('Split'); } p.key('h'); p.rest(); p.key('4'); p.key('esc'); p.key('w'); p.rest();
p.click(...p.spot(0, 0, 0)); p.rest(); check(says('1 point selected'), 'a point'); const flat = shape(); p.key('o'); p.rest(); check(says('Soft selection'), 'O turns it on'); p.put('Reach', 0.8); await shoot('soft-1-before');
p.put('Y', 0.5); check(near(value('Y'), 0.5), 'the point goes where it should'); back(flat, 'moving softly'); await shoot('soft-2-after'); p.key('a', 2); p.rest(); check(near(value('H'), 0.5), 'nothing goes higher'); p.key('esc'); p.click(...p.spot(0.25, 0.37, 0)); p.rest(); if (says('1 point selected')) check(value('Y') > 0.2 && value('Y') < 0.49, `what is near went along: ${value('Y')}`); else check(false, 'found the next point');
p.key('o'); p.rest(); check(!says('Reach'), 'O turns it off');

// A box gets round.
p.key('1'); p.key('a', 2); p.key('del'); p.press('Box'); set({ X: 0, Y: 0, Z: 0 }); p.key('h'); p.rest(); await shoot('smooth-1-before'); const box = shape(); p.press('Smooth'); check(says('48 triangles, 26 points'), 'once: 48 triangles'); back(box, 'smoothing'); p.key('z', 2); p.press('Smooth'); p.put('Steps', 3); check(says('768 triangles, 386 points'), 'three times: 768'); await shoot('smooth-3-round');
p.put('Steps', 1); p.put('Roundness', 50); check(says('48 triangles, 26 points') , 'half as round'); await shoot('smooth-2-once');
p.key('2'); p.key('a', 2); p.press('Smooth', -1); p.reach('Objects', -1); check(says('192 triangles'), 'picked faces too');
console.log(bad ? `${bad} wrong` : 'all fine'); end();
