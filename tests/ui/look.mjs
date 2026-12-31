// Builds the mock in `demo/` and draws it: node tests/ui/look.mjs [folder for the pictures]. The npm package `webgpu` is looked for here, or in TOOLS.
import { execFileSync } from 'node:child_process'; import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'; import { deflateSync } from 'node:zlib'; import { createRequire } from 'node:module';
const root = new URL('../../', import.meta.url).pathname, work = root + 'build/ui-demo/', out = (process.argv[2] ?? root + 'build/ui') + '/'; mkdirSync(out, { recursive: true });
const { create, globals } = await import(createRequire((process.env.TOOLS ?? root) + '/').resolve('webgpu')); Object.assign(globalThis, globals);
const { UiPass, SHAPE } = await import('../../web/ui.js');

// The mock is a package of its own, beside a copy of the kit: a workspace cannot reach outside itself.
for (const d of ['mesh', 'demo']) { rmSync(work + d, { recursive: true, force: true }); mkdirSync(work + d, { recursive: true }); }
cpSync(root + 'mesh', work + 'mesh', { recursive: true, filter: (f) => !f.endsWith('_tests.blood') }); cpSync(root + 'tests/ui/demo', work + 'demo', { recursive: true }); cpSync(root + 'package.lock', work + 'package.lock');
writeFileSync(work + 'workspace.blood', 'Workspace { members: ["mesh", "demo"] }\n');
execFileSync('blood', ['build', 'demo', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '-o', '../ui-demo.wasm'], { cwd: work, stdio: 'inherit' });
const module = await WebAssembly.compile(readFileSync(root + 'build/ui-demo.wasm'));

const gpu = globalThis.__gpu = create([]), adapter = globalThis.__adapter = await gpu.requestAdapter(), device = globalThis.__device = await adapter.requestDevice();
device.addEventListener('uncapturederror', (e) => { console.error(e.error.message); process.exitCode = 1; });
const pass = new UiPass(device, 'rgba8unorm', readFileSync(root + 'web/ui.wgsl', 'utf8'));
// Three small textures to stand for layers.
for (let n = 0; n < 3; n++) {
  const s = 64, px = new Uint8Array(s * s * 4), t = device.createTexture({ size: [s, s], format: 'rgba8unorm', usage: 6 });
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const h = ((x * 73 ^ y * 151) * 2654435761 >>> 0) / 2 ** 32, brick = (y % 16 < 2) || ((x + (y >> 4) % 2 * 16) % 32 < 2); px.set(n === 0 ? [150 + h * 60, 90 + h * 40, 60 + h * 20, h > .45 ? 255 : 0] : n === 1 ? (brick ? [96, 92, 88, 255] : [150 + h * 30, 74 + h * 20, 52 + h * 10, 255]) : [70 + h * 20, 80 + h * 20, 60 + h * 16, 255], (y * s + x) * 4); }
  device.queue.writeTexture({ texture: t }, px, { bytesPerRow: s * 4 }, [s, s]); pass.images.set(20 + n, t.createView());
}

export class Mock {
  constructor(scene = 0, night = 0) {
    this.x = new WebAssembly.Instance(module, {}).exports; this.x.__wasm_call_ctors?.(); this.now = 1000;
    this.h = this.x.demo_new(scene, night); const f = ['Medium', 'SemiBold'].flatMap((n) => { const b = readFileSync(`${root}assets/Barlow-${n}.ttf`), p = this.room(b.length); new Uint8Array(this.x.memory.buffer).set(b, p); return [p, b.length]; });
    this.x.demo_font(this.h, ...f); this.info = this.room(32);
  }
  room(n) { return this.x.blood_alloc(n, 16) >>> 0; }
  send(...e) { this.x.demo_event(this.h, ...e); }
  frame(w, h, dpr = 1, dt = 16) { this.now += dt; const more = this.x.demo_frame(this.h, w, h, dpr, this.now); this.x.demo_info(this.h, this.info, 6); [this.count, this.lw, this.lh, this.lo, this.hi, this.cursor] = new Uint32Array(this.x.memory.buffer, this.info, 6); return more; }
  log() { this.at ??= this.room(4096); const n = this.x.demo_log(this.h, this.at, 4096); return Buffer.from(new Uint8Array(this.x.memory.buffer, this.at, n)).toString().trim().split('\n').filter(Boolean); }
  take() {
    const n = this.count * SHAPE, m = this.lw * this.lh, a = this.room(n * 4 || 4), b = this.room(m); this.x.demo_take(this.h, a, n, b, m);
    const r = [new Float32Array(this.x.memory.buffer, a, n).slice(), new Uint8Array(this.x.memory.buffer, b, m).slice()]; this.x.blood_free(a, n * 4 || 4); this.x.blood_free(b, m); return r;
  }
}

export async function draw(m, w, h, dpr, name) {
  const W = Math.round(w * dpr), H = Math.round(h * dpr), row = Math.ceil(W * 4 / 256) * 256, [floats, px] = m.take();
  pass.letters(px, m.lw, m.lh, 0, m.lh);
  const target = device.createTexture({ size: [W, H], format: 'rgba8unorm', usage: 17 }), buf = device.createBuffer({ size: row * H, usage: 9 }), e = device.createCommandEncoder();
  pass.draw(e, target.createView(), W, H, floats, m.count, [0, 0, 0, 1]); e.copyTextureToBuffer({ texture: target }, { buffer: buf, bytesPerRow: row }, [W, H]); device.queue.submit([e.finish()]);
  await buf.mapAsync(1); const src = new Uint8Array(buf.getMappedRange()), o = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) o[y * (W * 3 + 1) + 1 + x * 3 + c] = src[y * row + x * 4 + c];
  if (name) writeFileSync(out + name + '.png', png(W, H, o)); buf.unmap(); buf.destroy(); target.destroy(); return { W, H, o };
}
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), s = Buffer.alloc(4); l.writeUInt32BE(d.length); s.writeUInt32BE(crc(b)); return Buffer.concat([l, b, s]); };
const png = (w, h, o) => { const i = Buffer.alloc(13); i.writeUInt32BE(w, 0); i.writeUInt32BE(h, 4); i[8] = 8; i[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', i), chunk('IDAT', deflateSync(o)), chunk('IEND', Buffer.alloc(0))]); };

export const W = 1600, H = 1000, click = (m, x, y, b = 0) => { m.send(1, x, y, 1, 0); m.send(2, x, y, b, 0); m.send(3, x, y, b, 0); };
/** Lets it settle. */
export const rest = (m, w = W, h = H, d = 1, n = 4) => { for (let i = 0; i < n; i++) m.frame(w, h, d); };
if (process.argv[1] === new URL(import.meta.url).pathname) {
  for (const [night, theme] of [[0, 'day'], [1, 'night']]) for (const d of [1, 2]) {
    const m = new Mock(0, night); rest(m, W, H, d); await draw(m, W, H, d, `${theme}-${d}x`);
    if (d === 1) { const t = performance.now(); for (let i = 0; i < 200; i++) m.frame(W, H, d); console.log(theme, m.count, 'shapes,', ((performance.now() - t) / 200).toFixed(2), 'ms a frame in WebAssembly, letters', m.lw, m.lh); }
    const i = new Mock(1, night); rest(i, 1280, 760, d); await draw(i, 1280, 760, d, `icons-${theme}-${d}x`);
  }
  { const m = new Mock(); rest(m, W, H, 1.5); await draw(m, W, H, 1.5, 'day-1.5x'); }
  const m = new Mock(); rest(m); const at = (x, y) => { click(m, x, y); rest(m, W, H, 1, 6); };
  at(30, 22); m.send(1, 60, 96, 1, 0); rest(m); await draw(m, W, H, 1, 'menu'); m.send(5, 0, 0, 0, 27); rest(m);
  at(1460, 232); await draw(m, W, H, 1, 'dropdown'); m.send(5, 0, 0, 0, 27); rest(m);
  at(1560, 296); await draw(m, W, H, 1, 'color'); m.send(5, 0, 0, 0, 27); rest(m);
  at(1550, 22); await draw(m, W, H, 1, 'dialog'); m.send(5, 0, 0, 0, 13); rest(m); await draw(m, W, H, 1, 'toast');
  m.send(1, 1362, 638, 1, 0); rest(m, W, H, 1, 40); await draw(m, W, H, 1, 'tip'); m.send(5, 0, 0, 0, 9); rest(m); for (let i = 0; i < 25; i++) { m.send(5, 0, 0, 0, 9); m.frame(W, H); } rest(m, W, H, 1, 20); await draw(m, W, H, 1, 'focus');
  at(1580, 91); m.send(7, 0, 0, 0, 49); rest(m); await draw(m, W, H, 1, 'typing'); m.send(5, 0, 0, 0, 27); rest(m);
  m.send(1, 1400, 510, 1, 0); m.send(2, 1400, 510, 0, 0); m.send(1, 1405, 560, 1, 0); m.send(1, 1405, 596, 1, 0); rest(m); await draw(m, W, H, 1, 'reorder'); m.send(3, 1405, 596, 0, 0); rest(m);
  m.send(1, 1400, 700, 1, 0); m.send(4, 0, 900, 0, 0); rest(m, W, H, 1, 40); await draw(m, W, H, 1, 'scrolled');
}
