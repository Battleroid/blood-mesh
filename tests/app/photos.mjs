// Real photos onto models, through the interface: node tests/app/photos.mjs [folder]. Leaves pictures, projects and GLB files there.
import { Person } from './drive.mjs'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = (process.argv[2] ?? new URL('../../build/photos', import.meta.url).pathname) + '/'; mkdirSync(out, { recursive: true });
const photo = (n) => new Uint8Array(readFileSync(new URL(`../photos/${n}.jpg`, import.meta.url)));
const p = await Person.make(1600, 1000); p.rest();
const shoot = (n) => p.shoot(`${out}${n}.png`), keep = (name) => { p.key('e', 2); p.frame(); writeFileSync(`${out}${name}.glb`, p.files.at(-1).bytes); p.key('s', 2); p.frame(); p.frame(); writeFileSync(`${out}${name}.bmesh`, p.files.at(-1).bytes); };
/** Drags the four corners in the window that cuts a side out of a photo. `to`: where they go, in parts of its width and height. */
export const cut = (w, h, to) => {
  p.press('Cut out…'); p.rest(); const z = Math.min((p.w - 120) / w, (p.h - 192) / h), bw = w * z, bh = h * z, x = (p.w - bw) / 2, y = (p.h - bh - 112) / 2 + 48, at = ([u, v]) => [x + u * bw, y + v * bh];
  [[.1, .1], [.9, .1], [.9, .9], [.1, .9]].forEach((c, i) => p.drag(...at(c), ...at(to[i]), { steps: 6 }));
};

// A television: the front cut out of a photo that shows it standing in a room.
p.put('W', .6875); p.put('H', .5); p.put('D', .375); p.put('Y', .4375); p.press('Cylinder'); p.put('W', .03125); p.put('D', .03125); p.put('H', .46875); p.put('Sides', 6); p.put('X', .28125); p.put('Y', 0); p.put('Z', .125);
for (const [x, z] of [[-.28125, .125], [-.28125, -.125], [.28125, -.125]]) { p.key('d', 2); p.put('X', x); p.put('Z', z); } p.key('h'); p.rest();
p.key('f2'); p.rest(); p.press('Size', -1); p.press('256'); p.press('Material'); p.press('Black plastic'); p.key('v'); p.click(...p.spot(0, .6875, .1875)); p.rest(); p.desk.file(3, 'television.jpg', photo('television')); p.rest(); await shoot('tv-1-photo-on-face');
cut(1280, 854, [[.0985, .0745], [.5125, .0745], [.5145, .5165], [.103, .5165]]); await shoot('tv-2-cut'); p.press('Cut out', -1); p.rest(); p.put('Colors', 24); p.put('Height', 25, -1); p.put('Roughness', 60, -1); p.rest(); await shoot('tv-3-texture');
p.key('f4'); p.rest(); await shoot('tv-4-preview'); p.press('PlayStation'); p.press('Night street'); p.rest(); await shoot('tv-5-playstation'); p.press('Clean'); p.press('Studio'); keep('tv');
// The same photo with fat dots and a small palette.
p.key('f2'); p.rest(); p.press('Size'); p.press('64'); p.press('Palette', -1); p.type('Old hospital'); p.press('Old hospital', -1); p.put('Dither amount', 70); p.rest(); await shoot('tv-6-palette'); p.key('f4'); p.rest(); await shoot('tv-7-palette-preview'); keep('tv-palette');

// A piece of wall: brick, with plaster left on its upper half.
p.desk.start(); p.rest(); p.put('W', 2); p.put('H', 2); p.put('D', .25); p.key('h'); p.rest(); p.key('f2'); p.rest(); p.press('Size', -1); p.press('256'); p.rest();
p.desk.file(3, 'brick-wall.jpg', photo('brick-wall')); p.rest(); cut(1280, 934, [[.35, .2], [.6, .2], [.6, .5], [.35, .5]]); p.press('Cut out', -1); p.rest(); p.put('Scale', 1.5); p.press('Seamless'); p.put('Exposure', -60); p.put('Contrast', 45); p.put('Saturation', 25); p.put('Sharpen', 60); p.put('Height', 80, -1); p.put('Roughness', 70, -1); p.rest(); await shoot('wall-1-brick');
p.desk.file(3, 'old-plaster.jpg', photo('old-plaster')); p.rest(); p.put('Scale', 2.4); p.put('Exposure', -40); p.press('Mask'); p.press('By itself'); p.press('From above'); p.put('Amount', 40); p.put('Broken up', 90); p.put('Height', 45, -1); p.put('Roughness', 60, -1); p.rest(); await shoot('wall-2-plaster');
p.key('f4'); p.rest(); await shoot('wall-3-preview'); p.press('Headlamp'); p.rest(); await shoot('wall-4-headlamp'); p.press('All maps'); p.rest(); await shoot('wall-5-maps'); p.press('Finished'); p.press('PlayStation'); p.press('Golden hour'); p.rest(); await shoot('wall-6-playstation'); p.press('Clean'); p.press('Studio'); keep('wall');
console.log(p.desk.fault?.stack ?? 'fine'); process.exit();
