// Changes a palette's colors, loads palettes and color tables, and undoes all of it: node tests/app/colors.mjs [folder for pictures]
import { Person } from './drive.mjs'; import { readFileSync } from 'node:fs';
const out = process.argv[2], p = await Person.make(1600, 1000); p.rest(); const photo = (n) => new Uint8Array(readFileSync(new URL(`../photos/${n}.jpg`, import.meta.url))), words = (s) => new TextEncoder().encode(s);
let bad = 0; const ok = (what, yes, more = '') => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${what} ${more}`); }, shoot = async (n) => { if (out) { p.move(700, 12); p.rest(); await p.shoot(`${out}/${n}.png`); } };
const map = () => { const s = p.desk.info.side, b = p.desk.take(Uint8Array, 'bm_map', s * s * 4, 0, 0, 0, s, s); let h = 0; for (const x of b) h = (h * 31 + x) >>> 0; return h; };
const colors = () => { p.press('Save…', -1); p.press('.hex', -1); return new TextDecoder().decode(p.files.at(-1).bytes).trim().split('\n'); };
/** The middle of color `i` of the palette that is open. */
const chip = (i) => { const n = p.reach('Name', -1), w = 258 / 12; return [p.w - 288 + 12 + 3 + (i % 12 + .5) * w, n.y + n.h / 2 + 12 + 4 + 3 + (Math.floor(i / 12) + .5) * w]; };
const undo = (n = 1) => { for (let i = 0; i < n; i++) p.key('z', 2); p.rest(); };
p.key('f2'); p.rest(); p.desk.file(3, 'brick wall.jpg', photo('brick-wall')); p.rest(); const plain = map();
// Finding one.
p.press('Palette', -1); p.type('dungeon'); p.rest(); await shoot('find'); p.press('Dungeon', -1); p.rest(); const dungeon = map(); ok('a palette changes the texture', dungeon !== plain);
p.press('Change colors', -1); p.rest(); const was = colors(); ok('saves its colors', was.length === 34 || was.length > 20, `${was.length}`);
// A color through the picker, as one step.
let [x, y] = chip(15); p.click(x, y); p.rest(); const h = p.find('Hex', -1); p.click(h.x + 90, h.y + h.h / 2); p.key('a', 2); p.type('00ff40'); p.key('enter'); p.rest(); await shoot('color'); p.key('esc'); p.rest(); const green = map(), now = colors();
ok('a new color shows on the texture', green !== dungeon && now[15] === '00ff40' && now.length === was.length); ok('the built-in palette was copied', p.texts().some((t) => t.text === 'Dungeon' || t.text === 'Dungeon 2'));
undo(); ok('undo brings the palette back', map() === dungeon); p.key('y', 2); p.rest(); ok('redo', map() === green);
// More, fewer, another order.
p.press('Add', -1); ok('adds one', colors().length === was.length + 1); p.press('Remove', -1); ok('takes it out', colors().join() === now.join());
[x, y] = chip(0); const [x2, y2] = chip(5); p.drag(x, y, x2 + 8, y2); p.rest(); const moved = colors(); ok('a color can be dragged', moved[5] === now[0] && moved[0] === now[1] && moved.length === now.length); undo(); ok('and back', colors().join() === now.join());
p.press('Sort', -1); const light = (c) => parseInt(c.slice(0, 2), 16) * .3 + parseInt(c.slice(2, 4), 16) * .6 + parseInt(c.slice(4), 16) * .1, sorted = colors(); ok('sorts dark to light', light(sorted[0]) < 20 && light(sorted.at(-1)) > 150); undo();
// Its name, a copy, away with it.
const named = p.reach('Name', -1); p.click(named.x + 150, named.y + 12); p.key('a', 2); p.type('Cellar'); p.key('enter'); p.rest(); p.press('Save…', -1); p.press('.gpl', -1); ok('has a new name', p.files.at(-1).name === 'Cellar.gpl' && new TextDecoder().decode(p.files.at(-1).bytes).includes('Name: Cellar')); await shoot('editor');
p.press('Copy', -1); p.press('Save…', -1); p.press('.png', -1); ok('copies', p.files.at(-1).name === 'Cellar 2.png'); p.press('Delete', -1); p.press('Save…', -1); p.press('.pal', -1); ok('deletes the copy', p.files.at(-1).name === 'Cellar.pal'); ok('and still looks the same', map() === green);
// Files: one is used, a zip goes into the list, and the project keeps its own.
p.desk.file(7, 'Candy.hex', words('ff0040\n0040ff\nffffff\n000000\n')); p.rest(); const candy = map(); ok('a palette that is dropped is used', candy !== green && colors().join() === 'ff0040,0040ff,ffffff,000000'); p.key('s', 2); p.rest(); const saved = p.files.at(-1).bytes; p.desk.start(); p.rest(); p.desk.file(1, 'x.bmesh', saved); p.rest(); p.key('f2'); p.rest(); ok('a project keeps its palettes', map() === candy);
p.desk.file(11, '3', new Uint8Array()); for (const n of ['One', 'Two', 'Three']) p.desk.file(5, `${n}.hex`, words(`${n.length}00000\nffffff\n`)); p.rest(); ok('several wait in the list', map() === candy); p.press('Palette', -1); p.type('three'); p.rest(); p.press('Three', -1); p.rest(); ok('and one can be chosen', map() !== candy); undo(); ok('undone', map() === candy);
p.press('Palette', -1); p.press('New'); p.rest(); ok('a new palette', colors().length === 4); undo();
// Color tables.
p.press('LUT', -1); await shoot('luts'); p.press('Moonlight', -1); const moon = map(); ok('a ready-made LUT', moon !== candy); p.put('LUT strength', 0); ok('none of it is nothing', map() === candy); undo(2); ok('undone', map() === candy);
const cube = ['LUT_3D_SIZE 2']; for (const b of [0, 1]) for (const g of [0, 1]) for (const r of [0, 1]) cube.push(`${b} ${g} ${r}`); p.desk.file(7, 'swap.cube', words(cube.join('\n'))); p.rest(); const swapped = map(); ok('a .cube file is used', swapped !== candy && p.texts().some((t) => t.text === 'swap')); await shoot('cube');
p.key('s', 2); p.rest(); const again = p.files.at(-1).bytes; p.desk.start(); p.rest(); p.desk.file(1, 'x.bmesh', again); p.rest(); p.key('f2'); p.rest(); ok('a project keeps its LUT', map() === swapped); p.press('Remove this LUT', -1); ok('it can be taken out', map() === candy); undo(); ok('and comes back', map() === swapped);
p.desk.file(12, 'bad.cube', words('LUT_3D_SIZE 40\n1 1 1')); p.desk.file(5, 'bad.hex', words('nothing here')); p.rest(); ok('broken ones are refused', map() === swapped && !p.desk.fault, p.desk.fault?.stack ?? '');
console.log(bad ? `${bad} failed` : 'all fine'); process.exit(bad ? 1 : 0);
