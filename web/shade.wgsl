// Draws the model with its maps, the ground and the background.
//
// `Shot` is filled in by mesh/shot.blood, which says what each row holds. A light of strength 1 makes a white surface white.
// Colors leave here as they go to the screen (sRGB numbers in a plain texture), so edges are smoothed the way the eye sees them.

struct Lamp { at: vec4f, light: vec4f, aim: vec4f }
struct Shot {
  world: mat4x4f, eye: vec4f, right: vec4f, up: vec4f, ahead: vec4f,
  size: vec4f, mode: vec4f, tex: vec4f, old: vec4f, faces: vec4f,
  sr: vec4f, su: vec4f, sf: vec4f, smap: vec4f, sun: vec4f, sunlight: vec4f,
  lamps: array<Lamp, 3>, air: vec4f, back: vec4f, top: vec4f, low: vec4f,
  ground: vec4f, mid: vec4f, clay: vec4f, tint: vec4f, hover: vec4f, lo: vec4f, hi: vec4f, rest: vec4f,
}
@group(0) @binding(0) var<uniform> s: Shot;
@group(0) @binding(1) var env: texture_2d<f32>;
@group(0) @binding(2) var soft: sampler;
@group(0) @binding(3) var dfg: texture_2d<f32>;
@group(0) @binding(4) var dark: texture_depth_2d;
@group(0) @binding(5) var closer: sampler_comparison;
@group(0) @binding(6) var under: texture_2d<f32>;
@group(0) @binding(7) var photo: texture_2d<f32>;
@group(1) @binding(0) var m_color: texture_2d<f32>;
@group(1) @binding(1) var m_normal: texture_2d<f32>;
@group(1) @binding(2) var m_orm: texture_2d<f32>;
@group(1) @binding(3) var m_spec: texture_2d<f32>;
@group(1) @binding(4) var m_glow: texture_2d<f32>;
@group(1) @binding(5) var m_bump: texture_2d<f32>;
@group(1) @binding(6) var dots: sampler;

const PI = 3.14159265;
const TAPS = 32;
const SOLID = 0.99;

// ---------- Small things ----------

fn to_screen(c: vec3f) -> vec3f { let x = max(c, vec3f(0)); return select(1.055 * pow(max(x, vec3f(1e-7)), vec3f(1.0 / 2.4)) - 0.055, x * 12.92, x <= vec3f(0.0031308)); }
fn to_light(c: vec3f) -> vec3f { return select(pow((c + 0.055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(0.04045)); }
fn bright(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
/// Leaves everything up to about 0.8 as it is, less the 0.02 that most surfaces mirror, and rolls off what is brighter. After "PBR Neutral" by the Khronos group, which takes 0.04 and so darkens rough things.
fn neutral(c0: vec3f) -> vec3f {
  let x = min(c0.r, min(c0.g, c0.b)); let c = c0 - select(0.02, x - 12.5 * x * x, x < 0.04);
  let peak = max(c.r, max(c.g, c.b)); if (peak < 0.76) { return c; }
  let d = 0.24; let p = 1.0 - d * d / (peak + d - 0.76); let g = 1.0 - 1.0 / (0.15 * (peak - p) + 1.0);
  return mix(c * p / peak, vec3f(p), g);
}
/// More contrast, and bright colors turn white, as on film.
fn film(c0: vec3f) -> vec3f { let c = c0 * 0.72; return clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), vec3f(0), vec3f(1)); }
/// Light to what the screen shows.
fn develop(light: vec3f) -> vec3f {
  let c = max(light, vec3f(0)) * s.air.z;
  if (s.air.w < 0.5) { return to_screen(min(neutral(c), vec3f(1))); }
  return to_screen(select(min(c, vec3f(1)), film(c), s.air.w < 1.5));
}
/// Less than one step of a screen color, different for each pixel, so that soft gradients have no visible steps.
fn grain(p: vec2f) -> f32 { return select(1.0, 0.0, s.old.w > 0.5) * (fract(52.9829189 * fract(dot(floor(p), vec2f(0.06711056, 0.00583715)))) - 0.5) / 255.0; }
fn hash3(p: vec3f) -> vec3f { var q = fract(p * vec3f(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }

// ---------- The surroundings ----------

fn env_wide(i: i32) -> i32 { return max((i32(textureDimensions(env).x) - 2) >> u32(i), 32); }
/// Light from direction `d` in level `i` of the blurred surroundings: see `Lights.env`.
fn env_level(d: vec3f, i: i32) -> vec3f {
  let w = env_wide(i); var y = 1; for (var k = 0; k < i; k++) { y += env_wide(k) / 2 + 2; }
  let u = atan2(d.x, -d.z) / (2.0 * PI) + 0.5; let v = acos(clamp(d.y, -1.0, 1.0)) / PI; let h = f32(w / 2);
  return textureSampleLevel(env, soft, vec2f(1.0 + u * f32(w), f32(y) + clamp(v * h, 0.5, h - 0.5)) / vec2f(textureDimensions(env)), 0.0).rgb;
}
fn env_turn(d: vec3f) -> vec3f { return vec3f(d.x * s.air.x - d.z * s.air.y, d.y, d.z * s.air.x + d.x * s.air.y); }
fn env_mirror(d0: vec3f, rough: f32) -> vec3f {
  let d = env_turn(d0); var at = array<f32, 7>(0.0, 0.15, 0.3, 0.45, 0.62, 0.8, 1.0); let r = clamp(rough, 0.0, 1.0);
  var i = 0; while (i < 5 && r > at[i + 1]) { i++; }
  return mix(env_level(d, i), env_level(d, i + 1), clamp((r - at[i]) / (at[i + 1] - at[i]), 0.0, 1.0));
}
fn env_matt(n: vec3f) -> vec3f { return env_level(env_turn(n), 7); }

// ---------- Shadows ----------

fn spot(i: i32, n: i32) -> vec2f { let a = f32(i) * 2.3999632; return sqrt((f32(i) + 0.5) / f32(n)) * vec2f(cos(a), sin(a)); }
/// How much of the main light reaches `p`, on a surface facing `n`: 0 none, 1 all of it. Shadows get softer away from what casts them.
fn lit(p0: vec3f, n: vec3f) -> f32 {
  if (s.smap.z < 0.5) { return 1.0; }
  let lamp = s.smap.z > 1.5; let side = f32(textureDimensions(dark).x);
  let z0 = dot(s.sf.xyz, p0) + s.sf.w; if (z0 <= 0.0 && lamp) { return 1.0; }
  let dot_wide = s.smap.x * select(1.0, z0, lamp) / side; let p = p0 + n * dot_wide * 1.5;
  let q = vec3f(dot(s.sr.xyz, p) + s.sr.w, dot(s.su.xyz, p) + s.su.w, dot(s.sf.xyz, p) + s.sf.w);
  let c = select(q.xy, q.xy / max(q.z, 1e-6), lamp);
  if (any(abs(c) > vec2f(s.smap.x * 0.5))) { return 1.0; }
  // The surface seen from the light, to know how deep it is next to `p`.
  let m = vec3f(dot(n, s.sr.xyz), dot(n, s.su.xyz), dot(n, s.sf.xyz)); let mz = min(m.z, -0.03);
  let far = s.smap.w * select(q.z, 1.0 / max(q.z, 1e-6), lamp); let most = s.smap.x * 0.14; let least = s.smap.x * 1.3 / side;
  let r0 = clamp(far, least * 2.0, most); let eps = dot_wide * 0.5; var sum = 0.0; var hits = 0.0;
  for (var i = 0; i < 20; i++) {
    let o = c + spot(i, 20) * r0; let at = vec2i(vec2f(o.x / s.smap.x + 0.5, 0.5 - o.y / s.smap.x) * side);
    if (any(at < vec2i(0)) || any(at >= vec2i(i32(side)))) { continue; }
    let z = textureLoad(dark, at, 0) * s.smap.y; if (z < plane(q, c, o, m, mz, lamp) - eps) { sum += z; hits += 1.0; }
  }
  if (hits < 0.5) { return 1.0; }
  let gap = max(q.z - sum / hits, 0.0); let r = clamp(select(s.smap.w * gap, s.smap.w * gap / max(q.z * sum / hits, 1e-9), lamp), least, most);
  var open = 0.0;
  for (var i = 0; i < TAPS; i++) {
    let o = c + spot(i, TAPS) * r; let z = (plane(q, c, o, m, mz, lamp) - eps) / s.smap.y;
    open += textureSampleCompareLevel(dark, closer, vec2f(o.x / s.smap.x + 0.5, 0.5 - o.y / s.smap.x), clamp(z, 0.0, 0.9999));
  }
  return open / f32(TAPS);
}
/// How deep the flat surface through `q` lies at `o`.
fn plane(q: vec3f, c: vec2f, o: vec2f, m: vec3f, mz: f32, lamp: bool) -> f32 {
  let d = o - c; let far = length(d) * select(1.0, q.z, lamp) * 6.0;
  if (lamp) { let g = min(dot(m.xy, o) + mz, -0.02 * length(vec3f(o, 1.0))); let z = min(dot(vec3f(m.xy, mz), q), 0.0) / g; return clamp(z, q.z - far, q.z + far); }
  return q.z + clamp(-dot(m.xy, d) / mz, -far, far);
}

// ---------- What light does to a surface ----------

struct Matter { p: vec3f, n: vec3f, v: vec3f, color: vec3f, f0: vec3f, f90: f32, a: f32, rough: f32, nv: f32, more: vec3f }
struct Light { matt: vec3f, mirror: vec3f }
/// Light of strength `e` from `l`. `wide`: the size of the light as seen from here, which spreads its reflection.
fn shine(m: Matter, l: vec3f, e: vec3f, wide: f32) -> Light {
  let nl = dot(m.n, l); if (nl <= 0.0) { return Light(vec3f(0), vec3f(0)); }
  let h = normalize(l + m.v); let nh = max(dot(m.n, h), 0.0); let vh = max(dot(m.v, h), 0.0);
  let a = clamp(m.a + wide * 0.5, 0.0, 1.0); let a2 = m.a * m.a; let w = m.a / a;
  let d = (nh * a * a - nh) * nh + 1.0; let D = a * a / (d * d) * w * w;
  let V = 0.5 / (nl * sqrt(m.nv * m.nv * (1.0 - a2) + a2) + m.nv * sqrt(nl * nl * (1.0 - a2) + a2));
  let F = m.f0 + (vec3f(m.f90) - m.f0) * pow(1.0 - vh, 5.0);
  return Light(e * nl * (1.0 - max(F.r, max(F.g, F.b))), e * nl * min(D * V, 400.0) * F * m.more);
}
fn lamp_light(i: i32, p: vec3f, l: ptr<function, vec3f>, wide: ptr<function, f32>) -> vec3f {
  let k = s.lamps[i]; let d = k.at.xyz - p; let d2 = max(dot(d, d), 1e-9); let r = d2 * k.light.w; let end = clamp(1.0 - r * r, 0.0, 1.0);
  *l = d / sqrt(d2); *wide = sqrt(k.at.w / d2); var e = k.light.rgb / (d2 + k.at.w) * end * end;
  if (k.aim.w > -1.5) { let c = dot(-*l, k.aim.xyz); e *= smoothstep(k.aim.w, mix(k.aim.w, 1.0, 0.65), c); }
  return e;
}
/// Sun and lamps. `p`: where shadows are looked up, `g`: the way the face itself looks.
fn lights(m: Matter, p: vec3f, g: vec3f) -> Light {
  var o = Light(vec3f(0), vec3f(0)); let who = i32(s.smap.z); let shade = lit(p, g);
  if (any(s.sunlight.rgb > vec3f(0))) { let x = shine(m, s.sun.xyz, s.sunlight.rgb * select(1.0, shade, who == 1), s.sun.w); o.matt += x.matt; o.mirror += x.mirror; }
  for (var i = 0; i < 3; i++) {
    if (all(s.lamps[i].light.rgb <= vec3f(0))) { continue; }
    var l: vec3f; var wide: f32; let e = lamp_light(i, m.p, &l, &wide); let x = shine(m, l, e * select(1.0, shade, who == i + 2), wide); o.matt += x.matt; o.mirror += x.mirror;
  }
  return o;
}
fn around(m: Matter, ao: f32, g: vec3f) -> Light {
  let ab = textureSampleLevel(dfg, soft, vec2f(m.nv, m.rough), 0.0).rg; let one = m.f0 * ab.x + m.f90 * ab.y;
  // Light that bounces more than once between the tiny grooves of a rough surface.
  let miss = 1.0 - ab.x - ab.y; let avg = m.f0 + (vec3f(m.f90) - m.f0) / 21.0; let many = miss * one * avg / (vec3f(1) - avg * miss);
  let r = reflect(-m.v, m.n); let sky = env_matt(m.n); let up = clamp(1.0 + dot(r, g), 0.0, 1.0);
  let so = clamp(pow(m.nv + ao, exp2(-16.0 * m.rough - 1.0)) - 1.0 + ao, 0.0, 1.0) * up * up;
  let rest = vec3f(1) - one - many;
  return Light(sky * rest * ao, env_mirror(mix(r, m.n, m.a * m.a * 0.5), m.rough) * one * so + sky * many * ao);
}
/// Turns light into a few steps of brightness.
fn steps(c: vec3f) -> vec3f {
  if (s.faces.y < 1.0) { return c; }
  let b = bright(c); if (b < 1e-5) { return c; }
  let v = floor(pow(b, 0.6) * s.faces.y + 0.5) / s.faces.y; return c * pow(v, 1.0 / 0.6) / b;
}

// ---------- The model ----------

struct In { @location(0) p: vec3f, @location(1) n: vec3f, @location(2) t: vec4f, @location(3) uv: vec2f, @builtin(instance_index) kind: u32 }
struct Mid {
  @builtin(position) at: vec4f,
  @location(0) p: vec3f, @location(1) n: vec3f, @location(2) t: vec4f, @location(3) uv: vec2f,
  @location(4) bent: vec3f, // the texture place times the depth, and the depth: divided, that is a texture without perspective
  @location(5) @interpolate(flat) corner: vec3f, @location(6) @interpolate(flat) kind: u32,
  // For shadows on round shapes: moves a point of a flat face out to the round surface it stands for.
  @location(7) r0: vec3f, @location(8) r1: vec3f, @location(9) r2: vec3f, @location(10) light: vec3f,
  @location(11) spot: vec2f, // the place on the screen, times the depth
}
fn place(p: vec3f) -> vec4f {
  var q = s.world * vec4f(p, 1.0);
  if (s.old.x > 0.5 && q.w > 0.0) { let g = s.size.zw * 0.5; q = vec4f(floor(q.xy / q.w * g + 0.5) / g * q.w, q.zw); }
  return q;
}
@vertex fn vs(v: In) -> Mid {
  var o: Mid; o.at = place(v.p); o.spot = o.at.xy; o.p = v.p; o.n = v.n; o.t = v.t; o.uv = v.uv; o.bent = vec3f(v.uv, 1.0) * o.at.w; o.corner = v.p; o.kind = v.kind;
  let q = v.p - s.mid.xyz; let n = v.n; let k = dot(q, n) * n;
  o.r0 = k; o.r1 = n * n; o.r2 = n.yzx * n.zxy;
  if (s.faces.z > 0.5) {
    var m: Matter; m.p = v.p; m.n = normalize(n + vec3f(0, 1e-6, 0)); m.v = m.n; m.a = 1.0; m.rough = 1.0; m.nv = 1.0; m.f0 = vec3f(0); m.f90 = 0.0; m.more = vec3f(1);
    var l = env_matt(m.n); if (any(s.sunlight.rgb > vec3f(0))) { l += shine(m, s.sun.xyz, s.sunlight.rgb, 0.0).matt; }
    for (var i = 0; i < 3; i++) { var d: vec3f; var w: f32; let e = lamp_light(i, v.p, &d, &w); l += shine(m, d, e, 0.0).matt; }
    o.light = l;
  }
  return o;
}
@vertex fn vs_depth(@location(0) p: vec3f) -> @builtin(position) vec4f { return place(p); }

/// One level of brightness for each way a face can look, so that neighbors never look the same.
fn clay(n: vec3f, v: vec3f) -> vec3f {
  let q = n * n; let side = select(vec3f(0.50, 0.24, 0.38), vec3f(0.64, 1.0, 0.82), n > vec3f(0));
  return vec3f(dot(q, side)) * (0.88 + 0.12 * clamp(dot(n, v), 0.0, 1.0)) + vec3f(-0.012, 0.0, 0.016) * (0.5 - n.x * 0.5);
}
/// Checks, averaged over the pixel so they never shimmer.
fn checks(p: vec2f, w: vec2f) -> f32 {
  let i = 2.0 * (abs(fract((p - 0.5 * w) * 0.5) - 0.5) - abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w;
  return 0.5 - 0.5 * i.x * i.y;
}
struct Seen { color: vec4f, cover: f32 }
fn look(v: Mid, front: bool) -> Seen {
  let show = i32(s.mode.x); let uv0 = mix(v.uv, v.bent.xy / v.bent.z, s.old.y); let dims = vec2f(textureDimensions(m_color));
  // How far the texture and the shape move from this pixel to the next.
  let dx = dpdx(uv0); let dy = dpdy(uv0); let face = cross(dpdx(v.p), dpdy(v.p));
  var g = normalize(face + vec3f(0, 1e-20, 0)); let see = select(normalize(s.eye.xyz - v.p), -s.ahead.xyz, s.eye.w > 0.5); if (dot(g, see) < 0.0) { g = -g; }
  var n0 = normalize(v.n + vec3f(0, 1e-9, 0)); if (!front) { n0 = -n0; }
  if (show >= 9) {
    let flip = !front && s.clay.w > 0.5; var c = s.clay.rgb;
    if (flip) { c = mix(vec3f(0.62, 0.16, 0.24), vec3f(0.42, 0.08, 0.16), step(0.5, fract((v.at.x + v.at.y) / 12.0))); }
    else if (show == 10) {
      let p = uv0 * s.mode.w; let w = max((abs(dx) + abs(dy)) * s.mode.w, vec2f(1e-4)); let small = checks(p, w); let big = checks(p / 8.0, w / 8.0);
      let mix_ = clamp(1.6 - max(w.x, w.y) * 2.4, 0.0, 1.0); c = mix(vec3f(0.36, 0.55, 0.62), vec3f(0.86, 0.80, 0.66), big); c *= mix(0.86, mix(0.68, 1.04, small), mix_);
    }
    if (v.kind == 1u) { c = mix(c, s.tint.rgb, s.tint.w); } else if (v.kind == 2u) { c = mix(c, s.top.rgb, 0.55); } else if (v.kind == 3u) { c = mix(c, s.hover.rgb, s.hover.w); } else if (v.kind == 4u) { c = mix(mix(c, s.tint.rgb, s.tint.w), s.hover.rgb, s.hover.w * 0.7); }
    return Seen(vec4f(c * clay(n0, see), 1.0), 1.0);
  }

  // Where to read the maps. Crisp: like nearest, but the edge between two dots is one pixel of blend.
  var uv = uv0; if (s.tex.x > 1.5) { let p = uv0 * dims; let w = max(length(vec2f(length(dx * dims), length(dy * dims))), 1e-5); if (w < 1.0) { let e = floor(p + 0.5); uv = (e + clamp((p - e) / w, vec2f(-0.5), vec2f(0.5))) / dims; } }
  let base = textureSampleGrad(m_color, dots, uv, dx, dy); var a = base.a;
  if (s.tex.y < 0.5) { a = 1.0; } else if (s.tex.y < 1.5) { let e = max(fwidth(a), 1e-4); a = select(step(0.5, a), clamp((a - 0.5) / e + 0.5, 0.0, 1.0), s.tex.x > 0.5); }
  let orm = textureSampleGrad(m_orm, dots, uv, dx, dy).rgb; let nm = textureSampleGrad(m_normal, dots, uv, dx, dy).rgb;
  let spec = textureSampleGrad(m_spec, dots, uv, dx, dy).a; let glow = textureSampleGrad(m_glow, dots, uv, dx, dy).rgb; let bump = textureSampleGrad(m_bump, dots, uv, dx, dy).r;
  if (show > 0) {
    var c: vec3f;
    switch (show) { case 1: { c = to_screen(base.rgb); } case 2: { c = nm; } case 3: { c = orm.ggg; } case 4: { c = orm.bbb; } case 5: { c = vec3f(spec); } case 6: { c = vec3f(bump); } case 7: { c = orm.rrr; } default: { c = to_screen(glow); } }
    if (s.mode.y > 0.5) { c *= mix(vec3f(1), clay(n0, see), 0.9); }
    // See-through dots are shown over a small checkerboard.
    if (s.tex.y > 1.5) { if (show == 1) { let q = floor(v.at.xy / 6.0); c = mix(vec3f(select(0.32, 0.42, (i32(q.x + q.y) & 1) == 0)), c, a); } a = 1.0; }
    return Seen(vec4f(c, 1.0), a);
  }

  var m: Matter; m.p = v.p; var way = n0; var toward = see;
  // One light for the whole face: everything is worked out for its first corner.
  if (s.faces.x > 0.5) { m.p = v.corner; way = g; toward = select(normalize(s.eye.xyz - v.corner), -s.ahead.xyz, s.eye.w > 0.5); if (dot(toward, g) < 0.05) { toward = normalize(toward + g * (0.05 - dot(toward, g))); } }
  else {
    let t = normalize(v.t.xyz - n0 * dot(n0, v.t.xyz) + vec3f(1e-9, 0, 0)); let b = cross(normalize(v.n + vec3f(0, 1e-9, 0)), t) * sign(v.t.w);
    let k = nm * 2.0 - 1.0; way = normalize((t * k.x + b * k.y) * s.low.w * select(-1.0, 1.0, front) + n0 * max(k.z, 0.02));
  }
  m.n = way; m.v = toward; m.nv = clamp(abs(dot(way, toward)), 0.001, 1.0); m.rough = clamp(orm.g, 0.045, 1.0); m.a = m.rough * m.rough;
  let metal = orm.b; m.color = base.rgb * (1.0 - metal); m.f0 = mix(vec3f(0.04 * spec), base.rgb, metal); m.f90 = mix(spec, 1.0, metal);
  let ab = textureSampleLevel(dfg, soft, vec2f(m.nv, m.rough), 0.0).rg; m.more = 1.0 + m.f0 * (1.0 / max(ab.x + ab.y, 0.05) - 1.0);
  let own = glow * s.top.w; var light: vec3f;
  if (s.faces.z > 0.5) { light = m.color * steps(v.light) + m.f0 * steps(v.light) * metal + own; }
  else {
    // The point on the round surface, for shadows.
    let q = v.p - s.mid.xyz; let r = q + v.r0 - vec3f(v.r1.x * q.x + v.r2.z * q.y + v.r2.y * q.z, v.r2.z * q.x + v.r1.y * q.y + v.r2.x * q.z, v.r2.y * q.x + v.r2.x * q.y + v.r1.z * q.z) + s.mid.xyz;
    let one = lights(m, select(r, m.p + g * s.mid.w * 0.002, s.faces.x > 0.5), select(n0, g, s.faces.x > 0.5)); let all = around(m, orm.r, select(n0, g, s.faces.x > 0.5));
    light = m.color * steps(one.matt + all.matt) + steps(one.mirror + all.mirror) + own;
  }
  if (s.tex.y > 1.5) {
    // Glass: what it mirrors stays as bright however clear it is.
    let shiny = bright(light - m.color) / max(bright(light), 1e-4); a = clamp(a + shiny * (1.0 - a) * min(bright(light), 1.0), 0.0, 1.0);
  }
  return Seen(vec4f(develop(light), min(bright(own), 4.0) / 4.0), a);
}
/// The last number is what bloom starts from when there is bloom, otherwise how solid the picture is.
fn fourth(c: vec4f) -> f32 { return select(1.0, c.a, s.faces.w > 0.0 && s.mode.x < 0.5); }
fn solid(v: Mid, front: bool) -> vec4f {
  let o = look(v, front); if (o.cover < select(0.5, SOLID, s.tex.y > 1.5)) { discard; }
  return vec4f(o.color.rgb, fourth(o.color));
}
@fragment fn fs(v: Mid, @builtin(front_facing) front: bool) -> @location(0) vec4f { return solid(v, front); }
@fragment fn fs_clear(v: Mid, @builtin(front_facing) front: bool) -> @location(0) vec4f { return clear(v, front); }
struct Old { @location(0) c: vec4f, @builtin(frag_depth) z: f32 }
/// How far away the face is at this pixel had its corners not moved to whole pixels. Keeps a thin plate in front of what it lies on.
/// The back of a face lies a pixel or two farther, so that it never shows around the outline.
fn still(v: Mid, front: bool) -> f32 {
  let q = s.world * vec4f(v.p, 1.0); let n = q.xyz / q.w; let a = dpdx(n); let b = dpdy(n); let d = v.spot / v.bent.z - n.xy; let k = a.x * b.y - a.y * b.x;
  let far = 1.5 * (length(dpdx(v.p)) + length(dpdy(v.p))); var z = v.at.z;
  if (abs(k) > 1e-12) { let x = clamp((d.x * b.y - d.y * b.x) / k, -2.0, 2.0); let y = clamp((a.x * d.y - a.y * d.x) / k, -2.0, 2.0); z = n.z + a.z * x + b.z * y; }
  if (!front) { let r = s.world * vec4f(v.p + select(normalize(v.p - s.eye.xyz), s.ahead.xyz, s.eye.w > 0.5) * far, 1.0); z += r.z / r.w - n.z; }
  return clamp(z, 0.0, 1.0);
}
@fragment fn fs_old(v: Mid, @builtin(front_facing) front: bool) -> Old { let z = still(v, front); return Old(solid(v, front), z); }
@fragment fn fs_old_clear(v: Mid, @builtin(front_facing) front: bool) -> Old { let z = still(v, front); return Old(clear(v, front), z); }
struct Cut { @location(0) c: vec4f, @builtin(sample_mask) mask: u32 }
/// Cut-out with smooth edges: covers some of each pixel's four samples.
@fragment fn fs_cut(v: Mid, @builtin(front_facing) front: bool) -> Cut {
  let o = look(v, front); let k = u32(round(o.cover * 4.0)); if (k == 0u) { discard; }
  return Cut(vec4f(o.color.rgb, fourth(o.color)), (1u << k) - 1u);
}
/// The dots that let light through, after everything solid.
fn clear(v: Mid, front: bool) -> vec4f { let o = look(v, front); if (o.cover < 0.004 || o.cover >= SOLID) { discard; } return vec4f(o.color.rgb, o.cover); }

// ---------- Background ----------

struct Back { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn vs_back(@builtin(vertex_index) i: u32) -> Back { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return Back(vec4f(q * 2.0 - 1.0, 1.0, 1.0), q * 2.0 - 1.0); }
@fragment fn fs_back(v: Back) -> @location(0) vec4f {
  let kind = i32(s.back.x); let k = v.uv.y * 0.5 + 0.5; let end = select(1.0, 0.0, s.faces.w > 0.0 && s.mode.x < 0.5);
  if (kind == 4) { return vec4f(0); }
  if (kind == 1) { return vec4f(s.top.rgb, end); }
  if (kind == 0) {
    // Brighter behind the model, darker toward the corners.
    if (s.old.w > 0.5 && s.old.z < 0.5) {
      // Eight bands that keep one hue: brightness goes in whole steps, and the tint is the same everywhere.
      let n = exp2(s.old.w) - 1.0; let all = (s.low.rgb + s.top.rgb) * 0.5; let c = mix(s.low.rgb, s.top.rgb, floor(k * 8.0) / 7.0);
      return vec4f((round(bright(c) * n) + round((all - bright(all)) * n)) / n, end);
    }
    let r = length(v.uv * vec2f(s.size.x / s.size.y, 1.0) * vec2f(0.55, 0.75)); return vec4f(mix(s.low.rgb, s.top.rgb, smoothstep(0.0, 1.0, k)) * mix(1.06, 0.8, smoothstep(0.1, 1.5, r)) + grain(v.at.xy), end);
  }
  let wide = select(s.right.xyz, normalize(s.right.xyz) * 0.36 * s.size.x / s.size.y, s.eye.w > 0.5); let tall = select(s.up.xyz, normalize(s.up.xyz) * 0.36, s.eye.w > 0.5);
  var ahead = s.ahead.xyz; var up = tall;
  // A camera that looks down still sees some of the sky, or the background would only ever be ground.
  if (s.lo.w > 0.0) { let q = ahead; let flat_ = normalize(vec3f(q.x, 0.0, q.z) + s.up.xyz * vec3f(1, 0, 1) * 1e-3 / length(s.up.xyz)); ahead = normalize(mix(q, flat_, s.lo.w)); up = normalize(cross(cross(ahead, vec3f(0, 1, 0)), ahead)) * length(tall); }
  let d = normalize(ahead + wide * v.uv.x + up * v.uv.y);
  if (kind == 3) {
    var c = to_light(s.top.rgb);
    for (var i = 0; i < 2; i++) { let p = env_turn(d) * select(38.0, 85.0, i == 1); let cell = floor(p); let h = hash3(cell + 7.0); if (h.x < 0.16) { let far = length(p - cell - 0.3 - h * 0.4); let px = 38.0 * 2.2 * length(s.up.xyz) / s.size.y * select(1.0, 2.2, i == 1); c += mix(vec3f(0.7, 0.82, 1.0), vec3f(1.0, 0.86, 0.7), h.y) * h.z * h.z * h.z * 1.3 * smoothstep(max(px, 0.03) * 1.6, 0.0, far); } }
    // The planet that `Lights` mirrors in shiny things, lit by the sun.
    let e = env_turn(d); let to = vec3f(0.82, -0.47, -0.33); let b = dot(e, to); let q = b * b - 0.86; let sun = env_turn(s.sun.xyz);
    if (b > 0.0 && q > -0.012) {
      let n = normalize(e * (b - sqrt(max(q, 0.0))) - to); let day = clamp(dot(n, sun) * 1.1 + 0.06, 0.0, 1.0); let rim = pow(1.0 - clamp(-dot(n, e), 0.0, 1.0), 3.0);
      var h = 0.0; var k = n * vec3f(2.4, 5.0, 2.4); for (var i = 0; i < 4; i++) { h += sin(k.x + sin(k.y * 1.3 + h * 2.0)) * sin(k.z * 1.1 + k.y * 0.6) / f32(i + 1); k = k.zxy * 1.9 + 1.7; }
      let world = mix(mix(vec3f(0.025, 0.09, 0.22), vec3f(0.10, 0.13, 0.08), smoothstep(0.15, 0.3, h)), vec3f(0.62, 0.66, 0.72), smoothstep(0.25, 0.9, sin(h * 4.0 + n.y * 9.0)) * 0.7);
      c = select(c + vec3f(0.08, 0.24, 0.6) * exp((q + 0.0) * 380.0) * day * 0.9, world * day + vec3f(0.12, 0.3, 0.7) * rim * day, q > 0.0);
    }
    return vec4f(develop(c) + grain(v.at.xy), end);
  }
  if (s.back.y < 0.02 && textureDimensions(photo).x > 1u) { let e = env_turn(d); return vec4f(develop(textureSampleLevel(photo, soft, vec2f(atan2(e.x, -e.z) / (2.0 * PI) + 0.5, acos(clamp(e.y, -1.0, 1.0)) / PI), 0.0).rgb), end); }
  var c = env_mirror(d, s.back.y);
  // Below the horizon it is the ground that goes on, so that the round piece under the model has no edge.
  if (s.lo.w > 0.0 && s.back.z > 1.5) { c = mix(c, (env_matt(vec3f(0, 1, 0)) + s.sunlight.rgb * max(s.sun.y, 0.0)) * s.ground.rgb + 0.02, smoothstep(0.03, -0.16, d.y)); }
  return vec4f(develop(c) + grain(v.at.xy), end);
}

// ---------- Ground ----------

struct Floor { @builtin(position) at: vec4f, @location(0) p: vec3f }
@vertex fn vs_floor(@builtin(vertex_index) i: u32) -> Floor {
  var q = array<vec2f, 6>(vec2f(-1, -1), vec2f(-1, 1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(1, -1)); let c = q[i];
  let p = vec3f(s.mid.x + c.x * s.ground.w, s.back.w, s.mid.z + c.y * s.ground.w); return Floor(s.world * vec4f(p, 1.0), p);
}
/// The square around the model for which `under` knows how much of the sky it hides: middle, and half its width.
fn under_box() -> vec3f { let d = s.hi.xyz - s.lo.xyz; return vec3f((s.lo.x + s.hi.x) * 0.5, (s.lo.z + s.hi.z) * 0.5, max(d.x, d.z) * 0.5 + max(s.hi.y - s.back.w, 0.0) * 1.6 + s.mid.w * 0.2); }
@fragment fn fs_floor(v: Floor) -> @location(0) vec4f {
  let far = length(v.p.xz - s.mid.xz) / s.ground.w; let fade = 1.0 - smoothstep(0.2, 1.0, far); let up = vec3f(0, 1, 0); let b = under_box(); let q = (v.p.xz - b.xy) / b.z;
  let open = mix(1.0, textureSampleLevel(under, soft, q * 0.5 + 0.5, 0.0).r, 1.0 - smoothstep(0.75, 1.0, max(abs(q.x), abs(q.y))));
  let shade = lit(v.p, up); let who = i32(s.smap.z); var all = env_matt(up); var now = all * open;
  let sun = s.sunlight.rgb * max(s.sun.y, 0.0); all += sun; now += sun * select(1.0, shade, who == 1);
  for (var i = 0; i < 3; i++) { var l: vec3f; var w: f32; let e = lamp_light(i, v.p, &l, &w) * max(l.y, 0.0); all += e; now += e * select(mix(1.0, open, 0.6), shade, who == i + 2); }
  let solid = s.back.x > 3.5;
  let hard = s.old.w > 0.5 && s.old.z < 0.5;
  if (s.back.z < 1.5 || solid) { var k = 1.0 - pow(clamp(bright(now) / max(bright(all), 1e-5), 0.0, 1.0), 1.0 / 2.2); if (hard) { k = floor(k * fade * 6.0 + 0.5) / 6.0; } return vec4f(vec3f(0), k * fade * 0.9); }
  return vec4f(develop(steps(now) * s.ground.rgb + 0.02) + grain(v.at.xy), fade);
}

// ---------- Made ahead of time ----------

/// What the main light sees: how far away everything is, from 0 to 1.
struct Far { @builtin(position) at: vec4f, @location(0) z: f32 }
@vertex fn vs_dark(@location(0) p: vec3f) -> Far { return from_light(p); }
fn from_light(p: vec3f) -> Far {
  let q = vec3f(dot(s.sr.xyz, p) + s.sr.w, dot(s.su.xyz, p) + s.su.w, dot(s.sf.xyz, p) + s.sf.w); let k = 2.0 / s.smap.x;
  if (s.smap.z > 1.5) { return Far(vec4f(q.xy * k, q.z * 0.5, q.z), q.z / s.smap.y); }
  return Far(vec4f(q.xy * k, 0.5, 1.0), q.z / s.smap.y);
}
@fragment fn fs_dark(v: Far) -> @builtin(frag_depth) f32 { return clamp(v.z, 0.0, 1.0); }
/// The same, with the holes of a cut-out texture. Glass lets light through.
struct FarCut { @builtin(position) at: vec4f, @location(0) z: f32, @location(1) uv: vec2f }
@vertex fn vs_dark_cut(@location(0) p: vec3f, @location(3) uv: vec2f) -> FarCut { let o = from_light(p); return FarCut(o.at, o.z, uv); }
@fragment fn fs_dark_cut(v: FarCut) -> @builtin(frag_depth) f32 { if (textureSampleLevel(m_color, dots, v.uv, 0.0).a < 0.5) { discard; } return clamp(v.z, 0.0, 1.0); }
/// The model from above: the lowest point (its sign turned around) and the highest in every spot.
struct Tall { @builtin(position) at: vec4f, @location(0) y: f32 }
@vertex fn vs_tall(@location(0) p: vec3f) -> Tall { let b = under_box(); let q = (p.xz - b.xy) / b.z; return Tall(vec4f(q.x, -q.y, 0.5, 1.0), p.y - s.back.w); }
@fragment fn fs_tall(v: Tall) -> @location(0) vec4f { let h = max(v.y, 0.0); return vec4f(-h, h, 0.0, 1.0); }
/// How much of the sky a spot on the ground sees past the model.
@fragment fn fs_under(v: Back) -> @location(0) vec4f {
  let b = under_box(); let side = f32(textureDimensions(env).x); let uv = vec2f(v.uv.x, -v.uv.y) * 0.5 + 0.5; var sum = 0.0; let turn = 0.13;
  for (var i = 0; i < 24; i++) {
    let a = (f32(i) + turn) / 24.0 * 2.0 * PI; let d = vec2f(cos(a), sin(a)); var top = 0.0; var low = 1.0;
    for (var j = 0; j < 22; j++) {
      let t = (f32(j) + 0.6) / 22.0; let r = t * t * 0.98 + 0.002; let at = uv + d * r * 0.8; if (any(at < vec2f(0)) || any(at > vec2f(1))) { break; }
      let h = textureLoad(env, vec2i(at * side), 0).rg; if (h.y < 0.0) { continue; }
      let far = r * 0.8 * 2.0 * b.z; let f2 = far * far; top = max(top, h.y * h.y / (h.y * h.y + f2)); low = min(low, h.x * h.x / (h.x * h.x + f2));
    }
    sum += max(top - low, 0.0);
  }
  return vec4f(1.0 - sum / 24.0, 0.0, 0.0, 1.0);
}
/// How much a surface mirrors, by the angle it is seen at (across) and its roughness (down): a factor for its color, and what is added to it.
@fragment fn fs_dfg(v: Back) -> @location(0) vec4f {
  let nv = clamp(v.uv.x * 0.5 + 0.5, 0.001, 1.0); let rough = clamp(0.5 - v.uv.y * 0.5, 0.03, 1.0); let a = rough * rough; let e = vec3f(sqrt(1.0 - nv * nv), 0.0, nv); var o = vec2f(0);
  for (var i = 0u; i < 256u; i++) {
    let x = vec2f((f32(i) + 0.5) / 256.0, f32(reverseBits(i)) * 2.3283064e-10); let c = sqrt((1.0 - x.y) / (1.0 + (a * a - 1.0) * x.y)); let n = sqrt(1.0 - c * c);
    let h = vec3f(n * cos(x.x * 2.0 * PI), n * sin(x.x * 2.0 * PI), c); let vh = max(dot(e, h), 0.0); let nl = 2.0 * vh * h.z - e.z; if (nl <= 0.0) { continue; }
    let k = 2.0 * nl * vh / max(h.z, 1e-6) / (nl * sqrt(nv * nv * (1.0 - a * a) + a * a) + nv * sqrt(nl * nl * (1.0 - a * a) + a * a)); let f = pow(1.0 - vh, 5.0);
    o += vec2f((1.0 - f) * k, f * k);
  }
  return vec4f(o / 256.0, 0.0, 1.0);
}
