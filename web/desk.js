// The program in WebAssembly together with what draws it. The browser page and the tests both run on this.
import { Renderer } from './gpu.js';
import { UiPass, SHAPE } from './ui.js';

const INFO = ['count', 'letters_w', 'letters_h', 'letters_lo', 'letters_hi', 'cursor', 'vert', 'idx', 'range', 'parts', 'line', 'shot', 'shots', 'sky', 'sky_w', 'side', 'x0', 'y0', 'x1', 'y1', 'errands', 'uploads', 'copy', 'saved'];
const MAPS = ['color', 'normal', 'orm', 'spec', 'glow', 'bump'], RESTORE = 8, HABITS = 9, SHELF = 10, KEPT = 14;

export class Desk {
  /** `load(name)`: the bytes of a file of this folder. `format`: what `frame` draws into. */
  static async make(device, load, format) {
    const d = new Desk(), text = async (n) => new TextDecoder().decode(await load(n));
    d.device = device; d.module = await WebAssembly.compile(await load('mesh.wasm')); d.fonts = await Promise.all(['Barlow-Medium.ttf', 'Barlow-SemiBold.ttf'].map(load));
    d.gpu = await Renderer.make(device, text); d.ui = new UiPass(device, format, await text('ui.wgsl')); d.pictures = new Map(); d.errand = () => {}; d.copy = () => {}; d.kept = null; d.loose = new Map(); d.start(); return d;
  }
  /** A fresh program. */
  start() {
    this.x = new WebAssembly.Instance(this.module, {}).exports; this.x.__wasm_call_ctors?.(); this.at = this.room = 0; this.info = {}; this.h = this.x.bm_new(); this.gone = new Set(this.gpu.slots.keys());
    this.pass('bm_font', this.fonts);
  }
  /** Runs `f`. If the program stops for good, a fresh one takes over from the last copy that was kept. */
  safe(f, or) {
    try { return f(); } catch (e) {
      if (!(e instanceof WebAssembly.RuntimeError)) throw e; this.fault = e; console.error(e); this.start();
      if (this.habits) try { this.pass('bm_file', [this.words('window'), this.habits], HABITS); } catch { this.start(); }
      if (this.shelf) try { this.pass('bm_file', [this.words('palettes'), this.shelf], SHELF); } catch { this.start(); }
      if (this.kept) try { for (const [k, b] of this.loose) this.pass('bm_file', [this.words(k), b], KEPT); this.pass('bm_file', [this.words('restore.bmesh'), this.kept], RESTORE); } catch { this.start(); }
      this.pass('bm_say', [this.words('Something went wrong. Back to a moment ago.')]); return or;
    }
  }
  words(s) { return new TextEncoder().encode(s); }
  /** Room for `n` bytes in the program's memory, good until the next call. */
  hold(n) { if (n > this.room) { if (this.room) this.x.blood_free(this.at, this.room); this.room = Math.ceil(n * 1.25 / 16) * 16; this.at = this.x.blood_alloc(this.room, 16) >>> 0; } return this.at; }
  /** Calls `name` with whole arrays of bytes at the end. */
  pass(name, arrays, ...first) {
    const p = arrays.map((a) => { const at = this.x.blood_alloc(a.length || 1, 16) >>> 0; new Uint8Array(this.x.memory.buffer, at, a.length).set(a); return [at, a.length]; });
    this.x[name](this.h, ...first, ...p.flat()); for (const [at, n] of p) this.x.blood_free(at, n || 1);
  }
  /** `n` things of `Kind` that `name` leaves behind. They are only good until the next call. */
  take(Kind, name, n, ...first) { const p = this.hold(n * Kind.BYTES_PER_ELEMENT || 4); this.x[name](this.h, ...first, p, n); return new Kind(this.x.memory.buffer, p, n); }

  event(...e) { this.safe(() => this.x.bm_event(this.h, ...e)); }
  file(about, name, bytes) { this.safe(() => this.pass('bm_file', [this.words(name), bytes], about)); }
  /** One frame of `w` by `h` interface pixels, drawn into `target`, or not at all without one. True if another should follow. */
  frame(w, h, dpr, now, target) {
    return this.safe(() => {
      const more = this.x.bm_frame(this.h, w, h, dpr, now); this.look(); const i = this.info, W = Math.round(w * dpr), H = Math.round(h * dpr), g = this.gpu;
      this.shape(); this.maps();
      if (i.sky) g.env(this.take(Float32Array, 'bm_floats', i.sky, 4), i.sky_w);
      const lines = this.take(Float32Array, 'bm_floats', i.line, 2); g.lines(lines, i.line / 16);
      const shots = this.take(Uint32Array, 'bm_words', i.shots, 3).slice(), told = this.take(Float32Array, 'bm_floats', i.shot, 3), n = i.shots / 5, one = n ? i.shot / n : 0, views = [];
      for (let k = 0; k < n; k++) { const [index, vw, vh, first, count] = shots.subarray(k * 5); this.ui.images.set(10 + index, g.view(index, vw, vh)); views.push({ index, uniforms: told.slice(k * one, k * one + one), lines: [[first, count]] }); }
      for (let k = 0; k < i.uploads; k++) this.picture();
      if (i.letters_hi > i.letters_lo) this.ui.letters(this.take(Uint8Array, 'bm_bytes', i.letters_w * i.letters_h, 0), i.letters_w, i.letters_h, i.letters_lo, i.letters_hi);
      this.views = views;
      if (target) { const e = this.device.createCommandEncoder(); g.draw(e, views); this.ui.draw(e, target, W, H, this.take(Float32Array, 'bm_floats', i.count * SHAPE, 0), i.count, [0, 0, 0, 1]); this.device.queue.submit([e.finish()]); }
      if (i.copy) this.copy(new TextDecoder().decode(this.take(Uint8Array, 'bm_bytes', i.copy, 1)));
      for (let k = 0; k < i.errands; k++) this.run();
      return more === 1;
    }, true);
  }
  look() { const v = this.take(Uint32Array, 'bm_info', INFO.length); INFO.forEach((k, n) => { this.info[k] = v[n]; }); }
  shape() {
    const i = this.info; if (!i.parts) return; const v = this.take(Float32Array, 'bm_floats', i.vert, 1).slice(), x = this.take(Uint32Array, 'bm_words', i.idx, 0).slice(), r = this.take(Uint32Array, 'bm_words', i.range, 1).slice(), p = this.take(Uint32Array, 'bm_words', i.parts, 2);
    for (let k = 0; k < p.length; k += 7) { const [slot, v0, vn, i0, n, r0, rn] = p.subarray(k); this.gone.delete(slot); this.gpu.model(slot, v.subarray(v0 * 12, (v0 + vn) * 12), x.subarray(i0, i0 + n), r.subarray(r0 * 3, (r0 + rn) * 3)); }
    for (const slot of this.gone) this.gpu.model(slot, null, null); this.gone.clear();
  }
  maps() {
    const { side, x0, y0, x1, y1 } = this.info, g = this.gpu; if (x1 <= x0) return;
    for (let k = 0; k < 6; k++) g.upload(MAPS[k], this.take(Uint8Array, 'bm_map', (x1 - x0) * (y1 - y0) * 4, k, x0, y0, x1, y1), side, x0, y0, x1, y1);
    if (this.side !== side || this.color !== g.maps_.color.tex) { this.side = side; this.color = g.maps_.color.tex; MAPS.forEach((m, k) => this.ui.images.set(2 + k, g.flat(m))); }
  }
  picture() {
    const [id, w, h] = this.take(Uint32Array, 'bm_upload', 3), px = this.take(Uint8Array, 'bm_upload_take', w * h * 4); this.pictures.get(id)?.destroy();
    const t = this.device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }); this.device.queue.writeTexture({ texture: t }, px, { bytesPerRow: w * 4 }, [w, h]); this.pictures.set(id, t); this.ui.images.set(id, t.createView());
  }
  run() {
    const [kind, about, n, m] = this.take(Uint32Array, 'bm_errand', 4), p = this.hold(n + m || 4); this.x.bm_errand_take(this.h, p, n, p + n, m);
    const all = new Uint8Array(this.x.memory.buffer, p, n + m).slice(), name = new TextDecoder().decode(all.subarray(0, n)), bytes = all.subarray(n); if (kind === 3) this.kept = bytes; if (kind === 6) this.habits = bytes; if (kind === 7) this.shelf = bytes; if (kind === 8) this.loose.set(name, bytes); if (kind === 9) { const stay = new Set(name.split(',')); for (const k of this.loose.keys()) if (!stay.has(k)) this.loose.delete(k); } this.errand(kind, about, name, bytes);
  }
}
