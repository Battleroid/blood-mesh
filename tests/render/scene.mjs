// Builds the test things from Blood and gets WebGPU going in Node.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import { Renderer } from '../../web/gpu.js';
// `TOOLS`: a folder with node_modules/webgpu in it.
const { create, globals } = await import(pathToFileURL(createRequire(join(process.env.TOOLS ?? '/home/claude/tools', 'x.js')).resolve('webgpu'))); Object.assign(globalThis, globals);
const HERE = import.meta.dirname, ROOT = join(HERE, '../..'); export const OUT = process.env.OUT ?? join(tmpdir(), 'bm-render'); mkdirSync(OUT, { recursive: true });

/** The program's Blood files plus scene.blood, built on their own. */
function build() {
  const to = mkdtempSync(join(tmpdir(), 'bm-scene-')); try {
    mkdirSync(join(to, 'mesh')); for (const f of readdirSync(join(ROOT, 'mesh'))) if (!f.endsWith('_tests.blood')) cpSync(join(ROOT, 'mesh', f), join(to, 'mesh', f));
    cpSync(join(ROOT, 'workspace.blood'), join(to, 'workspace.blood')); cpSync(join(ROOT, 'package.lock'), join(to, 'package.lock')); cpSync(join(HERE, 'scene.blood'), join(to, 'mesh/scene.blood'));
    execFileSync(process.env.BLOOD ?? 'blood', ['build', 'blood_mesh.scene', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '-o', join(to, 'scene.wasm')], { cwd: to, stdio: ['ignore', 'inherit', 'inherit'] });
    return readFileSync(join(to, 'scene.wasm'));
  } finally { rmSync(to, { recursive: true, force: true }); }
}
const x = (await WebAssembly.instantiate(build(), {})).instance.exports;
const al = (n) => x.blood_alloc(n, 16) >>> 0, F = (p, n) => new Float32Array(x.memory.buffer, p, n).slice(), U = (p, n) => new Uint32Array(x.memory.buffer, p, n).slice();
const small = al(1024), big = al(8 << 20);

export class Scene {
  constructor(kind, side = 256) {
    this.side = side; this.h = x.bm_test_scene(kind, side); this.parts = []; for (let i = 0; ; i++) { x.bm_test_size(this.h, i, small, 2); const [v, n] = U(small, 2); if (!n) break; const a = al(v * 4), b = al(n * 4); x.bm_test_part(this.h, i, a, v, b, n); this.parts.push({ v: F(a, v), i: U(b, n) }); }
    this.maps = {}; ['color', 'normal', 'orm', 'spec', 'glow', 'bump'].forEach((k, i) => { x.bm_test_map(this.h, i, big, side * side * 4); this.maps[k] = new Uint8Array(x.memory.buffer, big, side * side * 4).slice(); });
  }
  shot(o = {}) {
    const k = { show: 0, style: 0, lights: 0, yaw: .6, pitch: .42, zoom: 1, w: 480, h: 360, flat: 0, alpha: 0, filter: 0, bloom: 0, lit: 0, corner: 0, two: 0, time: 0, turn: -999, height: 0, floor: -1, back: -1, spin: 0, blur: -1, ...o };
    new Float32Array(x.memory.buffer, small, 22).set(Object.values(k).slice(0, 22)); x.bm_test_shot(this.h, small, 22, this.side, small + 128, 160); return F(small + 128, 160);
  }
}
export const env = (i, wide = 256) => { const n = x.bm_test_env(i, wide, big, 1 << 20); return F(big, n); };
export const photo = (px, w, h) => { const b = big + (3 << 20); new Uint8Array(x.memory.buffer, b, px.length).set(px); const n = x.bm_test_photo(b, px.length, w, h, big, 768 << 10); return F(big, n); };
export const LIGHTS = x.bm_test_lights();

globalThis.__gpu = create([]); globalThis.__adapter = await __gpu.requestAdapter(); const f = [...__adapter.features].filter((n) => n === 'timestamp-query');
export const device = globalThis.__device = await __adapter.requestDevice({ requiredFeatures: f });
export const forget = () => { sky = ''; };
export const r = await Renderer.make(device, async (n) => readFileSync(join(ROOT, 'web', n), 'utf8'));
if (r.faults.length) { console.error(r.faults.join('\n')); process.exit(1); }
export const use = (s) => { for (const k of [...r.slots.keys()]) r.model(k); s.parts.forEach((p, i) => r.model(i, p.v, p.i, p.ranges)); for (const k in s.maps) r.upload(k, s.maps[k], s.side); };
let sky = ''; export const light = (i, wide = 256) => { if (sky === `${i} ${wide}` || i === 'photo') return; sky = `${i} ${wide}`; r.env(env(i, wide), wide, wide / 2, 8); };
/** Draws one picture and reads it back. */
export async function draw(s, o = {}, lines) {
  const w = o.w ?? 480, h = o.h ?? 360; light(o.sky ?? o.lights ?? 0, o.wide); r.view(0, w, h); if (lines) r.lines(Float32Array.from(lines), lines.length / 16);
  const e = device.createCommandEncoder(); r.draw(e, [{ index: 0, uniforms: o.uniforms ?? s.shot(o), lines: lines && [[0, lines.length / 16]] }]); const row = Math.ceil(w * 4 / 256) * 256, b = device.createBuffer({ size: row * h, usage: 9 });
  e.copyTextureToBuffer({ texture: r.views[0].tex }, { buffer: b, bytesPerRow: row }, [w, h]); device.queue.submit([e.finish()]); await b.mapAsync(1); const a = new Uint8Array(b.getMappedRange()), px = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) px.set(a.subarray(y * row, y * row + w * 4), y * w * 4); b.destroy();
  if (r.faults.length) { console.error(r.faults.join('\n')); process.exit(1); } return { w, h, px };
}
/** Many pictures as one, `n` in a row. */
export function sheet(list, n) { const { w, h } = list[0], W = w * n, H = h * Math.ceil(list.length / n), px = new Uint8Array(W * H * 4).fill(255); list.forEach((p, i) => { for (let y = 0; y < h; y++) px.set(p.px.subarray(y * w * 4, (y + 1) * w * 4), (((i / n | 0) * h + y) * W + (i % n) * w) * 4); }); return { w: W, h: H, px }; }
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export function save(name, { w, h, px }) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]); let c = ~0; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); const o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(~c >>> 0, b.length + 4); return o; };
  const p = join(OUT, name + '.png'); writeFileSync(p, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(raw)), part('IEND', Buffer.alloc(0))])); return p;
}
