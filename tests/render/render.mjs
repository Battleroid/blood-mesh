// Draws the test things in every way there is, measures what can be measured, and saves the pictures: node tests/render/render.mjs [measure|pictures]
// Pictures go to $OUT, or bm-render in the folder for temporary files. TOOLS: a folder with node_modules/webgpu.
import { Scene, LIGHTS, device, draw, forget, light, photo, r, save, sheet, use } from './scene.mjs';
const what = process.argv[2] ?? 'all', t0 = performance.now(); let bad = 0;
const ok = (name, yes, more = '') => { console.log(`${yes ? 'ok  ' : 'BAD '} ${name}${more && `: ${more}`}`); if (!yes) bad++; };
const at = (p, x, y) => [...p.px.subarray((Math.floor(y) * p.w + Math.floor(x)) * 4, (Math.floor(y) * p.w + Math.floor(x)) * 4 + 4)];
const mean = (p, x0, y0, x1, y1) => { let s = [0, 0, 0], n = 0; for (let y = y0 | 0; y < y1; y++) for (let x = x0 | 0; x < x1; x++, n++) for (let k = 0; k < 3; k++) s[k] += p.px[(y * p.w + x) * 4 + k]; return s.map((v) => v / n); };
const fill = (s, k, ...v) => { for (let i = 0; i < s.maps[k].length; i += 4) s.maps[k].set(v, i); };
/** Where a point of the world falls, by the same numbers the shader gets. */
const where = (u, p, w, h) => { const c = [0, 1, 2, 3].map((i) => u[i] * p[0] + u[4 + i] * p[1] + u[8 + i] * p[2] + u[12 + i]); return [(c[0] / c[3] * .5 + .5) * w, (.5 - c[1] / c[3] * .5) * h]; };

if (what !== 'pictures') {
  const ball = new Scene(2, 64), wall = new Scene(3, 64), o = { w: 160, h: 160 }, none = (u) => { u[115] = 2; return u; };

  // A white surface in even light gives all of it back, rough or smooth, with and without its mirror-like part.
  let far = 0; for (const [rough, metal, spec] of [[255, 0, 255], [255, 0, 0], [120, 0, 255], [20, 0, 255], [255, 255, 255], [90, 255, 255]]) { fill(ball, 'color', 255, 255, 255, 255); fill(ball, 'orm', 255, rough, metal, 255); fill(ball, 'spec', 255, 255, 255, spec); use(ball); const p = await draw(ball, { ...o, lights: 14, uniforms: ((u) => { u[114] = .5; return none(u); })(ball.shot({ ...o, lights: 14 })) }); for (const [x, y] of [[80, 80], [80, 50], [58, 90], [104, 72]]) far = Math.max(far, ...at(p, x, y).slice(0, 3).map((v) => Math.abs(v - 188))); }
  ok('white stays white in even light', far <= 2, `off by ${far} of 255 at most`);

  // The neutral studio shows a color about as it is.
  fill(ball, 'orm', 255, 200, 0, 255); fill(ball, 'spec', 255, 255, 255, 255);
  for (const c of [[128, 128, 128], [150, 90, 60], [70, 110, 160]]) { fill(ball, 'color', ...c, 255); use(ball); const m = mean(await draw(ball, o), 50, 50, 110, 110); ok(`studio shows ${c} as it is`, m.every((v, k) => Math.abs(v - c[k]) < 22), m.map((v) => v.toFixed(0)).join()); }

  // Green in a normal map leans up, red leans right.
  const front = { ...o, yaw: 0, pitch: 0, floor: 0, lights: 13, show: 0 }, lean = async (n, turn, height) => { fill(wall, 'normal', ...n, 255); use(wall); return mean(await draw(wall, { ...front, turn, height }), 72, 60, 88, 100)[0]; };
  const [up, down] = [await lean([128, 200, 230], 0, 60), await lean([128, 56, 230], 0, 60)]; ok('green leans up', up > down + 20, `${up.toFixed(0)} against ${down.toFixed(0)}`);
  const [right, left] = [await lean([200, 128, 230], 60, 0), await lean([56, 128, 230], 60, 0)]; ok('red leans right', right > left + 20, `${right.toFixed(0)} against ${left.toFixed(0)}`);
  fill(wall, 'normal', 128, 128, 255, 255);

  // Single maps come back byte for byte.
  let wrong = []; const keys = { 1: ['color', [0, 1, 2]], 2: ['normal', [0, 1, 2]], 3: ['orm', [1, 1, 1]], 4: ['orm', [2, 2, 2]], 5: ['spec', [3, 3, 3]], 6: ['bump', [0, 0, 0]], 7: ['orm', [0, 0, 0]], 8: ['glow', [0, 1, 2]] };
  for (const v of [[3, 77, 201, 99], [255, 128, 12, 180], [40, 41, 254, 1]]) { for (const k in wall.maps) fill(wall, k, ...v); use(wall); for (const show in keys) { const [, c] = keys[show], g = at(await draw(wall, { ...o, show: +show, yaw: .5 }), 80, 80); if (c.some((c, i) => g[i] !== v[c])) wrong.push(`${show}: ${g} for ${v}`); } }
  ok('single maps show their exact numbers', !wrong.length, wrong.join('; '));
  for (let i = 0; i < 64 * 64; i++) wall.maps.color.set([i & 255, (i >> 8) * 16, (i * 7) & 255, 255], i * 4); use(wall);
  { const have = new Set(); for (let i = 0; i < 64 * 64; i++) have.add(wall.maps.color.subarray(i * 4, i * 4 + 3).join()); const p = await draw(wall, { ...o, show: 1, yaw: 0, pitch: 0 }); let n = 0, hit = 0; for (let y = 40; y < 120; y++) for (let x = 72; x < 88; x++, n++) if (have.has(at(p, x, y).slice(0, 3).join())) hit++; ok('every pixel shows one dot', hit === n, `${hit} of ${n}`); }

  // Part of a map can be changed on its own.
  { const b = new Uint8Array(64 * 64 * 4).fill(9), a = await draw(wall, { ...o, show: 1, yaw: 0, pitch: 0 }); r.upload('color', b, 64, 0, 0, 32, 64); const p = await draw(wall, { ...o, show: 1, yaw: 0, pitch: 0 }); let same = 0, nine = 0; for (let y = 40; y < 120; y++) for (let x = 72; x < 88; x++) { const g = at(p, x, y); if (g[0] === 9 && g[1] === 9) nine++; else if (g.join() === at(a, x, y).join()) same++; } ok('a changed part of a map leaves the rest', same + nine === 80 * 16, `${nine} changed, ${same} as before`); }

  // Shadows fall away from the sun, begin at the wall's foot, and lit faces are clean.
  for (const k in wall.maps) fill(wall, k, ...{ color: [180, 180, 180, 255], normal: [128, 128, 255, 255], orm: [255, 230, 0, 255], spec: [255, 255, 255, 255], glow: [0, 0, 0, 255], bump: [128, 128, 128, 255] }[k]); use(wall);
  for (const [turn, x, y] of [[90, -1, 0], [-90, 1, 0], [0, 0, -1], [180, 0, 1], [45, -1, -1]]) {
    const q = { w: 240, h: 240, yaw: 0, pitch: Math.PI / 2, flat: 1, zoom: 2.2, lights: 2, floor: 2, turn, height: 40 }, u = wall.shot(q), p = await draw(wall, q); let sx = 0, sy = 0, n = 0; const lit = mean(p, 5, 5, 15, 15)[0];
    for (let j = 0; j < 240; j++) for (let i = 0; i < 240; i++) { const d = at(p, i, j)[0]; if (d < lit * .7) { sx += i - 120; sy += j - 120; n++; } }
    const ok1 = n > 150 && (x ? Math.sign(sx / n) === x && Math.abs(sx / n) > 4 : Math.abs(sx / n) < 6) && (y ? Math.sign(sy / n) === y && Math.abs(sy / n) > 4 : Math.abs(sy / n) < 6);
    // One hundredth of a meter from the wall's foot.
    const foot = x && !y ? at(p, ...where(u, [x * .112, 0, 0], 240, 240))[0] : y && !x ? at(p, ...where(u, [0, 0, y * .412], 240, 240))[0] : 0; ok(`sun from ${turn}: shadow on the other side, from the foot on`, ok1 && foot < lit * .75, `middle ${(sx / n).toFixed(0)}, ${(sy / n).toFixed(0)}; foot ${foot} against ${lit.toFixed(0)}`);
  }
  let rough = 0; for (const [turn, height] of [[60, 5], [85, 20], [20, 80], [40, 40], [12, 3], [88, 1]]) { const p = await draw(wall, { ...o, yaw: Math.PI / 2, pitch: 0, zoom: .5, lights: 2, turn, height }); for (let y = 20; y < 140; y++) for (let x = 40; x < 118; x++) rough = Math.max(rough, Math.abs(at(p, x, y)[0] - at(p, x + 1, y)[0]), Math.abs(at(p, x, y)[0] - at(p, x, y + 1)[0])); }
  ok('no specks on lit faces', rough <= 2, `neighbors differ by ${rough} at most`);

  // The old consoles: 32 steps for each color, square pixels, corners on the grid.
  { const p = await draw(wall, { w: 960, h: 720, style: 1 }), v = new Set(); let odd = 0; for (let y = 1; y < 720; y += 3) for (let x = 1; x < 960; x += 3) { const a = at(p, x, y); for (let k = 0; k < 3; k++) v.add(a[k]); if (at(p, x - 1, y - 1).join() !== a.join() || at(p, x + 1, y + 1).join() !== a.join()) odd++; } ok('32 steps of each color, three by three pixels', v.size <= 32 && !odd, `${v.size} values, ${odd} uneven`); }

  // Points land where they should, in front or behind.
  { const c = [1, 0, 1, 1], q = { ...o, show: 9, yaw: .7 }, u = wall.shot(q), P = (p, f) => [...p, 9, 0, 0, 0, 4 | 8 | f, ...c, ...c], pts = [[.1, 1, .4], [-.1, 1, -.4]], hidden = [-.1, .3, -.4], p = await draw(wall, q, [...P(pts[0], 2), ...P(pts[1], 2)]), z = await draw(wall, q, P(hidden, 0)), f = await draw(wall, q, P(hidden, 1)), h = where(u, hidden, 160, 160), pink = (a) => a[0] > 200 && a[1] < 60 && a[2] > 200;
    ok('points are where they belong', pts.every((v) => pink(at(p, ...where(u, v, 160, 160))))); const [a, b] = [at(z, ...h), at(f, ...h)]; ok('hidden points are gone, or faint', !pink(a) && !pink(b) && b[1] < a[1] - 8, `${a} and ${b}`); }

  // Four views at once are the same as one by one; an empty background is empty.
  { const q = [{ show: 0, lights: 0 }, { show: 9, lights: 0, yaw: 2 }, { show: 12, lights: 0 }, { show: 0, style: 1, lights: 0, yaw: 1 }].map((v) => ({ w: 200, h: 150, ...v })), one = []; for (const v of q) one.push(await draw(wall, v)); light(0); q.forEach((v, i) => r.view(i, v.w, v.h)); const e = device.createCommandEncoder(); r.draw(e, q.map((v, i) => ({ index: i, uniforms: wall.shot(v) }))); const b = q.map((v, i) => { const b = device.createBuffer({ size: 1024 * 150, usage: 9 }); e.copyTextureToBuffer({ texture: r.views[i].tex }, { buffer: b, bytesPerRow: 1024 }, [200, 150]); return b; }); device.queue.submit([e.finish()]); let same = true; for (let i = 0; i < 4; i++) { await b[i].mapAsync(1); const a = new Uint8Array(b[i].getMappedRange()); for (let y = 0; y < 150; y++) for (let x = 0; x < 800; x++) if (Math.abs(a[y * 1024 + x] - one[i].px[y * 800 + x]) > 1) same = false; } ok('four views at once', same);
    const p = await draw(wall, { ...o, back: 4, floor: 0, turn: 30, height: 40 }); ok('see-through background', at(p, 3, 3)[3] === 0 && at(p, 80, 80)[3] === 255); }

  // A photo's middle is behind the model, its right on the right, sharp or blurred.
  { const w = 256, h = 128, px = new Uint8Array(w * h * 4), c = [[0, 0, 220], [200, 200, 0], [220, 0, 0], [0, 200, 0]]; for (let i = 0; i < w * h; i++) px.set([...c[Math.floor(((i % w) / w * 4 + .5) % 4)], 255], i * 4); r.env(photo(px, w, h), 512, 256, 8); const good = [];
    for (const blur of [0, .1]) { if (blur) r.backdrop(); else r.backdrop(px, w, h); for (const [yaw, spin, red, green, blue] of [[0, 0, 1, 0, 0], [-Math.PI / 2, 0, 0, 1, 0], [Math.PI, 0, 0, 0, 1], [0, 90, 0, 1, 0]]) { const g = at(await draw(wall, { ...o, sky: 'photo', yaw, pitch: 0, back: 2, floor: 0, blur, spin }), 20, 80); good.push([red, green, blue].every((v, k) => v === (g[k] > 90 ? 1 : 0))); } } forget(); ok('photos are the right way around', good.every((v) => v), good.join()); }

  // Nothing at all to draw, or odd sizes, do no harm.
  for (const k of [...r.slots.keys()]) r.model(k); await draw(wall, { w: 1, h: 1 }); await draw(wall, { w: 37, h: 411, style: 1, bloom: 1, filter: 1 }); ok('empty and tiny views', !r.faults.length, r.faults.join());
}

if (what !== 'measure') {
  const prop = new Scene(0), glass = new Scene(4), mats = new Scene(1), made = [], many = async (s, w, h, n, name, list) => { use(s); const l = []; for (const o of list) l.push(await draw(s, { w, h, ...o }, o.lines)); made.push(save(name, sheet(l, n))); };
  const line = (a, b, w, f, c, d = c) => [...a, w, ...b, f, ...c, ...d], L = [], white = [.95, .95, 1, 1], orange = [1, .6, .2, 1]; for (let i = -10; i <= 10; i++) { const c = [.6, .62, .68, i % 5 ? .25 : .6]; L.push(...line([i * .25, 0, -2.5], [i * .25, 0, 2.5], 1, 0, c), ...line([-2.5, 0, i * .25], [2.5, 0, i * .25], 1, 0, c)); }
  const K = [[-.85, 0, -.6], [.15, 0, -.6], [.15, 0, .4], [-.85, 0, .4]], up = (p) => [p[0], 1, p[2]]; K.forEach((p, i) => { const q = K[(i + 1) % 4], c = i === 2 ? orange : white; L.push(...line(p, q, 1.5, 1, white), ...line(up(p), up(q), i === 2 ? 3 : 1.5, 1, c), ...line(p, up(p), 1.5, 1, white), ...line(up(p), p, 9, 1 | 4 | 16, c, [.1, .1, .12, 1]), ...line(p, p, 8, 1 | 4 | 8, white)); });
  const O = [.55, .32, .62]; [[[1.35, .32, .62], [.95, .25, .3, 1]], [[.55, 1.1, .62], [.4, .85, .3, 1]], [[.55, .32, 1.42], [.3, .5, 1, 1]]].forEach(([p, c]) => L.push(...line(O, p, 3, 2, c), ...line(p, p, 13, 2 | 4, c))); L.push(...line([-.35, 1.7, -.1], [.9, 1.7, -.1], 2, 2 | 32, [1, .9, .3, 1]));
  const n = prop.parts[0].i.length, all = [...Array(9).keys()].map((show) => ({ show }));
  await many(prop, 480, 360, 3, 'maps', [...all, ...all.slice(1).map((o) => ({ ...o, lit: 1 })), { show: 12 }]);
  prop.parts[0].ranges = [0, 6, 1, 6, 18, 0, 24, 6, 3, 30, n - 30, 0]; await many(prop, 640, 480, 2, 'modeling', [{ show: 9, lines: L }, { show: 10, zoom: .7 }, { show: 11, lines: L }, { show: 9, flat: 1, yaw: 0, pitch: 0, lines: L }]); delete prop.parts[0].ranges;
  await many(prop, 800, 600, 2, 'styles', [{}, { style: 1 }, { style: 2 }, { style: 1, zoom: .5, lights: 7, yaw: .9 }, { style: 1, corner: 1 }, { filter: 2, zoom: .4, lights: 2 }]);
  const every = [...Array(LIGHTS).keys()].map((lights) => ({ lights })); await many(prop, 480, 360, 4, 'lights', every); await many(mats, 480, 320, 4, 'materials', every.map((o) => ({ ...o, zoom: .85 })));
  await many(glass, 640, 480, 3, 'see-through', [{ alpha: 2 }, { alpha: 2, lights: 2, yaw: -.7, filter: 2 }, { alpha: 1, two: 1, lights: 2, yaw: 1 }, { alpha: 2, back: 4 }, { alpha: 2, bloom: 1, lights: 7 }, { alpha: 1, two: 1, style: 1, yaw: 1 }]);
  if (r.faults.length) ok('no complaints', false, r.faults.join()); console.log(made.join('\n'));
}
console.log(`${bad ? `${bad} BAD` : 'all ok'}, ${((performance.now() - t0) / 1000).toFixed(1)} s`); process.exit(bad ? 1 : 0);
