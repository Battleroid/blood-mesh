// A thin plate on a slab stays whole in the console styles, from 24 sides: node tests/app/plate.mjs
import { Person } from './drive.mjs';
const quad = (y, x, z) => [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], side = [[-.5, .2, .5], [-.5, 0, .5], [.5, 0, .5], [.5, .2, .5]];
const points = [...quad(.2, .5, .5), ...side, ...quad(.2003, .4, .4)].flat(), at = new Float32Array(points), low = [0, 1, 2].map((k) => Math.min(...points.filter((_, i) => i % 3 === k))), top = [0, 1, 2].map((k) => Math.max(...points.filter((_, i) => i % 3 === k)));
const part = (n) => [n, n + 1, n + 2, n, n + 2, n + 3], idx = new Uint16Array([...part(0), ...part(4), ...part(8)]), bin = Buffer.concat([Buffer.from(at.buffer), Buffer.from(idx.buffer)]);
const paint = (c) => ({ doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...c, 1], metallicFactor: 0 } });
const file = JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0, 1] }], nodes: [{ name: 'Slab', mesh: 0 }, { name: 'Plate', mesh: 1 }], materials: [paint([.02, .02, .3]), paint([.9, .02, .02])],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }, { primitives: [{ attributes: { POSITION: 0 }, indices: 2, material: 1 }] }],
  accessors: [{ bufferView: 0, componentType: 5126, count: 12, type: 'VEC3', min: low, max: top }, { bufferView: 1, componentType: 5123, count: 12, type: 'SCALAR' }, { bufferView: 1, byteOffset: 24, componentType: 5123, count: 6, type: 'SCALAR' }],
  bufferViews: [{ buffer: 0, byteLength: at.byteLength }, { buffer: 0, byteOffset: at.byteLength, byteLength: idx.byteLength }], buffers: [{ byteLength: bin.length, uri: 'data:application/octet-stream;base64,' + bin.toString('base64') }] });
const p = await Person.make(900, 700); p.rest(); p.desk.file(2, 'plate.gltf', new TextEncoder().encode(file)); p.rest(); p.key('f4'); p.rest(); p.key('h'); p.rest(); const q = p.port(); let bad = 0;
const red = async (style) => { p.press(style); p.move(700, 12); p.rest(); const { W, o } = await p.pixels(); let n = 0; for (let y = q.y + 20; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w * .85; x++) { const i = Math.floor(y) * (W * 3 + 1) + 1 + Math.floor(x) * 3; if (o[i] > 60 && o[i] > 2 * o[i + 1] && o[i] > 1.4 * o[i + 2]) n++; } return n; };
for (let i = 0; i < 24; i++) { p.drag(q.x + 200, q.y + 300, q.x + 217, q.y + 300 + (i % 2 ? 9 : -9)); const all = await red('Clean'); for (const s of ['PlayStation', '32X']) { const n = await red(s); if (n < all * .9 || n > all * 1.1) { bad++; console.log(`${s}, side ${i}: ${n} of ${all}`); } } }
console.log(bad ? `${bad} plates broken` : 'fine'); process.exit(bad ? 1 : 0);
