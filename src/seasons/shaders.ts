// GLSL pieces patched into three.js's own shaders.
import { SW, SH } from './star/pieces.ts';

/** The star's frosted glass, for any shader that shows its picture: puts what is behind the star, blurred, under a colour (in
 * sRGB, as last thing). at: where on the star this is (0 to 1 each way, y up); face: which way it faces (seen from the camera), so
 * a pane turned away bends what is behind it; much: how much (0 to 1). */
export const FROST = `
uniform sampler2D uFrost, uShape;
uniform vec3 uFrostAt;
uniform float uFrosted;
vec4 frosted(vec4 c, vec2 at, vec2 face, float much) {
  if (uFrosted * much <= 0.0) return c;
  vec4 f = texture2D(uFrost, (gl_FragCoord.xy - face * uFrostAt.z) * uFrostAt.xy);
  float under = f.a * uFrosted * much * texture2D(uShape, at).a * (1.0 - c.a), a = c.a + under;
  return a <= 0.0 ? c : vec4((c.rgb * c.a + f.rgb * under) / a, a);
}
`;

/** The scene's sun on the star, and its frost: each piece's edges that face it catch the light, and it warms the glass and paint near it. c: a
 * colour (in sRGB, after the frost); at: where on the star this is (star pixels); now: where that is at the moment, its piece having
 * moved (the same, at rest). */
export const SUNLIT = `
uniform vec3 uSunAt, uSunCol;
uniform vec2 uSunny;
uniform vec3 uLampAt, uLampCol;
uniform float uLamp, uLampGlass, uSunGlass, uBowA;
uniform vec4 uBow;
uniform float uRime, uGlowA;
uniform sampler2D uGlow;
float solid(vec2 p) { return texture2D(uShape, vec2(p.x / ${SW}.0, 1.0 - p.y / ${SH}.0)).a; }
float grain(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f *= f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
// Frost growing in from the edges of each piece, thick at the edge and feathery inside.
vec4 rimed(vec4 c, vec2 at) {
  if (uRime <= 0.0) return c;
  float open = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7854 + 0.3;
    open += 2.0 - solid(at + 7.0 * vec2(cos(a), sin(a))) - solid(at + 17.0 * vec2(cos(a), sin(a)));
  }
  float fern = 0.5 * grain(at * vec2(0.16, 0.05) + at.yx * 0.05) + 0.3 * grain(at * vec2(0.09, 0.34)) + 0.2 * grain(at * 0.7);
  float ice = uRime * smoothstep(0.16, 0.62, open / 8.0 + (fern - 0.5) * 0.75) * smoothstep(0.02, 0.16, open / 8.0);
  float white = ice * (0.5 + 0.32 * fern);
  c.rgb = mix(c.rgb, vec3(0.95, 0.98, 1.0), white);
  c.a = max(c.a, white * solid(at));
  return c;
}
// A light on it: where from and its reach, its colour, how much it catches the edges and warms the rest, and how much of the edges'
// share they get however far off they are.
vec4 lit(vec4 c, vec2 at, vec2 now, vec3 from, vec3 col, vec2 much2, float always) {
  if (much2.x + much2.y <= 0.0) return c;
  vec2 to = from.xy - now;
  float far = length(to), near = exp(-far / from.z);
  // (Which way that is on the piece itself, however it has turned.)
  mat2 here = mat2(dFdx(now), dFdy(now));
  if (abs(determinant(here)) > 1e-6) to = mat2(dFdx(at), dFdy(at)) * inverse(here) * to;
  to /= max(length(to), 1.0);
  // (An edge: the glass ends a little way towards the sun. A bright line along it, and a glow inside that.)
  float line = 1.0 - solid(at + to * 3.2), glow = 0.6 * (1.0 - solid(at + to * 8.0)) + 0.4 * (1.0 - solid(at + to * 16.0));
  float much = much2.x * (always + (1.0 - always) * near), warm = much2.y * near;
  // The clear glass takes its colour; the paint keeps its own, brighter.
  float clear = smoothstep(0.55, 0.85, min(c.r, min(c.g, c.b)));
  c.rgb = mix(c.rgb * (1.0 + 0.28 * warm), mix(c.rgb, col, warm), clear);
  c.rgb = 1.0 - (1.0 - c.rgb) * (1.0 - col * 0.42 * much * glow);
  c.rgb = mix(c.rgb, col, min(much * line, 1.0));
  c.a = max(c.a, min(much * line, 1.0) * solid(at));
  return c;
}
// A rainbow's colours, violet (0) to red (1), paled.
vec3 spectrum(float u) {
  vec3 hue = abs(fract(mix(0.76, -0.01, clamp(u, 0.0, 1.0)) + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0;
  return mix(vec3(1.0), clamp(hue, 0.0, 1.0), 0.72);
}
// The small lights lying on it (they move with its pieces): each colours the clear glass and the frost round it, and the cut edges near
// it; the paint all but keeps its own.
vec4 glowing(vec4 c, vec2 at) {
  if (uGlowA <= 0.0) return c;
  vec3 g = texture2D(uGlow, vec2(at.x / ${SW}.0, 1.0 - at.y / ${SH}.0)).rgb;
  float much = max(g.r, max(g.g, g.b));
  if (much < 0.01) return c;
  vec3 hue = g / much;
  much *= uGlowA;
  float clear = smoothstep(0.5, 0.85, min(c.r, min(c.g, c.b)));
  float edge = 1.0 - 0.25 * (solid(at + vec2(4, 0)) + solid(at - vec2(4, 0)) + solid(at + vec2(0, 4)) + solid(at - vec2(0, 4)));
  c.rgb = mix(c.rgb * (1.0 + 0.4 * much * hue), mix(c.rgb, hue, 0.62 * much), clear);
  c.rgb = mix(c.rgb, mix(hue, vec3(1.0), 0.25), min(1.0, 1.5 * edge * much));
  c.a = max(c.a, much * max(0.62 * clear, min(1.0, 1.5 * edge)) * solid(at));
  return c;
}
// Dark glass at night (dim, and near enough grey, where the paint is blue) filling with a light's colour, most of all near it.
vec4 filled(vec4 c, vec2 at, vec2 now, vec3 from, vec3 col, float much) {
  if (much <= 0.0) return c;
  float top = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b));
  float fill = 0.62 * much * exp(-distance(from.xy, now) / from.z) * (1.0 - smoothstep(0.24, 0.5, top - low)) * (1.0 - smoothstep(0.6, 0.9, low));
  // (Deeper than the light itself: mixed with the blue of the night it would go grey.)
  c.rgb = mix(c.rgb, pow(col, vec3(1.7)) * (0.55 + 0.6 * top), fill);
  c.a = max(c.a, fill * solid(at));
  return c;
}
// The scene's sun, its lamp, its small lights and its rainbow.
vec4 sunlit(vec4 c, vec2 at, vec2 now) {
  c = lit(c, at, now, uSunAt, uSunCol, uSunny, 0.28);
  c = lit(c, at, now, uLampAt, uLampCol, vec2(uLamp, uLamp * 0.85), 0.0);
  c = filled(c, at, now, uSunAt, uSunCol, uSunGlass);
  c = filled(c, at, now, uLampAt, uLampCol, uLamp * uLampGlass);
  c = glowing(c, at);
  if (uBowA <= 0.0) return c;
  // A rainbow behind it: where that crosses the star its glass spreads the colours, softly, wider than the bow (the paint all but
  // keeps its own); and the edges that face it catch them, fading with how far off it is.
  vec2 away = now - uBow.xy;
  float far = length(away), over = (far - uBow.z) / uBow.w + 0.5;
  float bow = uBowA * smoothstep(-0.22, 0.12, over) * smoothstep(1.22, 0.88, over);
  float clear = smoothstep(0.5, 0.8, min(c.r, min(c.g, c.b)));
  vec3 hue = spectrum(over);
  c.rgb = mix(c.rgb, mix(c.rgb * (0.72 + 0.5 * hue) + 0.12 * hue, hue, clear * 0.75), bow * mix(0.1, 0.5, clear));
  c.a = max(c.a, bow * 0.6 * clear * solid(at));
  // (Which way out is on the piece itself, however it has turned.)
  mat2 here = mat2(dFdx(now), dFdy(now));
  if (abs(determinant(here)) > 1e-6) away = mat2(dFdx(at), dFdy(at)) * inverse(here) * away;
  away /= max(length(away), 1.0);
  float gap = max(0.0, abs(far - uBow.z) - 0.17 * uBow.w), shine = uBowA * exp(-gap / 120.0);
  // (Inside the bow the edges facing out, outside it those facing in, and under it both.)
  float inward = smoothstep(-0.2, 0.2, over - 0.5);
  vec2 line2 = vec2(1.0 - solid(at + away * 4.2), 1.0 - solid(at - away * 4.2));
  vec2 glow2 = 1.0 - 0.6 * vec2(solid(at + away * 10.0), solid(at - away * 10.0)) - 0.4 * vec2(solid(at + away * 20.0), solid(at - away * 20.0));
  float line = mix(line2.x, line2.y, inward), glow = mix(glow2.x, glow2.y, inward);
  c.rgb = mix(c.rgb, hue, shine * glow * 0.6);
  c.rgb = mix(c.rgb, mix(hue, vec3(1.0), 0.3), min(1.0, shine * line * 1.2));
  c.a = max(c.a, min(1.0, shine * max(line, glow * 0.5)) * solid(at));
  return c;
}
`;

// Paint pieces ripple in the wind and shimmer in the heat: the shift is in world units, before the camera.
export const VSHIFT = `#include <begin_vertex>
  vec4 wq = modelMatrix * vec4(position, 1.0);
  float lift = clamp((wq.y + 400.0) / 800.0, 0.0, 1.0);
  transformed.x += uWind * (15.0 * sin(wq.y * 0.021 + uTime * 7.0) + 6.0 * sin(wq.y * 0.057 - uTime * 12.0) + 22.0 * lift);
  transformed.y += uWind * 4.0 * sin(wq.x * 0.03 + uTime * 9.0);
  transformed.x += uHaze * 2.2 * sin(wq.y * 0.09 + uTime * 5.0);
  transformed.y += uHaze * 1.6 * sin(wq.x * 0.07 - uTime * 4.0);
  vec3 rp = ripH(wq.xy);
  transformed.z += rp.x * (1.0 + 0.1 * uLayer) / uScaleZ;`;
// The ripple: a wave and a smaller one behind it, running out from the middle. ripH gives its height and slope at a
// point (world units). The slope leans the normal, so the light catches the wave (in object space, where z is squashed).
// The tidal fill: above a surface (world y) the paint is gone, leaving the glass, with a bright line where the
// surface meets it. The surface tips from side to side as it sloshes (uTilt, a slope) and carries slow waves (uSlosh).
// The splatter shares it: a map of when each spot of the star is wiped clean and when it is painted again, and
// thresholds (uWipe, uSpHide) run through it.
export const TIDE_HEAD = `varying vec3 vTW;
uniform float uTime;
uniform float uLayer;
uniform float uTide;
uniform float uSlosh;
uniform float uTilt;
uniform float uFloor;
uniform float uShow;
uniform float uSpHide;
uniform float uWipe;
uniform sampler2D uSpT;
uniform float uDark;
uniform vec3 uSpot;
uniform float uSpotA;
varying vec2 vSP;
`;
export const TIDE = `
if (vTW.y < uFloor) discard;
if (uSpHide < 1.5) {
  // The splatter: the map holds when (0 to 1) each spot is painted (red) and when the wipe reaches it (green). While
  // wiping (uWipe 0 to 1, uSpHide below 0) paint the wipe has passed is gone but for a faint smear at its edge;
  // then above the threshold it is still bare glass, and just below it the paint is wet, a little lighter.
  vec2 sm = texture2D(uSpT, vSP / vec2(${SW}.0, ${SH}.0)).rg;
  float rn = uWipe < 1.5 ? (sm.g < uWipe ? 2.0 : -1.0) : sm.r;
  if (uWipe < 1.5 && sm.g < uWipe && uWipe - sm.g < 0.05 && diffuseColor.a > 0.3) {
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.95, 0.97, 1.0), 0.45 + 10.0 * (uWipe - sm.g));
    if (uLayer > 0.5) discard;
  } else if (rn > uSpHide) {
    if (uLayer > 0.5) discard;
    if (diffuseColor.a > 0.3) gl_FragColor = vec4(1.0, 1.0, 1.0, 0.2);
  } else if (rn > uSpHide - 0.012 && diffuseColor.a > 0.3) {
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.92, 0.97, 1.0), 0.35);
  }
}
if (uTide < 9000.0) {
  float surf = uTide + uTilt * vTW.x + uSlosh * (20.0 * sin(vTW.x * 0.010 + uTime * 1.9) + 8.0 * sin(vTW.x * 0.026 - uTime * 1.3));
  if (vTW.y > surf) {
    if (uLayer > 0.5) discard;
    if (diffuseColor.a > 0.3) gl_FragColor = vec4(1.0, 1.0, 1.0, 0.2);
  } else if (vTW.y > surf - 3.5 && diffuseColor.a > 0.3) {
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.88, 0.96, 1.0), 0.65);
  }
}
if (uDark > 0.0) {
  // The spotlight: outside it the star is a dark shape, its clear glass (the bottom sheet) smoked; in it the paint is as it
  // is, a little warmer and brighter towards the middle.
  float sd = distance(vTW.xy, uSpot.xy) / uSpot.z;
  float lit = uSpotA * (1.0 - smoothstep(0.72, 1.0, sd));
  float dk = uDark * (1.0 - lit);
  gl_FragColor.rgb *= 1.0 + uDark * lit * vec3(0.16, 0.12, 0.02) * (1.0 - smoothstep(0.0, 1.0, sd)) * (1.0 - smoothstep(150.0, 500.0, uSpot.z));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.10, 0.13, 0.22) + vec3(0.012, 0.02, 0.05), dk);
  if (uLayer < 0.5) gl_FragColor.a = mix(gl_FragColor.a, max(gl_FragColor.a, 0.94 * smoothstep(0.0, 0.14, gl_FragColor.a)), dk);
}
if (uLayer < 0.5) gl_FragColor = frosted(gl_FragColor, vec2(vSP.x / ${SW}.0, 1.0 - vSP.y / ${SH}.0), normal.xy, 1.0);
if (gl_FragColor.a > 0.0) gl_FragColor = sunlit(rimed(gl_FragColor, vSP), vSP, vec2(vTW.x + 397.0, 378.0 - vTW.y));
gl_FragColor.a *= uShow;
`;
export const RIPFN = `
vec3 ripH(vec2 p) {
  vec2 d = p - uRipC;
  float r = max(length(d), 1.0);
  float a = (r - uRip) / 75.0, b = (r - uRip + 190.0) / 60.0;
  float h1 = 52.0 * exp(-a * a), h2 = 24.0 * exp(-b * b);
  float dh = h1 * (-2.0 * a / 75.0) + h2 * (-2.0 * b / 60.0);
  return uRipA * vec3(h1 + h2, dh * d / r);
}
`;
export const NSHIFT = `#include <beginnormal_vertex>
  {
    vec3 np = ripH((modelMatrix * vec4(position, 1.0)).xy);
    objectNormal = normalize(vec3(-np.yz, uScaleZ * objectNormal.z));
  }`;
