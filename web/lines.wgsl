// Lines and points in 3D: edges, the grid, handles, lamps.
//
// Sixteen numbers for each, as floats:
//   0-2   one end, meters          3      width, or a point's size, in interface pixels
//   4-6   the other end            7      flags, added up
//   8-11  color of the first end, sRGB 0..1 and how solid
//  12-15  color of the other end; for points with a rim, the rim's color
// Flags: 1 faint where something is in front, 2 always in front, 4 a point (the first end only), 8 a square point, 16 a rim around a point, 32 dashes, 64 fades out far from the eye.
// Without 1 and 2, what is behind the model is not drawn.

struct Lamp { at: vec4f, light: vec4f, aim: vec4f }
struct Shot { world: mat4x4f, eye: vec4f, right: vec4f, up: vec4f, ahead: vec4f, size: vec4f, mode: vec4f }
@group(0) @binding(0) var<uniform> s: Shot;

struct In { @builtin(vertex_index) i: u32, @location(0) a: vec4f, @location(1) b: vec4f, @location(2) ca: vec4f, @location(3) cb: vec4f }
struct Mid { @builtin(position) at: vec4f, @location(0) color: vec4f, @location(1) q: vec4f, @location(2) @interpolate(flat) flags: u32, @location(3) @interpolate(flat) rim: vec4f }

fn has(f: u32, k: u32) -> bool { return (f & k) != 0u; }
/// `pass_`: 0 the hidden parts, 1 what is in the open, 2 what is always in front.
fn build(v: In, pass_: u32) -> Mid {
  var o: Mid; let f = u32(v.b.w); o.flags = f; o.at = vec4f(2, 2, 2, 1); 
  // With only the lines to see, nothing is in front of the ones that would be hidden.
  let top = has(f, 2u) || (s.mode.x == 11.0 && !has(f, 1u));
  if (top != (pass_ == 2u) || (pass_ == 0u && !has(f, 1u))) { return o; }
  var c = array<vec2f, 6>(vec2f(0, -1), vec2f(1, -1), vec2f(1, 1), vec2f(0, -1), vec2f(1, 1), vec2f(0, 1)); let k = c[v.i];
  let near = max(s.right.w, 1e-5); var a = s.world * vec4f(v.a.xyz, 1.0); let half = max(v.a.w * s.ahead.w * 0.5, 0.35);
  let faint = select(1.0, 0.24, pass_ == 0u); o.rim = v.cb;
  if (has(f, 4u)) {
    if (s.eye.w < 0.5 && a.w < near) { return o; }
    let r = half + 1.0; let d = vec2f(k.x * 2.0 - 1.0, k.y) * r; o.q = vec4f(d, half, 1.0) * a.w; o.color = v.ca; o.color.a *= faint; o.rim.a *= faint;
    o.at = vec4f(a.xy + d / s.size.xy * 2.0 * a.w, pull(a), a.w); return o;
  }
  // Cut off what is behind the eye.
  var b = s.world * vec4f(v.b.xyz, 1.0); var ta = 0.0; var tb = 1.0;
  if (s.eye.w < 0.5) {
    if (a.w < near && b.w < near) { return o; }
    if (a.w < near) { ta = (near - a.w) / (b.w - a.w); } else if (b.w < near) { tb = (near - a.w) / (b.w - a.w); }
    let p = mix(a, b, ta); let q = mix(a, b, tb); a = p; b = q;
  }
  let pa = a.xy / a.w * s.size.xy * 0.5; let pb = b.xy / b.w * s.size.xy * 0.5; let d = pb - pa; let l = length(d); let way = select(vec2f(1, 0), d / max(l, 1e-6), l > 1e-4);
  // Half a pixel longer at both ends, so that joined lines have no gap.
  let r = half + 1.0; let more = half * select(1.0, 0.0, has(f, 32u)); let e = select(-more, more, k.x > 0.5); let p = select(a, b, k.x > 0.5);
  let off = way * e + vec2f(-way.y, way.x) * k.y * r; o.at = vec4f(p.xy + off / s.size.xy * 2.0 * p.w, pull(p), p.w);
  o.q = vec4f(k.y * r, half, k.x * l + e, 1.0) * p.w; o.color = mix(v.ca, v.cb, mix(ta, tb, k.x)); o.color.a *= faint;
  if (has(f, 64u)) { let far = length(mix(v.a.xyz, v.b.xyz, mix(ta, tb, k.x)) - s.eye.xyz); let reach = length(s.up.xyz) * select(1.0, 0.0, s.eye.w > 0.5); if (reach > 0.0) { o.color.a *= clamp(1.4 - far / (s.up.w * 0.45), 0.0, 1.0); } }
  return o;
}
/// A little closer to the eye than it is, so that an edge isn't half inside its faces.
fn pull(p: vec4f) -> f32 {
  if (s.eye.w > 0.5) { return p.z - 4e-5 * p.w; }
  // Depth of a point 0.3 percent nearer.
  let w = p.w * 0.997; let f = s.up.w; let n = s.right.w; return clamp((f * (w - n)) / ((f - n) * w), 0.0, 1.0) * p.w;
}
@vertex fn vs_hidden(v: In) -> Mid { return build(v, 0u); }
@vertex fn vs_open(v: In) -> Mid { return build(v, 1u); }
@vertex fn vs_top(v: In) -> Mid { return build(v, 2u); }
@fragment fn fs(v: Mid) -> @location(0) vec4f {
  var c = v.color; var a = 0.0; let q = v.q.xyz / v.q.w; // measured on the screen, without perspective
  if (has(v.flags, 4u)) {
    let d = select(length(q.xy), max(abs(q.x), abs(q.y)), has(v.flags, 8u)); a = clamp(q.z + 0.5 - d, 0.0, 1.0);
    if (has(v.flags, 16u)) { c = mix(c, v.rim, clamp(d - q.z + 1.9 * max(q.z * 0.18, 0.8), 0.0, 1.0)); }
  } else {
    a = clamp(q.y + 0.5 - abs(q.x), 0.0, 1.0); if (has(v.flags, 32u)) { let w = max(q.y * 2.0, 1.0); let t = abs(fract(q.z / (w * 7.0)) - 0.5) * w * 7.0; a *= clamp(w * 2.0 - t + 0.5, 0.0, 1.0); }
  }
  c.a *= a; if (c.a < 0.004) { discard; } return c;
}
