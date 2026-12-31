// What happens to a finished drawing: fewer colors and larger pixels, light around glowing dots; and smaller copies of textures.

struct Post { size: vec4f, how: vec4f } // width and height it was drawn at, and of the view; bits (0: all), dither, bloom, 1 if see-through
@group(0) @binding(0) var<uniform> u: Post;
@group(0) @binding(1) var pic: texture_2d<f32>;
@group(0) @binding(2) var halo: texture_2d<f32>;
@group(0) @binding(3) var soft: sampler;

struct V { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return V(vec4f(q * 2.0 - 1.0, 0.0, 1.0), vec2f(q.x, 1.0 - q.y)); }

/// One pixel as the old hardware would keep it. The pattern is the PlayStation's own: added to 0..255, then cut to 5 bits.
fn kept(p: vec2i) -> vec4f {
  let q = clamp(p, vec2i(0), vec2i(u.size.xy) - 1); var c = textureLoad(pic, q, 0);
  if (u.how.z > 0.0) { let h = textureSampleLevel(halo, soft, (vec2f(q) + 0.5) / u.size.xy, 0.0).rgb * u.how.z; c = vec4f(1.0 - (1.0 - c.rgb) * (1.0 - min(h, vec3f(1))), 1.0); }
  if (u.how.x < 0.5) { return c; }
  var b = array<f32, 16>(-4, 0, -3, 1, 2, -2, 3, -1, -3, 1, -4, 0, 3, -1, 2, -2);
  let n = exp2(u.how.x) - 1.0; let step = 256.0 / (n + 1.0);
  let add = select(step * 0.5, b[(q.y & 3) * 4 + (q.x & 3)] * step / 8.0, u.how.y > 0.5);
  return vec4f(min(floor(clamp(floor(c.rgb * 255.0 + 0.5) + add, vec3f(0), vec3f(255)) / step), vec3f(n)) / n, c.a);
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let k = u.size.xy / u.size.zw; if (k.y > 0.999) { let c = kept(vec2i(v.at.xy)); return vec4f(c.rgb, select(1.0, c.a, u.how.w > 0.5)); }
  // Large square pixels. Where one ends inside a screen pixel, the two are mixed.
  let p = v.uv * u.size.xy; let e = floor(p + 0.5); let t = clamp((p - e) / k + 0.5, vec2f(0), vec2f(1)); let i = vec2i(e);
  let c = mix(mix(kept(i - 1), kept(i + vec2i(0, -1)), t.x), mix(kept(i + vec2i(-1, 0)), kept(i), t.x), t.y); return vec4f(c.rgb, select(1.0, c.a, u.how.w > 0.5));
}

/// Only what glows. The drawing's fourth number says how much.
@fragment fn fs_bright(v: V) -> @location(0) vec4f {
  let d = 1.0 / vec2f(textureDimensions(pic)); var o = vec3f(0);
  for (var i = 0; i < 4; i++) { let c = textureSampleLevel(pic, soft, v.uv + (vec2f(f32(i & 1), f32(i >> 1)) * 2.0 - 1.0) * d, 0.0); o += c.rgb * min(c.a * 4.0, 1.5); }
  return vec4f(o / 4.0, 1.0);
}
fn blur(uv: vec2f, d: vec2f) -> vec4f { var o = vec3f(0); var n = 0.0; for (var i = -8; i <= 8; i++) { let w = exp(-f32(i * i) / 22.0); o += textureSampleLevel(pic, soft, uv + d * f32(i) * 1.5, 0.0).rgb * w; n += w; } return vec4f(o / n, 1.0); }
@fragment fn fs_across(v: V) -> @location(0) vec4f { return blur(v.uv, vec2f(1.0 / f32(textureDimensions(pic).x), 0.0)); }
@fragment fn fs_down(v: V) -> @location(0) vec4f { return blur(v.uv, vec2f(0.0, 1.0 / f32(textureDimensions(pic).y))); }

/// Half the size. Directions in a normal map are made whole again.
@fragment fn fs_half(v: V) -> @location(0) vec4f { return textureSampleLevel(pic, soft, v.uv, 0.0); }
@fragment fn fs_half_normal(v: V) -> @location(0) vec4f { let c = textureSampleLevel(pic, soft, v.uv, 0.0); let n = c.rgb * 2.0 - 1.0; return vec4f(normalize(n + vec3f(0, 0, 1e-5)) * 0.5 + 0.5, c.a); }
