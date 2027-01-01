// Saves, opens, exports and takes in, and hands in broken files: node tests/app/files.mjs
import { Person } from './drive.mjs'; import { readFileSync } from 'node:fs';
const p = await Person.make(1600, 1000); p.rest(); const photo = (n) => new Uint8Array(readFileSync(new URL(`../photos/${n}.jpg`, import.meta.url)));
let bad = 0; const ok = (what, yes, more = '') => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${what} ${more}`); };
const state = () => [...p.desk.take(Uint32Array, 'bm_digest', 5)].slice(0, 3).join(), text = () => p.texts().map((t) => t.text), last = () => p.files.at(-1), menu = (name) => { p.press('File'); p.press(name); };
// Something of everything: shapes, a photo, paint, wear, a light.
p.put('W', .5); p.press('Ball'); p.put('X', 1); p.press('Cylinder'); p.put('X', -1); p.key('h'); p.rest(); p.key('f2'); p.rest(); p.reach('Lay out again'); p.press('Size', -1); p.press('256'); p.press('Material'); p.press('Black plastic'); p.desk.file(3, 'brick wall.jpg', photo('brick-wall')); p.rest(); p.put('Height', 50, -1);
p.key('f3'); p.rest(); const c = p.spot(0, .5, .5); p.press('Paint', -1); p.rest(); p.drag(...c, c[0] + 60, c[1] + 40); p.press('Wear'); p.press('Rust in crevices'); p.rest(); p.key('f4'); p.rest(); p.press('Dungeon torch'); p.rest();
p.key('s', 2); p.rest(); const saved = last(), was = state(); ok('saves', saved?.name.endsWith('.bmesh'), `${saved?.name} ${saved?.bytes.length >> 10} KB`);
const maps = () => { const s = p.desk.info.side; return [0, 1, 2, 3, 4].map((m) => { const b = p.desk.take(Uint8Array, 'bm_map', s * s * 4, m, 0, 0, s, s); let h = 0; for (const x of b) h = (h * 31 + x) >>> 0; return h; }).join(); };
p.key('e', 2); p.rest(); const looks = maps(); p.desk.start(); p.rest(); ok('starts empty', state() !== was); p.desk.file(1, 'again.bmesh', saved.bytes); p.rest(); ok('opens the same', state() === was); p.key('e', 2); p.rest(); ok('same finished maps', maps() === looks);
p.key('s', 2); p.rest(); const again = last(); ok('saves the same size', Math.abs(again.bytes.length - saved.bytes.length) < 32, `${again.bytes.length - saved.bytes.length} bytes`);
p.key('e', 2); p.rest(); const glb = last(); ok('exports GLB', glb.name.endsWith('.glb'), `${glb.bytes.length >> 10} KB`);
const faces = () => p.desk.info; const things = () => { p.key('f1'); p.rest(); return text().filter((t) => /^(Box|Ball|Cylinder)( \d+)?$/.test(t)).length; };
const had = things(); p.desk.start(); p.rest(); const bare = things(); p.desk.file(2, 'again.glb', glb.bytes); p.rest(); ok('takes in its own GLB', things() > bare, `${had} names, ${things()} after`); await p.shoot('/tmp/app/import.png');
p.key('z', 2); p.rest(); ok('undoes taking in', things() === bare);
// FBX, from Blender: the same as the GLB of the same scene.
const fbx = (n) => new Uint8Array(readFileSync(new URL(`../fbx/${n}`, import.meta.url))), names = () => text().filter((t) => !/^-?[\d.]/.test(t)).sort().join();
for (const n of ['shapes', 'looks', 'tree']) { const seen = ['glb', 'fbx'].map((e) => { p.desk.start(); p.rest(); p.desk.file(e === 'fbx' ? 7 : 2, `${n}.${e}`, fbx(`${n}.${e}`)); p.rest(); return names(); }); ok(`${n}.fbx comes in like ${n}.glb`, seen[0] === seen[1] && !p.desk.fault, seen[0] === seen[1] ? '' : seen.join('\n')); await p.shoot(`/tmp/app/fbx-${n}.png`); }
// Broken files: cut short, flipped bytes, wrong kinds.
const kinds = [[1, 'x.bmesh', saved.bytes], [2, 'x.glb', glb.bytes], [3, 'x.jpg', photo('television')], [2, 'x.fbx', fbx('looks.fbx')], [13, 'x.gif', new Uint8Array(readFileSync(new URL('../gif/ball.gif', import.meta.url)))]]; let seed = 7; const rnd = (n) => { seed = (seed * 1664525 + 1013904223) >>> 0; return Math.floor(seed / 2 ** 32 * n); }; let traps = 0, said = new Set();
const until = Date.now() + 20000; let tries = 0; for (; Date.now() < until && tries < 150; tries++) { const [k, n, b] = kinds[tries % kinds.length]; let c = b.slice(); if (rnd(3) === 0) c = c.slice(0, rnd(c.length)); else for (let j = 0; j < 1 + rnd(12); j++) c[rnd(rnd(2) ? Math.min(400, c.length) : c.length)] = rnd(256); p.desk.file(k, n, c); p.frame(); if (p.desk.fault) { traps++; console.log(p.desk.fault.stack.split('\n').slice(0, 6).join('\n')); p.desk.fault = null; } }
ok('broken files', traps === 0, `${tries} tried`);
for (const [k, n] of [[1, 'x.bmesh'], [2, 'x.glb'], [2, 'x.obj'], [2, 'x.fbx'], [13, 'x.gif'], [3, 'x.png'], [4, 'x.hdr'], [5, 'x.hex'], [6, 'x.png'], [7, 'x.txt']]) for (const b of [new Uint8Array(0), new Uint8Array(5), new TextEncoder().encode('hello there, this is not a file')]) { p.desk.file(k, n, b); p.frame(); }
p.rest(); ok('wrong files', !p.desk.fault, p.desk.fault?.stack ?? ''); console.log(bad ? `${bad} failed` : 'all fine'); process.exit(bad ? 1 : 0);
