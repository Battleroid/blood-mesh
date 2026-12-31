// The interface: rectangles, letters, pictures, lines, arcs and patches, all in one buffer. Everything is in real pixels of the canvas.
//
// One shape is 24 numbers (six vec4f):
//   rect  x y w h            line: a.x a.y b.x b.y     arc: x y radius -      patch: a.x a.y b.x b.y
//   clip  x0 y0 x1 y1
//   fill  rgb a rgb a        top and bottom color. rgb is one whole number, 0xRRGGBB. a 0 to 1, straight.
//   look  kind radius width soft     width: of the edge, the line or the arc. soft: how far a shadow fades.
//   more  rectangle: edge rgb, edge a, -, -    letter: x y in the letters, in dots    picture: u0 v0 u1 v1
//         line: dash, gap, -, -    arc: from, to (radians, clockwise from the right)    patch: c.x c.y d.x d.y
//   tail  picture's number, flags, -, -
// kind  0 rectangle, 1 letter, 2 picture, 3 line, 4 arc, 5 patch of four corners, 6 squares of two colors (`radius`: their size)
// flags rectangle: 1 the color runs left to right, 16 32 64 128 corners left sharp (top left, top right, bottom right, bottom left)
//       picture: 1 smooth, 2 no alpha, 256 one channel as gray: 4 times 0 to 3, corners as above
//       patch: 1 2 4 8 sides that are its outline (ab bc cd da)

struct Shape { rect: vec4f, clip: vec4f, fill: vec4f, look: vec4f, more: vec4f, tail: vec4f }
@group(0) @binding(0) var<storage, read> shapes: array<Shape>;
@group(0) @binding(1) var<uniform> size: vec4f;
@group(0) @binding(2) var letters: texture_2d<f32>;
@group(0) @binding(3) var linear: sampler;
@group(1) @binding(0) var picture: texture_2d<f32>;

struct Out { @builtin(position) at: vec4f, @location(0) @interpolate(flat) i: u32 }

@vertex fn vert(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Out {
  let s = shapes[i];
  let kind = u32(s.look.x);
  var lo = s.rect.xy;
  var hi = s.rect.xy + s.rect.zw;
  if (kind == 3u) { let w = vec2f(s.look.z * .5 + 1.); lo = min(s.rect.xy, s.rect.zw) - w; hi = max(s.rect.xy, s.rect.zw) + w; }
  if (kind == 4u) { let w = vec2f(s.rect.z + s.look.z * .5 + 1.); lo = s.rect.xy - w; hi = s.rect.xy + w; }
  if (kind == 5u) { lo = min(min(s.rect.xy, s.rect.zw), min(s.more.xy, s.more.zw)) - 1.; hi = max(max(s.rect.xy, s.rect.zw), max(s.more.xy, s.more.zw)) + 1.; }
  if (kind == 0u) { lo -= s.look.w + 1.; hi += s.look.w + 1.; }
  // Cutting the quad is enough to clip: what is drawn depends only on the pixel's own place.
  let end = max(s.clip.xy, s.clip.zw);
  lo = clamp(lo, s.clip.xy, end);
  hi = clamp(hi, s.clip.xy, end);
  let p = select(lo, hi, vec2<bool>((v & 1u) == 1u, v >= 2u));
  var o: Out;
  o.at = vec4f(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0., 1.);
  o.i = i;
  return o;
}

fn color(rgb: f32, a: f32) -> vec4f { let c = u32(rgb); return vec4f(vec3f(f32(c >> 16u), f32((c >> 8u) & 255u), f32(c & 255u)) / 255. * a, a); }

/// Distance to a rounded rectangle, below 0 inside.
fn rounded(p: vec2f, rect: vec4f, radius: f32, flags: u32) -> f32 {
  let q = p - rect.xy - rect.zw * .5;
  let corner = select(select(16u, 32u, q.x > 0.), select(128u, 64u, q.x > 0.), q.y > 0.);
  let r = select(min(radius, min(rect.z, rect.w) * .5), 0., (flags & corner) != 0u);
  let d = abs(q) - rect.zw * .5 + r;
  return length(max(d, vec2f(0.))) + min(max(d.x, d.y), 0.) - r;
}

/// A picture's color with the alpha worked in, averaged over the pixel when it is shown small, with clean dot edges when it is shown large.
fn look_up(s: Shape, p: vec2f, flags: u32) -> vec4f {
  let dots = vec2f(textureDimensions(picture));
  let across = (s.more.zw - s.more.xy) * dots / max(s.rect.zw, vec2f(1e-3));
  let t = s.more.xy * dots + (p - s.rect.xy) * across;
  let foot = max(abs(across), vec2f(1e-4));
  let n = vec2i(clamp(ceil(foot - .01), vec2f(1.), vec2f(8.)));
  var sum = vec4f(0.);
  for (var y = 0; y < n.y; y++) { for (var x = 0; x < n.x; x++) {
    var q = t + ((vec2f(f32(x), f32(y)) + .5) / vec2f(n) - .5) * across;
    if ((flags & 1u) == 0u) { let f = floor(q - .5); let e = q - .5 - f; q = f + .5 + clamp((e - .5) / min(foot, vec2f(1.)) + .5, vec2f(0.), vec2f(1.)); }
    var c = textureSampleLevel(picture, linear, q / dots, 0.);
    if ((flags & 2u) != 0u) { c.a = 1.; }
    if ((flags & 256u) != 0u) { c = vec4f(vec3f(c[(flags >> 2u) & 3u]), 1.); }
    sum += vec4f(c.rgb * c.a, c.a);
  } }
  return sum / f32(n.x * n.y);
}

@fragment fn frag(o: Out) -> @location(0) vec4f {
  let s = shapes[o.i];
  let p = o.at.xy;
  let flags = u32(s.tail.y);
  let top = color(s.fill.x, s.fill.y);
  switch u32(s.look.x) {
    case 1u: { return top * textureLoad(letters, vec2i(p - s.rect.xy + s.more.xy), 0).r; }
    case 2u: { return look_up(s, p, flags) * top * clamp(.5 - rounded(p, s.rect, s.look.y, flags), 0., 1.); }
    case 3u: {
      let a = p - s.rect.xy; let b = s.rect.zw - s.rect.xy; let l = max(length(b), 1e-4);
      let along = dot(a, b) / l; let side = abs(a.x * b.y - a.y * b.x) / l;
      var off = max(max(-along, along - l), 0.);
      if (s.more.y > 0.) { let turn = s.more.x + s.more.y; let at = along + s.more.y * .5; off = max(off, max(abs(at - turn * floor(at / turn) - turn * .5) - s.more.x * .5, 0.)); }
      let w = max(s.look.z, 1.);
      return top * clamp(.5 + w * .5 - length(vec2f(off, side)), 0., 1.) * min(s.look.z, 1.);
    }
    case 4u: {
      let half = (s.more.y - s.more.x) * .5; let mid = (s.more.y + s.more.x) * .5; let q0 = p - s.rect.xy;
      let q = vec2f(q0.x * cos(mid) + q0.y * sin(mid), abs(q0.y * cos(mid) - q0.x * sin(mid)));
      var d = abs(length(q) - s.rect.z);
      if (half < 3.1415 && atan2(q.y, q.x) > half) { d = length(q - s.rect.z * vec2f(cos(half), sin(half))); }
      let w = max(s.look.z, 1.);
      return top * clamp(.5 + w * .5 - d, 0., 1.) * min(s.look.z, 1.);
    }
    case 5u: {
      var c = array<vec2f, 4>(s.rect.xy, s.rect.zw, s.more.xy, s.more.zw);
      let u = c[2] - c[0]; let v = c[3] - c[1];
      let way = sign(u.x * v.y - u.y * v.x);
      var k = 1.;
      for (var i = 0u; i < 4u; i++) {
        let e = c[(i + 1u) & 3u] - c[i]; let l = length(e); let a = p - c[i];
        if (l < 1e-3) { continue; }
        let d = (e.x * a.y - e.y * a.x) / l * way;
        k = min(k, select(step(0., d), clamp(d + .5, 0., 1.), (flags & (1u << i)) != 0u));
      }
      return top * k;
    }
    case 6u: {
      let q = vec2i(floor((p - s.rect.xy) / max(s.look.y, 1.)));
      return select(top, color(s.fill.z, s.fill.w), ((q.x + q.y) & 1) == 1);
    }
    default: {
      let d = rounded(p, s.rect, s.look.y, flags);
      let q = (p - s.rect.xy) / max(s.rect.zw, vec2f(1e-3));
      let fill = mix(top, color(s.fill.z, s.fill.w), clamp(select(q.y, q.x, (flags & 1u) != 0u), 0., 1.));
      if (s.look.w > 0.) { let t = clamp(.5 - d / s.look.w * .5, 0., 1.); return fill * t * t * (3. - 2. * t); }
      let edge = select(0., clamp(.5 + d + s.look.z, 0., 1.), s.look.z > 0.);
      return mix(fill, color(s.more.x, s.more.y), edge) * clamp(.5 - d, 0., 1.);
    }
  }
}
