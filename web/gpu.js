// Draws the model, the ground, the background and the lines into textures. What each view shows is decided in Blood: see mesh/shot.blood for the numbers.
//
//   const r = await Renderer.make(device, (name) => text of web/<name>)
//   r.model(0, vertices, indexes); r.maps(256); r.upload('color', bytes, 256, 0, 0, 256, 256); r.env(floats, 256, 128, 8)
//   const picture = r.view(0, 800, 600); r.lines(floats, count)
//   r.draw(encoder, [{ index: 0, uniforms, lines: [[0, count]] }])
//
// Works the same in a browser and in Node with the `webgpu` package.

const STRIDE = 768, FLOATS = 160, TILES = 9, VIEWS = 8, DARK = 2048, UNDER = 256;
const VERTEX = 48, LINE = 64, HDR = 'rgba16float', DEPTH = 'depth32float';
const MAPS = { color: ['rgba8unorm-srgb', [200, 200, 200, 255]], normal: ['rgba8unorm', [128, 128, 255, 255]], orm: ['rgba8unorm', [255, 180, 0, 255]], spec: ['rgba8unorm', [255, 255, 255, 255]], glow: ['rgba8unorm-srgb', [0, 0, 0, 255]], bump: ['rgba8unorm', [128, 128, 128, 255]] };
// Where to find what this file itself has to know, as places in a view's numbers.
const WIDE = 32, SHOW = 36, SIDE = 39, FILTER = 40, ALPHA = 41, TWO = 42, SAMPLES = 43, SNAP = 44, DITHER = 46, BITS = 47, BLOOM = 51, CASTER = 52, BACK = 116, FLOOR = 118, FLOOR_Y = 119, WRONG = 139, BOX = 148;

const half32 = new Float32Array(1), half_bits = new Uint32Array(half32.buffer);
/** A number as a 16-bit float, 0 to 65504. */
const half = (x) => { half32[0] = x > 65504 ? 65504 : x > 6e-8 ? x : 0; const b = half_bits[0], e = (b >>> 23) - 112; return e > 0 ? (e << 10) | ((b >>> 13) & 1023) : e > -10 ? ((b & 0x7fffff) | 0x800000) >>> (14 - e) : 0; };

export class Renderer {
  /** `load(name)`: the text of a file next to this one. `opts.format`: what views are made of, 'rgba8unorm' if left out. */
  static async make(device, load, opts = {}) {
    const r = new Renderer(), [shade, lines, post] = await Promise.all(['shade.wgsl', 'lines.wgsl', 'post.wgsl'].map(load));
    Object.assign(r, { device, format: opts.format ?? 'rgba8unorm', faults: [], timing: { cpu: 0, gpu: 0 }, slots: new Map(), views: [], pool: new Map(), pipes: new Map(), version: 1, paint: 0, dark_key: '', under_key: '', line_room: 0 });
    device.addEventListener?.('uncapturederror', (e) => r.fault(e.error.message));
    r.code = { shade: r.shader('shade', shade), lines: r.shader('lines', lines), post: r.shader('post', post) };
    r.layouts(); r.fixed();
    await Promise.all(Object.values(r.code).map(async (m) => { for (const x of (await m.getCompilationInfo?.())?.messages ?? []) if (x.type === 'error') r.fault(`${m.label}:${x.lineNum}:${x.linePos} ${x.message}`); }));
    if (!r.faults.length) await r.warm();
    return r;
  }
  fault(t) { if (this.faults.length < 50) this.faults.push(t); }
  shader(label, code) { return this.device.createShaderModule({ label, code }); }
  texture(format, w, h, usage, more = {}) { return this.device.createTexture({ format, size: [w, h], usage, ...more }); }

  layouts() {
    const d = this.device, both = 3, uniform = { binding: 0, visibility: both, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: FLOATS * 4 } }, tex = (binding, sampleType = 'float') => ({ binding, visibility: both, texture: { sampleType } }), smp = (binding, type = 'filtering') => ({ binding, visibility: both, sampler: { type } });
    this.l = { bare: [uniform], shot: [uniform, tex(1), smp(2), tex(3), tex(4, 'depth'), smp(5, 'comparison'), tex(6), tex(7)], heights: [uniform, tex(1, 'unfilterable-float')], maps: [0, 1, 2, 3, 4, 5].map((i) => tex(i)).concat(smp(6)), post: [{ binding: 0, visibility: 2, buffer: { type: 'uniform' } }, tex(1), tex(2), smp(3)] };
    for (const k in this.l) this.l[k] = d.createBindGroupLayout({ label: k, entries: this.l[k] });
    const p = (...l) => d.createPipelineLayout({ bindGroupLayouts: l }); this.p = { none: p(), bare: p(this.l.bare), cut: p(this.l.bare, this.l.maps), full: p(this.l.shot, this.l.maps), heights: p(this.l.heights), post: p(this.l.post) };
  }
  fixed() {
    const d = this.device, u = GPUBufferUsage;
    this.uniforms = d.createBuffer({ size: STRIDE * TILES * VIEWS, usage: u.UNIFORM | u.COPY_DST });
    this.linear = d.createSampler({ magFilter: 'linear', minFilter: 'linear' }); this.compare = d.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' });
    const repeat = { addressModeU: 'repeat', addressModeV: 'repeat' }; this.samplers = [d.createSampler({ ...repeat, lodMaxClamp: 0 }), d.createSampler({ ...repeat, magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 })];
    const T = GPUTextureUsage, seen = T.RENDER_ATTACHMENT | T.TEXTURE_BINDING;
    this.dark = this.texture(DEPTH, DARK, DARK, seen); this.heights = this.texture('rg16float', UNDER, UNDER, seen); this.under = this.texture('r8unorm', UNDER / 2, UNDER / 2, seen); this.dfg = this.texture('rg16float', 64, 64, seen);
    this.black = this.dot('rgba8unorm', [0, 0, 0, 0]); this.photo = this.dot('rgba8unorm-srgb', [0, 0, 0, 255]);
    this.maps_ = {}; for (const k in MAPS) this.maps_[k] = { tex: this.dot(...MAPS[k]), side: 1, dirty: null };
    this.sky = this.texture(HDR, 34, 144, T.TEXTURE_BINDING | T.COPY_DST);
    if (d.features.has('timestamp-query')) { this.clock = d.createQuerySet({ type: 'timestamp', count: 2 }); this.ticks = d.createBuffer({ size: 16, usage: u.QUERY_RESOLVE | u.COPY_SRC }); }
  }
  dot(format, rgba) { const t = this.texture(format, 1, 1, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST, { viewFormats: ['rgba8unorm'] }); this.device.queue.writeTexture({ texture: t }, Uint8Array.from(rgba), { bytesPerRow: 4 }, [1, 1]); return t; }

  // ---------- Pipelines ----------

  /** What a pipeline is made from. `kind`: solid, cut, clear, back, floor, or one of the steps made ahead. */
  recipe(kind, format, samples, cull) {
    const { shade, lines, post } = this.code, S = (code, vs, fs, layout, targets, more = {}) => ({ layout, vertex: { module: code, entryPoint: vs, buffers: more.buffers ?? [] }, ...(fs && { fragment: { module: code, entryPoint: fs, targets } }), primitive: { topology: 'triangle-list', cullMode: more.cull ?? 'none' }, multisample: { count: more.samples ?? 1 }, ...(more.depth && { depthStencil: { format: DEPTH, depthCompare: more.depth[0], depthWriteEnabled: more.depth[1] } }) });
    const at = (shaderLocation, offset, format) => ({ shaderLocation, offset, format }), corner = [{ arrayStride: VERTEX, attributes: [at(0, 0, 'float32x3'), at(1, 12, 'float32x3'), at(2, 24, 'float32x4'), at(3, 40, 'float32x2')] }], just = [{ arrayStride: VERTEX, attributes: [at(0, 0, 'float32x3')] }];
    const over = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } }, keep = { ...over, alpha: { srcFactor: 'zero', dstFactor: 'one' } }, m = { samples, cull }, F = this.p;
    switch (kind) {
      case 'solid': return S(shade, 'vs', 'fs', F.full, [{ format }], { ...m, buffers: corner, depth: ['less', true] });
      case 'old': return S(shade, 'vs', 'fs_old', F.full, [{ format }], { ...m, buffers: corner, depth: ['less', true] });
      case 'cut': return S(shade, 'vs', 'fs_cut', F.full, [{ format }], { ...m, buffers: corner, depth: ['less', true] });
      case 'clear': case 'clear bloom': case 'old clear': case 'old clear bloom': return S(shade, 'vs', kind.startsWith('old') ? 'fs_old_clear' : 'fs_clear', F.full, [{ format, blend: kind.endsWith('bloom') ? keep : over }], { ...m, buffers: corner, depth: ['less', false] });
      case 'back': return S(shade, 'vs_back', 'fs_back', F.full, [{ format }], { samples, depth: ['always', false] });
      case 'floor': case 'floor bloom': return S(shade, 'vs_floor', 'fs_floor', F.full, [{ format, blend: kind === 'floor' ? over : keep }], { samples, cull: 'back', depth: ['less', false] });
      case 'dark': return S(shade, 'vs_dark', 'fs_dark', F.bare, [], { buffers: just, depth: ['less', true] });
      case 'tall': { const most = { operation: 'max', srcFactor: 'one', dstFactor: 'one' }; return S(shade, 'vs_tall', 'fs_tall', F.bare, [{ format, blend: { color: most, alpha: most } }], { buffers: just }); }
      case 'under': return S(shade, 'vs_back', 'fs_under', F.heights, [{ format }]);
      case 'dfg': return S(shade, 'vs_back', 'fs_dfg', F.none, [{ format }]);
      case 'dark cut': return S(shade, 'vs_dark_cut', 'fs_dark_cut', F.cut, [], { buffers: corner, depth: ['less', true] });
      case 'depth': return S(shade, 'vs_depth', null, F.bare, null, { buffers: just, cull, depth: ['less', true] });
      case 'line hidden': case 'line open': case 'line top': {
        const v4 = (i) => at(i, i * 16, 'float32x4'); return S(lines, `vs_${kind.slice(5)}`, 'fs', F.bare, [{ format, blend: over }], { buffers: [{ arrayStride: LINE, stepMode: 'instance', attributes: [v4(0), v4(1), v4(2), v4(3)] }], depth: [{ hidden: 'greater', open: 'less-equal', top: 'always' }[kind.slice(5)], false] });
      }
      default: return S(post, 'vs', kind, F.post, [{ format }]);
    }
  }
  pipe(kind, format = this.format, samples = 1, cull = 'none') {
    const key = `${kind} ${format} ${samples} ${cull}`; let p = this.pipes.get(key);
    if (!p) { p = this.device.createRenderPipeline({ label: key, ...this.recipe(kind, format, samples, cull) }); this.pipes.set(key, p); } return p;
  }
  /** Gets the usual ones ready, so that nothing stutters later. */
  async warm() {
    const f = this.format, list = [['solid', f, 4, 'back'], ['solid', f, 4, 'none'], ['solid', f, 1, 'back'], ['old', f, 1, 'back'], ['back', f, 4, 'none'], ['back', f, 1, 'none'], ['floor', f, 4, 'none'], ['floor', f, 1, 'none'], ['fs', f, 1, 'none'], ['dark', DEPTH, 1, 'none'], ['depth', DEPTH, 1, 'none'], ['line hidden', f, 1, 'none'], ['line open', f, 1, 'none'], ['line top', f, 1, 'none'], ['tall', 'rg16float', 1, 'none'], ['under', 'r8unorm', 1, 'none'], ['dfg', 'rg16float', 1, 'none']];
    await Promise.all(list.map(async (a) => { try { this.pipes.set(a.join(' '), await this.device.createRenderPipelineAsync({ label: a.join(' '), ...this.recipe(...a) })); } catch (e) { this.fault(`${a[0]}: ${e.message}`); } }));
    if (this.faults.length) return;
    const e = this.device.createCommandEncoder(), p = this.pass(e, this.dfg.createView()); p.setPipeline(this.pipe('dfg', 'rg16float')); p.draw(3); p.end(); this.device.queue.submit([e.finish()]);
  }

  // ---------- What there is to draw ----------

  /** One object. `vertices`: twelve floats each, position, normal, tangent (4), texture place. `indexes`: three to a triangle.
   *  `ranges`: threes of (first index, how many, kind). Kinds: 0 plain, 1 selected, 2 in the background, 3 under the mouse, 4 selected and under the mouse. Left out: all plain. No indexes: takes the object away. */
  model(slot, vertices, indexes, ranges) {
    const d = this.device, u = GPUBufferUsage; let s = this.slots.get(slot); this.version++;
    if (!indexes?.length || !vertices?.length) { if (s) { s.v.destroy(); s.i.destroy(); for (const b of s.sorted.values()) b.destroy(); this.slots.delete(slot); } return; }
    if (!s) this.slots.set(slot, s = { sorted: new Map() });
    const put = (old, a, usage) => { let b = old; if (!b || b.size < a.byteLength) { b?.destroy(); b = d.createBuffer({ size: Math.ceil(a.byteLength * 1.3 / 16) * 16, usage: usage | u.COPY_DST }); } d.queue.writeBuffer(b, 0, a); return b; };
    s.v = put(s.v, vertices, u.VERTEX); s.i = put(s.i, indexes, u.INDEX); s.n = indexes.length; s.ranges = ranges?.length ? Array.from(ranges) : [0, s.n, 0];
    // Kept for see-through surfaces, which are drawn from back to front.
    s.idx = Uint32Array.from(indexes); s.mid = new Float32Array(s.n); const t = s.mid; s.sum = [0, 0, 0];
    for (let i = 0; i + 2 < s.n; i += 3) for (let k = 0; k < 3; k++) { t[i + k] = (vertices[s.idx[i] * 12 + k] + vertices[s.idx[i + 1] * 12 + k] + vertices[s.idx[i + 2] * 12 + k]) / 3; s.sum[k] += t[i + k] * 3 / s.n; }
  }
  /** Room for maps of `side` by `side` dots. Upload all of them afterwards. */
  maps(side) {
    if (this.maps_.color.side === side) return;
    for (const k in MAPS) { const m = this.maps_[k]; if (k === 'bump') { m.tex.destroy(); Object.assign(m, { tex: this.dot(...MAPS.bump), side: 1, dirty: null }); continue; } this.grow(m, k, side); }
    this.map_groups = null;
  }
  grow(m, k, side) { const T = GPUTextureUsage; m.tex.destroy(); m.tex = this.texture(MAPS[k][0], side, side, T.TEXTURE_BINDING | T.COPY_DST | T.RENDER_ATTACHMENT, { mipLevelCount: 1 + Math.floor(Math.log2(side)), viewFormats: ['rgba8unorm'] }); m.side = side; m.dirty = [0, 0, side, side]; }
  /** Puts part of a map in place: dots x0 to x1, y0 to y1, ends not included, out of `bytes`, which holds the whole map or just that part. `which`: color, normal, orm, spec, glow, or bump (red is the height). */
  upload(which, bytes, side, x0 = 0, y0 = 0, x1 = side, y1 = side) {
    const m = this.maps_[which]; if (!m) return this.fault(`no map called ${which}`);
    if (this.maps_.color.side !== side) this.maps(side); if (m.side !== side) { this.grow(m, which, side); this.map_groups = null; }
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(side, x1); y1 = Math.min(side, y1); if (x1 <= x0 || y1 <= y0) return;
    const tight = bytes.length === (x1 - x0) * (y1 - y0) * 4, wide = tight ? x1 - x0 : side;
    this.device.queue.writeTexture({ texture: m.tex, origin: [x0, y0] }, bytes, { offset: tight ? 0 : (y0 * side + x0) * 4, bytesPerRow: wide * 4 }, [x1 - x0, y1 - y0]);
    if (which === 'color') this.paint++; const b = m.dirty; m.dirty = b ? [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)] : [x0, y0, x1, y1];
  }
  /** A map as it is stored, for the flat picture of the texture. */
  flat(which) { return this.maps_[which].tex.createView({ format: 'rgba8unorm', mipLevelCount: 1 }); }
  /** The surroundings, as `Lights.env` makes them. */
  env(floats, w, h = w / 2, levels = 8) {
    let H = 0; const size = (i) => Math.max(w >> i, 32); for (let i = 0; i < levels; i++) H += size(i) / 2 + 2; const W = w + 2, o = new Uint16Array(W * H * 4); let from = 0, y0 = 1;
    for (let i = 0; i < levels; i++) {
      const n = size(i), m = n / 2;
      for (let y = 0; y < m; y++) {
        const row = (y0 + y) * W * 4; for (let x = 0; x < n * 4; x++) o[row + 4 + x] = half(floats[from++]);
        // One dot more on each side, from the other end, so that it closes.
        for (let c = 0; c < 4; c++) { o[row + c] = o[row + n * 4 + c]; o[row + (n + 1) * 4 + c] = o[row + 4 + c]; }
      } y0 += m + 2;
    }
    if (this.sky.width !== W || this.sky.height !== H) { this.sky.destroy(); this.sky = this.texture(HDR, W, H, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST); this.group = null; }
    this.device.queue.writeTexture({ texture: this.sky }, o, { bytesPerRow: W * 8, rowsPerImage: H }, [W, H]);
  }
  /** A sharp picture of the surroundings, for the background without blur. Four bytes a dot, sRGB. Nothing: takes it away. */
  backdrop(bytes, w, h) {
    this.photo.destroy(); this.group = null; if (!bytes) { this.photo = this.dot('rgba8unorm-srgb', [0, 0, 0, 255]); return; }
    this.photo = this.texture('rgba8unorm-srgb', w, h, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST); this.device.queue.writeTexture({ texture: this.photo }, bytes, { bytesPerRow: w * 4, rowsPerImage: h }, [w, h]);
  }
  /** All lines and points of all views, sixteen floats each: see lines.wgsl. */
  lines(floats, count) {
    const need = Math.max(count * LINE, LINE); if (this.line_room < need) { this.line_buf?.destroy(); this.line_room = Math.ceil(need * 1.5 / 64) * 64; this.line_buf = this.device.createBuffer({ size: this.line_room, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }); }
    this.line_count = count; if (count) this.device.queue.writeBuffer(this.line_buf, 0, floats, 0, count * 16);
  }
  /** The finished picture of view `i`, `w` by `h` pixels. Changing the size empties it. */
  view(i, w, h) {
    w = Math.max(1, Math.min(8192, Math.round(w))); h = Math.max(1, Math.min(8192, Math.round(h))); let v = this.views[i];
    if (!v || v.w !== w || v.h !== h) { v?.tex.destroy(); const T = GPUTextureUsage, tex = this.texture(this.format, w, h, T.RENDER_ATTACHMENT | T.TEXTURE_BINDING | T.COPY_SRC); this.views[i] = v = { w, h, tex, view: tex.createView(), bufs: {} }; }
    return v.view;
  }

  // ---------- Drawing ----------

  /** A texture to draw into for a moment. The same one is used again by the next view of that size. */
  spare(name, format, w, h, samples = 1) {
    const key = `${name} ${w} ${h} ${samples}`; let t = this.pool.get(key); if (!t) this.pool.set(key, t = { tex: this.texture(format, w, h, GPUTextureUsage.RENDER_ATTACHMENT | (samples > 1 ? 0 : GPUTextureUsage.TEXTURE_BINDING), { sampleCount: samples }), w, h }), t.view = t.tex.createView(); t.used = this.frame; return t.view;
  }
  pass(e, view, { clear = [0, 0, 0, 0], keep = false, resolve, depth, stay = true, seen = false, more } = {}) {
    return e.beginRenderPass({ colorAttachments: view ? [{ view, clearValue: clear, loadOp: keep ? 'load' : 'clear', storeOp: resolve ? 'discard' : 'store', ...(resolve && { resolveTarget: resolve }) }] : [], ...(depth && { depthStencilAttachment: { view: depth, depthClearValue: 1, depthLoadOp: seen ? 'load' : 'clear', depthStoreOp: stay ? 'store' : 'discard' } }), ...more });
  }
  shapes(p, kinds) { for (const s of this.slots.values()) { p.setVertexBuffer(0, s.v); p.setIndexBuffer(s.i, 'uint32'); if (!kinds) p.drawIndexed(s.n); else for (let i = 0; i + 2 < s.ranges.length; i += 3) if (s.ranges[i + 1]) p.drawIndexed(s.ranges[i + 1], 1, s.ranges[i], 0, s.ranges[i + 2]); } }
  /** A bind group: the things in order, from 0 on. */
  bind(layout, ...r) { return this.device.createBindGroup({ layout, entries: r.map((resource, binding) => ({ binding, resource })) }); }
  /** Draws the views into their textures. `views`: `{ index, uniforms, lines }`, with `uniforms` from `Shot.pack` and `lines` as pairs of (first, count). The caller submits. */
  draw(e, views) {
    const t0 = performance.now(), d = this.device; this.frame = (this.frame ?? 0) + 1; const uniform = { buffer: this.uniforms, size: FLOATS * 4 };
    this.bare ??= this.bind(this.l.bare, uniform); this.high ??= this.bind(this.l.heights, uniform, this.heights.createView());
    this.group ??= this.bind(this.l.shot, uniform, this.sky.createView(), this.linear, this.dfg.createView(), this.dark.createView(), this.compare, this.under.createView(), this.photo.createView());
    this.map_groups ??= this.samplers.map((s) => this.bind(this.l.maps, ...Object.keys(MAPS).map((k) => this.maps_[k].tex.createView()), s));
    if (views.some((v) => v.uniforms[FILTER] > 0)) this.shrink(e);
    for (const v of views) this.one(e, v);
    // What no view has the size of any more goes at once, or resizing a window would pile up large textures.
    for (const [k, t] of this.pool) if (t.used < this.frame - (this.views.some((v) => v && v.w === t.w && v.h === t.h) ? 40 : 0)) { t.tex.destroy(); this.pool.delete(k); }
    this.timing.cpu = performance.now() - t0; this.tick(e);
  }
  one(e, { index, uniforms: u, lines }) {
    const v = this.views[index]; if (!v || index >= VIEWS || u.length < FLOATS) return this.fault(`view ${index} has no size or no numbers`);
    const q = this.device.queue, show = u[SHOW], sheet = show === 12, at = index * TILES * STRIDE, samples = u[SAMPLES], w = samples === 1 ? Math.max(1, u[WIDE + 2]) : v.w, h = samples === 1 ? Math.max(1, u[WIDE + 3]) : v.h, tiles = [];
    const all = new Float32Array(STRIDE / 4 * (sheet ? TILES : 1));
    for (let i = 0; i < (sheet ? 9 : 1); i++) {
      const x0 = Math.round((i % 3) * w / 3), y0 = Math.round((i / 3 | 0) * h / 3), x1 = Math.round((i % 3 + 1) * w / 3), y1 = Math.round((i / 3 | 0) * h / 3 + h / 3); all.set(u.subarray(0, FLOATS), i * STRIDE / 4);
      if (sheet) { all.set([v.w / 3, v.h / 3, x1 - x0, y1 - y0], i * STRIDE / 4 + WIDE); all[i * STRIDE / 4 + SHOW] = i; if (i) { all[i * STRIDE / 4 + BACK] = 1; all.set(u.subarray(156, 159), i * STRIDE / 4 + 120); } }
      tiles.push(sheet ? { show: i, box: [x0, y0, x1 - x0, y1 - y0], at: at + i * STRIDE } : { show, box: [0, 0, w, h], at });
    }
    q.writeBuffer(this.uniforms, at, all);
    const whole = show === 0 || sheet; if (whole) this.ahead(e, u, at);
    const bloom = whole && u[BLOOM] > 0, after = bloom || samples === 1 || u[BITS] > 0, f = this.format, target = after ? this.spare('mid', f, w, h) : v.view, multi = samples > 1;
    const p = this.pass(e, multi ? this.spare('many', f, w, h, samples) : target, { resolve: multi ? target : undefined, depth: this.spare('deep', DEPTH, w, h, samples), stay: false, more: this.stamp(0) });
    p.setBindGroup(1, this.map_groups[u[FILTER] > 0 ? 1 : 0]);
    for (const t of tiles) {
      const cull = u[TWO] || (t.show >= 9 && u[WRONG]) ? 'none' : 'back'; p.setViewport(...t.box, 0, 1); p.setScissorRect(...t.box); p.setBindGroup(0, this.group, [t.at]);
      p.setPipeline(this.pipe('back', f, samples)); p.draw(3); if (t.show === 11) continue;
      p.setPipeline(this.pipe(t.show < 9 && u[ALPHA] === 1 && multi ? 'cut' : u[SNAP] ? 'old' : 'solid', f, samples, cull)); this.shapes(p, true);
      if (t.show) continue;
      if (u[FLOOR]) { p.setPipeline(this.pipe(bloom ? 'floor bloom' : 'floor', f, samples)); p.draw(6); }
      if (u[ALPHA] === 2) { p.setPipeline(this.pipe(`${u[SNAP] ? 'old ' : ''}clear${bloom ? ' bloom' : ''}`, f, samples, cull)); this.sorted(p, u, index); }
    }
    p.end(); if (after) this.finish(e, v, target, w, h, u, bloom);
    if (!sheet && lines?.length && this.line_count) {
      const depth = this.spare('flat', DEPTH, v.w, v.h), z = this.pass(e, null, { depth }); z.setPipeline(this.pipe('depth', DEPTH)); z.setBindGroup(0, this.bare, [at]); this.shapes(z, false); z.end();
      const a = this.pass(e, v.view, { keep: true, depth, stay: false, seen: true }); a.setBindGroup(0, this.bare, [at]); a.setVertexBuffer(0, this.line_buf);
      for (const k of ['line hidden', 'line open', 'line top']) { a.setPipeline(this.pipe(k)); for (const [first, n] of lines) { const c = Math.min(n, this.line_count - first); if (c > 0) a.draw(6, c, 0, first); } } a.end();
    }
  }
  /** Shadows, and how much of the sky the model hides from the ground. Only when the light or the model changed. */
  ahead(e, u, at) {
    if (u[CASTER + 14] > 0) {
      const cut = u[ALPHA] > 0, key = `${this.version} ${cut ? this.paint : ''} ${u.subarray(CASTER, CASTER + 16)}`;
      if (key !== this.dark_key) { this.dark_key = key; const p = this.pass(e, null, { depth: this.dark.createView() }); p.setPipeline(this.pipe(cut ? 'dark cut' : 'dark', DEPTH)); p.setBindGroup(0, this.bare, [at]); if (cut) p.setBindGroup(1, this.map_groups[0]); this.shapes(p, false); p.end(); }
    }
    if (u[FLOOR]) {
      const key = `${this.version} ${u[FLOOR_Y]} ${u.subarray(BOX, BOX + 7)}`; if (key === this.under_key) return; this.under_key = key;
      const p = this.pass(e, this.heights.createView(), { clear: [-1e4, -1e4, 0, 0] }); p.setPipeline(this.pipe('tall', 'rg16float')); p.setBindGroup(0, this.bare, [at]); this.shapes(p, false); p.end();
      const r = this.pass(e, this.under.createView()); r.setPipeline(this.pipe('under', 'r8unorm')); r.setBindGroup(0, this.high, [at]); r.draw(3); r.end();
    }
  }
  /** See-through triangles from far to near. */
  sorted(p, u, index) {
    const f = [u[28], u[29], u[30]], far = (m, i) => m[i] * f[0] + m[i + 1] * f[1] + m[i + 2] * f[2];
    for (const s of [...this.slots.values()].sort((a, b) => far(b.sum, 0) - far(a.sum, 0))) {
      const n = Math.floor(s.n / 3), z = new Float32Array(n), order = new Uint32Array(n), out = new Uint32Array(n * 3); for (let i = 0; i < n; i++) { z[i] = far(s.mid, i * 3); order[i] = i; }
      order.sort((a, b) => z[b] - z[a]); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = s.idx[order[i] * 3 + k];
      let b = s.sorted.get(index); if (!b || b.size < out.byteLength) { b?.destroy(); s.sorted.set(index, b = this.device.createBuffer({ size: Math.ceil(out.byteLength * 1.3 / 16) * 16, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST })); }
      this.device.queue.writeBuffer(b, 0, out); p.setVertexBuffer(0, s.v); p.setIndexBuffer(b, 'uint32'); p.drawIndexed(n * 3);
    }
  }
  /** Bloom, fewer colors, larger pixels. */
  finish(e, v, mid, w, h, u, bloom) {
    const d = this.device; let halo = this.black.createView(); const b = v.bufs.post ??= d.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    d.queue.writeBuffer(b, 0, Float32Array.of(w, h, v.w, v.h, u[BITS], u[DITHER], bloom ? u[BLOOM] : 0, u[BACK] === 4 ? 1 : 0));
    const go = (kind, from, to, k = halo) => { const p = this.pass(e, to); p.setPipeline(this.pipe(kind)); p.setBindGroup(0, this.bind(this.l.post, { buffer: b }, from, k, this.linear)); p.draw(3); p.end(); };
    if (bloom) { const x = Math.max(1, w >> 2), y = Math.max(1, h >> 2), one = this.spare('halo', this.format, x, y), two = this.spare('halo2', this.format, x, y); go('fs_bright', mid, one); for (let i = 0; i < 2; i++) { go('fs_across', one, two); go('fs_down', two, one); } halo = one; }
    go('fs', mid, v.view, halo);
  }
  /** Smaller copies of the maps that changed, for the smooth filters. */
  shrink(e) {
    for (const k in this.maps_) {
      const m = this.maps_[k]; if (!m.dirty || m.side < 2) continue; const [x0, y0, x1, y1] = m.dirty; m.dirty = null; this.idle ??= this.device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM });
      for (let i = 1; i < m.tex.mipLevelCount; i++) {
        const one = (level) => m.tex.createView({ baseMipLevel: level, mipLevelCount: 1 }), n = m.side >> i, a = Math.max(0, (x0 >> i) - 1), b = Math.max(0, (y0 >> i) - 1), p = this.pass(e, one(i), { keep: true });
        p.setPipeline(this.pipe(k === 'normal' ? 'fs_half_normal' : 'fs_half', MAPS[k][0])); p.setScissorRect(a, b, Math.min(n, (x1 >> i) + 2) - a, Math.min(n, (y1 >> i) + 2) - b); p.setBindGroup(0, this.bind(this.l.post, { buffer: this.idle }, one(i - 1), this.black.createView(), this.linear)); p.draw(3); p.end();
      }
    }
  }
  stamp() { if (!this.clock || this.reading || this.stamped === this.frame) return {}; this.stamped = this.frame; return { timestampWrites: { querySet: this.clock, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } }; }
  /** How long the first view's main pass took on the graphics card, in `timing.gpu`, a few frames late. */
  tick(e) {
    if (!this.clock || this.reading || this.stamped !== this.frame) return; const b = this.device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }); e.resolveQuerySet(this.clock, 0, 2, this.ticks, 0); e.copyBufferToBuffer(this.ticks, 0, b, 0, 16); this.reading = true;
    setTimeout(() => b.mapAsync(GPUMapMode.READ).then(() => { const [x, y] = new BigUint64Array(b.getMappedRange()); this.timing.gpu = Number(y - x) / 1e6; b.destroy(); this.reading = false; }, () => { this.reading = false; }), 0);
  }
  destroy() { for (const v of this.views) v?.tex.destroy(); for (const t of this.pool.values()) t.tex.destroy(); for (const s of this.slots.values()) { s.v.destroy(); s.i.destroy(); } this.slots.clear(); this.pool.clear(); this.views = []; }
}
