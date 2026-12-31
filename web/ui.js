// Draws the interface that Blood asks for (`mesh/ui.blood`), and tells Blood what the mouse and keyboard do.
// 24 numbers for each shape, laid out as described at the top of `ui.wgsl`. Colors come and go as sRGB, alpha worked in.
export const SHAPE = 24;

export class UiPass {
  /** `code`: the text of `ui.wgsl`. */
  constructor(device, format, code) {
    this.device = device; this.images = new Map(); this.groups = new Map(); this.room = 0; this.wide = 0; this.tall = 0;
    const module = device.createShaderModule({ code }), blend = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, V = GPUShaderStage.VERTEX, F = GPUShaderStage.FRAGMENT;
    this.common = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: V | F, buffer: { type: 'read-only-storage' } }, { binding: 1, visibility: V, buffer: {} }, { binding: 2, visibility: F, texture: {} }, { binding: 3, visibility: F, sampler: {} }] });
    this.own = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: F, texture: {} }] });
    this.pipe = device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [this.common, this.own] }), vertex: { module, entryPoint: 'vert' }, fragment: { module, entryPoint: 'frag', targets: [{ format, blend: { color: blend, alpha: blend } }] }, primitive: { topology: 'triangle-strip' } });
    this.size = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.linear = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.blank = device.createTexture({ size: [1, 1], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING }).createView();
  }

  /** The letters: `w` times `h` gray bytes, of which rows `lo` until `hi` are new. */
  letters(px, w, h, lo, hi) {
    if (w !== this.wide || h !== this.tall) {
      this.sheet?.destroy(); this.wide = w; this.tall = h; this.group = null; lo = 0; hi = h;
      this.sheet = this.device.createTexture({ size: [w, h], format: 'r8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    }
    if (hi > lo) this.device.queue.writeTexture({ texture: this.sheet, origin: [0, lo] }, px, { offset: lo * w, bytesPerRow: w }, [w, hi - lo]);
  }

  /** `floats`: `count` shapes. `this.images`: number -> texture view; a new view under an old number is noticed. `clear`: a color to start on, otherwise it is drawn over what is there. */
  draw(encoder, target, width, height, floats, count, clear) {
    const { device: d } = this;
    if (count > this.room) { this.buffer?.destroy(); this.room = Math.max(1024, count * 2); this.buffer = d.createBuffer({ size: this.room * SHAPE * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); this.group = null; }
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: target, loadOp: clear ? 'clear' : 'load', clearValue: clear, storeOp: 'store' }] });
    if (count && this.sheet) {
      d.queue.writeBuffer(this.buffer, 0, floats, 0, count * SHAPE); d.queue.writeBuffer(this.size, 0, new Float32Array([width, height, 0, 0]));
      this.group ??= d.createBindGroup({ layout: this.common, entries: [{ binding: 0, resource: { buffer: this.buffer } }, { binding: 1, resource: { buffer: this.size } }, { binding: 2, resource: this.sheet.createView() }, { binding: 3, resource: this.linear }] });
      pass.setPipeline(this.pipe); pass.setBindGroup(0, this.group);
      // In order, broken only where another picture comes up.
      let from = 0, on = 0;
      const flush = (to) => { if (to > from) { pass.setBindGroup(1, this.picture(on)); pass.draw(4, to - from, 0, from); } from = to; };
      for (let i = 0; i < count; i++) { const n = floats[i * SHAPE + 20]; if (n && n !== on) { if (on) flush(i); on = n; } }
      flush(count);
    }
    pass.end();
  }
  picture(n) {
    const view = this.images.get(n) ?? this.blank, had = this.groups.get(n); if (had?.view === view) return had.group;
    const group = this.device.createBindGroup({ layout: this.own, entries: [{ binding: 0, resource: view }] }); this.groups.set(n, { view, group }); return group;
  }
}

/** What `Ui.cursor` counts through. */
export const CURSORS = ['default', 'pointer', 'text', 'ew-resize', 'ns-resize', 'crosshair', 'grab', 'grabbing', 'move', 'not-allowed', 'none'];
const KEYS = { Backspace: 8, Tab: 9, Enter: 13, Escape: 27, ' ': 32, ArrowLeft: 256, ArrowRight: 257, ArrowUp: 258, ArrowDown: 259, Home: 260, End: 261, PageUp: 262, PageDown: 263, Delete: 264, Shift: 265, Control: 266, Alt: 267, Meta: 268 };
/** A key as Blood numbers it: letters as capitals, digits by their key, signs by their character, the rest from 256. */
export const keyCode = (e) => KEYS[e.key] ?? (/^F\d+$/.test(e.key) ? 289 + +e.key.slice(1) : /^(Digit|Numpad)\d$/.test(e.code) ? e.code.charCodeAt(e.code.length - 1) : [...e.key].length === 1 ? e.key.toUpperCase().codePointAt(0) : 0);
const mods = (e) => (e.shiftKey ? 1 : 0) | ((e.ctrlKey || e.metaKey) && !e.getModifierState?.('AltGraph') ? 2 : 0) | (e.altKey ? 4 : 0);

/** Passes on what happens at the canvas. `send(kind, a, b, c, key)` is `Ui.event`; `wake()` asks for a frame. */
export function listen(canvas, send, wake) {
  let down = 0; const on = (t, n, f, o) => t.addEventListener(n, f, o), at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const move = (e) => { const all = e.getCoalescedEvents?.() ?? []; for (const m of all.length ? all : [e]) send(1, ...at(m), m.pointerType === 'mouse' ? 1 : m.pressure, mods(e)); };
  // The browser reports only the first button as going down; the others arrive as moves.
  const buttons = (e) => { for (const [bit, n] of [[1, 0], [4, 1], [2, 2]]) if ((e.buttons ^ down) & bit) send(e.buttons & bit ? 2 : 3, ...at(e), n, mods(e)); down = e.buttons; wake(); };
  on(canvas, 'pointermove', (e) => { move(e); buttons(e); });
  on(canvas, 'pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); canvas.focus({ preventScroll: true }); move(e); buttons(e); e.preventDefault(); });
  on(canvas, 'pointerup', buttons);
  const off = () => { down = 0; send(9, 0, 0, 0, 0); wake(); }; on(canvas, 'pointercancel', off); on(window, 'blur', off);
  on(canvas, 'pointerleave', () => { send(8, 0, 0, 0, 0); wake(); });
  on(canvas, 'wheel', (e) => { const k = [1, 24, 400][e.deltaMode] ?? 1; send(4, e.deltaX * k, e.deltaY * k, 0, mods(e)); e.preventDefault(); wake(); }, { passive: false });
  on(canvas, 'contextmenu', (e) => e.preventDefault());
  on(window, 'keydown', (e) => {
    if (e.isComposing) return; const m = mods(e); send(5, m, e.repeat ? 1 : 0, 0, keyCode(e));
    if ([...e.key].length === 1 && !(m & 2)) send(7, m, 0, 0, e.key.codePointAt(0));
    // Pasting, reloading, tabs and the browser's own tools stay the browser's.
    if (!(m & 2 && /^[vrltwn]$/i.test(e.key)) && !/^F(5|11|12)$/.test(e.key)) e.preventDefault(); wake();
  });
  on(window, 'keyup', (e) => { send(6, mods(e), 0, 0, keyCode(e)); wake(); });
  on(window, 'paste', (e) => { for (const c of e.clipboardData?.getData('text') ?? '') send(7, 0, 0, 0, c.codePointAt(0)); e.preventDefault(); wake(); });
}
