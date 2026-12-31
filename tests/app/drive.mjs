// Runs the whole program without a browser, with WebGPU in Node, and plays a person at it. The npm package `webgpu` is looked for here, or in TOOLS.
import { readFileSync, writeFileSync } from 'node:fs'; import { deflateSync } from 'node:zlib'; import { createRequire } from 'node:module';
const root = new URL('../../', import.meta.url).pathname, { create, globals } = await import(createRequire((process.env.TOOLS ?? root) + '/').resolve('webgpu')); Object.assign(globalThis, globals);
const { Desk } = await import('../../web/desk.js');
const KEYS = { back: 8, tab: 9, enter: 13, esc: 27, space: 32, left: 256, right: 257, up: 258, down: 259, del: 264, f1: 290, f2: 291, f3: 292, f4: 293 };

export class Person {
  static async make(w = 1440, h = 900, dpr = 1) {
    const p = new Person(); p.gpu = globalThis.__gpu ??= create([]); const a = await p.gpu.requestAdapter(); p.device = await a.requestDevice({ requiredLimits: { maxTextureDimension2D: a.limits.maxTextureDimension2D } }); p.faults = [];
    p.device.addEventListener('uncapturederror', (e) => { p.faults.push(e.error.message); }); Object.assign(p, { w, h, dpr, now: 2000, x: 0, y: 0, files: [], wants: [] });
    p.desk = await Desk.make(p.device, async (n) => readFileSync(root + 'web/' + n), 'rgba8unorm'); p.resize(w, h, dpr);
    p.desk.errand = (kind, about, name, bytes) => { if (kind === 1 || kind === 4) p.files.push({ name, bytes }); else if (kind === 2) p.wants.push({ about, name }); }; return p;
  }
  resize(w, h, dpr = this.dpr) { Object.assign(this, { w, h, dpr }); this.target?.destroy(); this.target = this.device.createTexture({ size: [Math.round(w * dpr), Math.round(h * dpr)], format: 'rgba8unorm', usage: 17 }); this.view = this.target.createView(); }
  frame(dt = 16) { this.now += dt; return this.desk.frame(this.w, this.h, this.dpr, this.now, this.view); }
  /** Frames until nothing changes any more, `most` at the most. */
  rest(most = 200) { for (let i = 0; i < 3; i++) this.frame(); for (let i = 0; i < most; i++) if (!this.frame()) return i; return most; }
  send(...e) { this.desk.event(...e); }
  move(x, y, mods = 0) { this.x = x; this.y = y; this.send(1, x, y, 1, mods); this.frame(); }
  down(b = 0, mods = 0) { this.send(2, this.x, this.y, b, mods); this.frame(); }
  up(b = 0, mods = 0) { this.send(3, this.x, this.y, b, mods); this.frame(); }
  click(x, y, mods = 0, b = 0) { this.move(x, y, mods); this.down(b, mods); this.up(b, mods); this.frame(500); this.frame(); }
  twice(x, y) { this.move(x, y); this.down(); this.up(); this.down(); this.up(); this.frame(500); }
  drag(x0, y0, x1, y1, { mods = 0, button = 0, steps = 12 } = {}) { this.move(x0, y0, mods); this.down(button, mods); for (let i = 1; i <= steps; i++) this.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps, mods); this.up(button, mods); this.frame(500); }
  /** Draws along points without letting go. */
  path(points, mods = 0) { this.move(...points[0], mods); this.down(0, mods); for (const q of points.slice(1)) { const [a, b] = [[this.x, this.y], q], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)); for (let i = 1; i <= n; i++) this.move(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, mods); } this.up(0, mods); this.frame(500); }
  wheel(x, y, d) { this.move(x, y); this.send(4, 0, d, 0, 0); this.frame(); }
  key(k, mods = 0) { const c = KEYS[k] ?? k.toUpperCase().charCodeAt(0); this.send(5, mods, 0, 0, c); this.send(6, mods, 0, 0, c); this.frame(); this.frame(); }
  type(s) { for (const c of s) { this.send(7, 0, 0, 0, c.codePointAt(0)); } this.frame(); }
  async pixels() {
    const W = this.target.width, H = this.target.height, row = Math.ceil(W * 4 / 256) * 256, buf = this.device.createBuffer({ size: row * H, usage: 9 }), e = this.device.createCommandEncoder();
    e.copyTextureToBuffer({ texture: this.target }, { buffer: buf, bytesPerRow: row }, [W, H]); this.device.queue.submit([e.finish()]); await buf.mapAsync(1);
    const src = new Uint8Array(buf.getMappedRange()), o = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) o[y * (W * 3 + 1) + 1 + x * 3 + c] = src[y * row + x * 4 + c]; buf.unmap(); buf.destroy(); return { W, H, o };
  }
  async shoot(file) { const { W, H, o } = await this.pixels(); writeFileSync(file, png(W, H, o)); if (this.faults.length || this.desk.gpu.faults.length) { console.error([...this.faults, ...this.desk.gpu.faults].slice(0, 5).join('\n')); process.exitCode = 1; } }
}
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; }, chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), s = Buffer.alloc(4); l.writeUInt32BE(d.length); s.writeUInt32BE(crc(b)); return Buffer.concat([l, b, s]); };
export const png = (w, h, o) => { const i = Buffer.alloc(13); i.writeUInt32BE(w, 0); i.writeUInt32BE(h, 4); i[8] = 8; i[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', i), chunk('IDAT', deflateSync(o)), chunk('IEND', Buffer.alloc(0))]); };
