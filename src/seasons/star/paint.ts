// The paint the star rises through (see moves/pool.ts): a pool of it, level on the ground, swelling up round the star where it
// comes through; and the wet coat on the star, which runs off its glass and leaves the splat.
import {
    BackSide,
    BufferAttribute,
    BufferGeometry,
    DynamicDrawUsage,
    InstancedBufferAttribute,
    InstancedBufferGeometry,
    DataTexture,
    DoubleSide,
    ExtrudeGeometry,
    FrontSide,
    Group,
    LinearFilter,
    LinearMipmapLinearFilter,
    Mesh,
    MirroredRepeatWrapping,
    PlaneGeometry,
    RGBAFormat,
    ShaderMaterial,
    Shape,
    Vector2,
    Vector3,
    Vector4,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp01, easeOut, lerp, rand, smooth } from '../../lib/util.ts';
import { PIECES, SPLASH_AT, SH, SW, outline } from './pieces.ts';
import type { Picture } from './picture.ts';
import { makeSkin } from './skin.ts';

// The paint's picture, in star pixels: from U0 across and V0 down, W by H.
const U0 = -70,
    V0 = -70,
    W = 934,
    H = 1070;
/** The pool: how high it lies (star pixels up from the star's middle), how far it reaches to each side, to the front, and to the
 * back. (Seen from the camera, that is the land's oval.) */
export const POOL = { y: -488, across: 585, front: 425, back: 640 };

/** How thick the star is as it comes up: a solid (star pixels). */
export const DEEP = 78;

/** The paint: the splash, with more of the splash wherever that is bare. And, for each bit of it, how much
 * the splat covers it in the end (green), and where the star is (alpha). */
const mixPaint = (img: CanvasImageSource, { px, piece, cover }: Picture) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    g.drawImage(img, SPLASH_AT.x - U0, SPLASH_AT.y - V0, SPLASH_AT.size, SPLASH_AT.size);
    const src = g.getImageData(0, 0, W, H).data,
        out = new Uint8Array(W * H * 4),
        lum = (i: number) => (0.2126 * src[i * 4] + 0.7152 * src[i * 4 + 1] + 0.0722 * src[i * 4 + 2]) / 255,
        full = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) full[i] = lum(i) < 0.84 ? 1 : 0;
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            const i = y * W + x;
            let from = i;
            // (Shifted about until there is paint.)
            for (let n = 1; !full[from] && n < 14; n++)
                from =
                    ((((y * (n % 3 === 2 ? -1 : 1) + n * 173) % 760) + 760) % 760) * W +
                    ((x * (n % 2 ? -1 : 1) + n * 211 + 4 * W) % W);
            out.set(full[from] ? src.subarray(from * 4, from * 4 + 3) : [58, 158, 214], i * 4);
        }
    // How much of the splat there is at each spot.
    const splat = new Float32Array(W * H);
    for (let y = 0; y < SH; y++)
        for (let x = 0; x < SW; x++) {
            const i = y * SW + x;
            if (piece[i] < 0) continue;
            const l = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255,
                o = (y - V0) * W + x - U0,
                a = (cover[i] / 255) * clamp01((0.93 - l) / 0.08);
            splat[o] = a;
            // (There, its own colour exactly.)
            if (a > 0) out.set(px.subarray(i * 4, i * 4 + 3), o * 4);
        }
    const open = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) {
        open[i * 4 + 1] = Math.round(255 * splat[i]);
        out[i * 4 + 3] = 255;
    }
    // (Where the star is, for the swell of the pool round it.)
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) open[((y - V0) * W + x - U0) * 4 + 3] = cover[y * SW + x];
    return { colour: out, open };
};

const HEAD = `
uniform vec2 uSpread;
uniform float uTime, uUp, uTurn, uStir, uFade, uNow, uFlat, uDrag, uBody, uCoat, uA;
uniform sampler2D uPaint, uOpen;
varying vec2 vUV;
varying vec3 vN, vP;
const float PY = ${POOL.y}.0;
// The star is this thick (star pixels), back from its face, and turns about its middle.
const float DEEP = ${DEEP}.0;
vec3 turned(vec3 p) {
  float c = cos(uTurn), s = sin(uTurn), z = p.z + DEEP * 0.5;
  return vec3(c * p.x + s * z, p.y + uUp, c * z - s * p.x - DEEP * 0.5);
}
vec4 openAt(vec2 uv) { return texture2D(uOpen, (uv - vec2(${U0}.0, ${V0}.0)) / vec2(${W}.0, ${H}.0)); }
`;
// How the paint takes the light, for both.
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
`;
const WET = `${NOISE}
// Its colour at a slope n, thick (star pixels) there: the thickness leans the slope, so rims and runs are rounded.
// Emulsion: opaque and matt, only a broad soft sheen where it is wet.
vec3 wet(vec3 base, vec3 n, float thick) {
  vec3 eye = normalize(cameraPosition - vP);
  if (dot(n, eye) < 0.0) n = -n;
  vec3 dx = dFdx(vP), dy = dFdy(vP), r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 grad = sign(det) * (dFdx(thick) * r1 + dFdy(thick) * r2);
  float gl = length(grad), cap = 1.3 * abs(det);
  if (gl > cap) grad *= cap / gl;
  n = normalize(abs(det) * n - grad);
  vec3 key = normalize(vec3(-0.45, 0.62, 0.65));
  float lit = 0.5 + 0.5 * dot(n, key), sheen = pow(max(0.0, dot(n, normalize(key + eye))), 14.0);
  return base * (0.50 + 0.56 * lit) + 0.09 * sheen;
}
`;

const POOL_VERT = `${HEAD}
uniform float uDepth;
uniform sampler2D uSwell;
varying float vShade;
varying vec2 vPool;
// The pool at a spot (m: across, and out from the star's line, -1 to 1 and 0 to 1): it climbs the star a little all round where
// that goes through, and rings run out from there.
vec3 place(vec2 m) {
  vec3 p = vec3(m.x * ${POOL.across}.0 * uSpread.x, PY, m.y * sqrt(max(0.0, 1.0 - m.x * m.x)) * uDepth * uSpread.y);
  float c = cos(uTurn), s = sin(uTurn), z = p.z + DEEP * 0.5;
  vec2 q = vec2(c * p.x - s * z, s * p.x + c * z);
  // (How much of the star is about there: softly, so the paint swells before a level edge breaks through, and sinks after.)
  float at = 378.0 + uUp - PY;
  float there = texture2D(uSwell, (vec2(q.x + 397.0, at) - vec2(${U0}.0, ${V0}.0)) / vec2(${W}.0, ${H}.0)).r;
  // (It clings all round, dragged up thick while the star moves, a little higher here than there.)
  float off = abs(q.y) - DEEP * 0.5, out_ = 0.5 * (off + sqrt(off * off + 900.0)), high = 1.0 + 0.16 * sin(q.x * 0.014 + at * 0.008);
  float cling = there * exp(-out_ / (24.0 + 30.0 * uDrag));
  p.y += (16.0 + 62.0 * uDrag * high) * cling;
  vShade = there * exp(-out_ / 80.0);
  float d = length(vec2(max(0.0, abs(q.x) - 200.0), out_));
  // Waves roll out from it, and slap about a little, dying away at the pool's edge.
  float edge = 1.0 - smoothstep(0.68, 0.92, length(vec2(m.x, m.y * sqrt(max(0.0, 1.0 - m.x * m.x)))));
  p.y += uStir * edge * (11.0 * exp(-d / 210.0) * sin(d * 0.034 - uTime * 5.0) + 4.0 * exp(-d / 320.0) * sin(p.x * 0.017 + p.z * 0.023 + uTime * 3.1));
  return p;
}
void main() {
  vec2 m = position.xy, e = vec2(0.012, 0.0);
  vP = place(m);
  vN = cross(place(m + e.yx) - place(m - e.yx), place(m + e.xy) - place(m - e.xy)) * sign(uDepth);
  vPool = vec2(m.x, m.y * sqrt(max(0.0, 1.0 - m.x * m.x)));
  vUV = vec2(397.0, 400.0) + 0.75 * vP.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
const POOL_FRAG = `${HEAD}${WET}
uniform float uDepth;
varying float vShade;
varying vec2 vPool;
void main() {
  if (uA <= 0.0) discard;
  vec2 o = vec2(vPool.x, vPool.y * sign(uDepth));
  // Its edge is smooth, in soft lobes. (Seen so low, any notch bunches up at the two ends and looks like a chipped slab: so it
  // curves outwards all the way round, and runs straight front to back at the ends, where the two halves meet.)
  float r = length(o);
  vec2 way = o / max(r, 1e-3);
  float an = atan(way.y, way.x), film = 0.90 + 0.025 * cos(3.0 * an) + 0.012 * cos(4.0 * an) + way.y * way.y * way.y * (0.03 + 0.06 * way.x) - r;
  float w = fwidth(film) + 1e-5, a = smoothstep(-0.7 * w, 0.7 * w, film);
  if (a < 0.02) discard;
  // (Its colours run into one another, slowly swirling.)
  vec2 p = vUV * 0.006, q = vec2(vn(p + uTime * 0.05), vn(p + 17.0 - uTime * 0.04));
  vec2 swirl = vUV + 260.0 * (q - 0.5) + 90.0 * (vec2(vn(p * 3.0 + q * 3.0), vn(p * 3.0 + 31.0 + q * 3.0)) - 0.5);
  vec3 base = texture2D(uPaint, (swirl * 0.8 - vec2(${U0}.0, ${V0}.0)) / vec2(${W}.0, ${H}.0), 2.0).rgb;
  // (No rim to it: it lies flat on the ground, and only its waves catch the light. A little darker by the star.)
  gl_FragColor = vec4(wet(base, normalize(vN), 0.0) * (1.0 - 0.28 * vShade), a * (1.0 - uFade));
}`;

const COAT_VERT = `${HEAD}
void main() {
  vUV = vec2(position.x + 397.0, 378.0 - position.y);
  vP = turned(vec3(position.xy, 1.5));
  vN = vec3(sin(uTurn), 0.0, cos(uTurn));
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
// The splat, just as strong as it will be; at the last, dry, it gives way to the star's own.
const COAT_FRAG = `${HEAD}${WET}
void main() {
  if (uA <= 0.0 || vP.y < PY) discard;
  vec4 o = openAt(vUV);
  float a = o.g * uCoat;
  if (a < 0.01) discard;
  vec3 base = texture2D(uPaint, (vUV - vec2(${U0}.0, ${V0}.0)) / vec2(${W}.0, ${H}.0)).rgb;
  // (Flat: raised edges would pick out every speck in its palest parts.)
  gl_FragColor = vec4(mix(wet(base, normalize(vN), 0.0), base, uFlat), a);
}`;

// The solid star behind the coat, its sides and back: clear glass.
const BODY_VERT = `${HEAD}
varying float vBack;
void main() {
  vP = turned(position);
  vN = turned(normal) - turned(vec3(0.0));
  vBack = position.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
const BODY_FRAG = `${HEAD}
varying float vBack;
void main() {
  if (uA * uBody <= 0.0 || vP.y < PY) discard;
  // (Its face is the star's own glass.)
  if (vBack > -0.5) discard;
  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vP))), 3.0);
  float glass = (0.10 + 0.22 * rim) * uBody;
  if (glass < 0.01) discard;
  gl_FragColor = vec4(vec3(1.0), glass * smoothstep(0.0, 0.15, uBody));
}`;

// The skin of wet paint, all over the star (its shape: skin.ts): a soft coat as it comes out of the pool, rounding the star's
// edges; it thins, sagging to the undersides, and from the top down it parts into runs, which trail away down the glass; it is
// gone from above each place that drips only once the last drop has fallen from there.
// How long the last runs take to drain into the last drops (seconds).
const RUN_OUT = 1.5;
// The lanes the runs go down: how wide, how many, and the number of the one at the star's middle.
const LANE = 23,
    LANES = 44,
    LANE0 = 23;
// How many drops slide down the sides of the top point; and each side of that: from its top corner to its foot.
const SLIDES = 4;
const POINT = { top: 378, right: { x0: 51.7, x1: 121.7, foot: 163 }, left: { x0: -52.3, x1: -160.7, foot: 44.3 } };
const SKIN = `
uniform vec3 uRise;
// The lanes the runs go down: how far off the middle of its lane each is, how far it trails up, and how wide it is (0 to 1).
uniform vec3 uLanes[${LANES}];
// The drops sliding down the sides of the top point: which side (and, over 1, how its run wavers), how deep, how high, how big.
uniform vec4 uSlides[${SLIDES}];
// (Centroid: at the edge of a side seen edge on, they would be read from far outside it.)
centroid varying vec3 vS;
centroid varying vec3 vEnds;
varying float vDown, vAcross, vBare, vSide, vWay, vCut;
// How long a height on the star has been out of the pool (seconds).
float outFor(float y) {
  float k = clamp(1.0 - (PY - y) / uRise.z, 0.0, 1.0);
  return uNow - mix(uRise.x, uRise.y, 0.5 - sin(asin(1.0 - 2.0 * k) / 3.0));
}
// How far above the top of the whole coat a spot is (star pixels; below 0: in it); ends: how low the star goes under there,
// when the coat is down to that, and how that slopes: only runs are left, which drain into its last drops. (Whatever has only just come out is covered.)
float aboveCoat(vec3 s, vec3 ends) {
  float up = s.y - ends.x, wave = 36.0 * smoothstep(0.0, 130.0, up) * (vn(vec2(s.x * 0.03, 4.0)) - 0.5);
  return min(up + 48.0 * min(0.0, uNow - ends.y), (outFor(s.y) - 0.9) * 120.0) - wave;
}
// How thick the coat is there, thinning away to its top; down: how much that side faces down (0 to 1).
float coatAt(vec3 s, float above, float down) {
  float lumps = 0.7 + 0.6 * vn(vec2(s.x * 0.026 + s.z * 0.026, s.y * 0.017 + uNow * 0.9));
  float h = mix(10.0, 3.0, smoothstep(0.0, 2.6, outFor(s.y))) * lumps * (1.0 + 0.8 * down);
  return h * smoothstep(20.0, -110.0, above);
}
// The drops down the sides of the top point: how far in from the edge of one a spot is (as runsAt), and how thick it is there.
vec2 slidesAt(vec3 s, float side, float cut) {
  vec2 most = vec2(-20.0, 0.0);
  float down = ${POINT.top}.0 - s.y, wall = side > 0.0 ? ${POINT.right.x0} + down * 0.3256 : ${POINT.left.x0} - down * 0.3249;
  float lip = smoothstep(0.3, 0.8, abs(side));
  if (lip <= 0.0 || abs(s.x - wall) > 5.0) return most;
  for (int k = 0; k < ${SLIDES}; k++) {
    vec4 d = uSlides[k];
    if (d.w <= 0.0 || d.x * side < 0.0) continue;
    // (Just where its run is.)
    float dz = s.z - d.y - 2.2 * sin(s.y * 0.025 + (abs(d.x) - 1.0) * 40.0), dy = s.y - d.z;
    float far = length(vec2(dz, dy * (dy > 0.0 ? 0.5 : 0.95))) / d.w;
    float tail = dy > 0.0 ? 0.45 * d.w * clamp(1.0 - dy / (d.w * 10.0), 0.0, 1.0) : 0.0;
    float q = max(0.0, 1.0 - far * far), w = max(0.0, 1.0 - dz * dz / max(0.01, tail * tail));
    most.x = max(most.x, max(d.w * (1.0 - far), tail - abs(dz)));
    most.y = max(most.y, max(0.9 * d.w * pow(q, 0.7), tail * sqrt(w)));
  }
  // (It rounds over the lip at the foot; and in the narrow cut beside the next piece there is less room for it.)
  return vec2(mix(-20.0, most.x, lip), most.y * lip * (1.0 - 0.45 * cut));
}
// How far in from the edge of the paint a spot is (star pixels; below 0: none there), c across. At its top the coat parts into
// runs, side by side: each narrows to a thread further up, and is drawn down after the rest; and drops slide down them.
float runsAt(float c, float y, float above, vec3 ends) {
  float most = -20.0, i = floor(c / ${LANE}.0), late = max(0.0, uNow - ends.y) / ${RUN_OUT};
  for (int k = -1; k < 2; k++) {
    float lane = i + float(k);
    vec3 way = uLanes[clamp(int(lane) + ${LANE0}, 0, ${LANES - 1})];
    float off = abs(c - (lane + 0.5) * ${LANE}.0 - way.x - 2.2 * sin(y * 0.025 + way.z * 40.0) * smoothstep(0.0, 60.0, y - ends.x));
    float a = max(0.0, above) / (way.y * (1.0 + vSide)) + late;
    // (Under the star, and at its lower edges, it stays wet to the last.)
    a = mix(a, a * a * a, vDown);
    float wide = mix(2.0 + 1.8 * way.z, 19.0, pow(clamp(1.0 - a / 0.6, 0.0, 1.0), 3.2)) - 2.5 * smoothstep(0.75, 1.0, a) - 20.0 * max(0.0, a - 1.0);
    most = max(most, wide - off);
    // (A drop, its tail drawn out behind it. All that slide down were on the star early on, and get to its foot in time to drip.)
    float pace = 120.0 + 60.0 * way.z, at = y + pace * uNow, cell = floor(at / 210.0), size = hash(vec2(lane, cell));
    float rest = (cell + 0.25 + 0.2 * size) * 210.0, dy = at - rest, R = 4.0 + 4.0 * size;
    // (Down its sides, see slidesAt.)
    if (vSide < 0.5 && way.y > 60.0 && size > 0.3 && rest - pace * 4.6 < 378.0 && (rest - ends.x) / pace < ends.y + 0.5 * ${RUN_OUT}) {
      float drop = R - length(vec2(off, dy * (dy > 0.0 ? 0.45 : 0.9)));
      float tail = dy > 0.0 ? 0.42 * R * (1.0 - dy / (70.0 + 50.0 * size)) - off : -20.0;
      most = max(most, max(drop, tail));
    }
  }
  // What has run down gathers along a sloping lower edge, and flows on down that, in beads.
  float slope = smoothstep(0.12, 0.35, abs(ends.z)), flow = c + sign(ends.z) * 75.0 * uNow;
  float bead = 3.5 + 7.0 * vn(vec2(flow * 0.055, 21.0));
  float edge = bead * slope * (1.0 - late * late * late) - max(0.0, y - ends.x) / sqrt(1.0 + ends.z * ends.z);
  return max(most, late < 1.0 && slope > 0.0 ? edge : -20.0);
}
`;
const SKIN_VERT = `${HEAD}${NOISE}${SKIN}
attribute vec2 aOver;
attribute vec3 aEnds;
attribute float aAcross;
void main() {
  vS = position;
  vEnds = aEnds;
  vDown = max(0.0, -normal.y);
  vAcross = aAcross;
  vSide = abs(normal.x);
  vWay = normal.x;
  vCut = min(1.0, length(aOver));
  // (No runs on the walls of the cuts between the pieces, nor on what faces up: seen edge on, only dashes.)
  vBare = max(length(aOver) * (1.0 - abs(normal.z)), normal.y);
  float h = coatAt(position, aboveCoat(position, aEnds), vDown);
  // (Thick, it reaches over the gaps to the next piece.)
  vec3 p = position + normal * (h + slidesAt(position, normal.x, min(1.0, length(aOver))).y + 2.0) + vec3(aOver * 6.5 * smoothstep(3.0, 7.0, h), 0.0);
  vP = turned(p);
  vN = turned(normal) - turned(vec3(0.0));
  // (The picture folds back over the edges onto the sides.)
  vUV = vec2(position.x + 397.0, 378.0 - position.y) - (7.0 - position.z) * vec2(normal.x, -normal.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
const SKIN_FRAG = `${HEAD}${WET}${SKIN}
void main() {
  if (uA <= 0.0 || vP.y < PY) discard;
  // (A side seen edge on has no more of a soft edge than the rest.)
  float above = aboveCoat(vS, vEnds), film = runsAt(vAcross, vS.y, above, vEnds), w = min(fwidth(film), 3.0) + 1e-5, a = smoothstep(-0.7 * w, 0.7 * w, film);
  // (Not where runs down a side are seen edge on: only dashes.)
  a *= 1.0 - smoothstep(0.2, 0.5, vBare) * smoothstep(-25.0, 0.0, above);
  a *= mix(1.0, smoothstep(mix(0.08, 0.04, vSide), mix(0.3, 0.14, vSide), abs(dot(normalize(vN), normalize(cameraPosition - vP)))), smoothstep(-20.0, 10.0, above));
  vec2 slide = slidesAt(vS, vWay, vCut);
  a = max(a, smoothstep(-0.7, 0.7, slide.x));
  if (a < 0.02) discard;
  // (Rounded across each run.)
  float q = clamp(film / 6.0, 0.0, 1.0), h = coatAt(vS, above, vDown) + (4.5 + 3.5 * vSide) * sqrt(q * (2.0 - q)) + slide.y;
  // (Smeared down the star; where the coat is thin over the splat, that shows through; the runs are wet paint.)
  float own = smoothstep(0.2, 0.8, openAt(vUV).g) * (1.0 - smoothstep(6.0, 12.0, h)) * (1.0 - 0.85 * smoothstep(-40.0, 10.0, above));
  vec2 at = vec2(vUV.x + 14.0 * (vn(vec2(vUV.x * 0.03, vUV.y * 0.012)) - 0.5), vUV.y * 0.16 + 300.0 - 18.0 * outFor(vS.y));
  vec2 size = vec2(${W}.0, ${H}.0), from = vec2(${U0}.0, ${V0}.0);
  vec3 base = mix(texture2D(uPaint, (at - from) / size, 2.5).rgb, texture2D(uPaint, (vUV - from) / size).rgb, own);
  gl_FragColor = vec4(wet(base, normalize(vN), h), a);
}`;

// A strand of paint: a rope from top to foot (aTop, aFoot), always facing us and shaded round; aR: its radius midway, how much
// it flares where it hangs from, and at its foot, and the bead at its end (0: none, it stands on the pool).
const STRAND_VERT = `${HEAD}
attribute vec3 aTop, aFoot;
attribute vec4 aR;
// Where in the picture its colour is from: how far across, and how much further down.
attribute vec2 aU;
varying float vE, vLong;
float wide(float t, float len) {
  float up = (1.0 - t) * len, down = t * len, R = aR.w;
  float r = aR.x + aR.y * exp(-down / 13.0) + aR.z * exp(-up / 11.0);
  if (R > 0.0) {
    // (Drawn out above, round below.)
    float y = up - R, bead = sqrt(max(0.0, R * R - y * y));
    if (y > 0.0) bead = R * exp(-y * y / (R * R * 1.6));
    r = up < R ? bead : max(r, bead);
  }
  return r;
}
void main() {
  float len = max(0.01, distance(aTop, aFoot)), t = position.y;
  if (aR.w > 0.0) t = 1.0 - pow(1.0 - t, 1.8);
  float r = wide(t, len);
  vec3 p = mix(aTop, aFoot, t);
  vP = p + vec3(position.x * r, 0.0, 0.0);
  vE = position.x;
  float slope = (wide(min(1.0, t + 0.02), len) - wide(max(0.0, t - 0.02), len)) / (0.04 * len);
  vN = vec3(0.0, clamp(slope, -1.5, 1.5), 0.0);
  vUV = vec2(aU.x + position.x * r, aU.y);
  vLong = p.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
const STRAND_FRAG = `${HEAD}${WET}
varying float vE, vLong;
void main() {
  if (uA <= 0.0) discard;
  float w = fwidth(vE), a = smoothstep(1.0, 1.0 - 1.5 * w, abs(vE)) * smoothstep(-3.0, 3.0, vP.y - PY);
  if (a < 0.02) discard;
  vec3 n = normalize(vec3(vE, vN.y, sqrt(max(0.02, 1.0 - vE * vE))));
  vec2 at = vec2(vUV.x, (vLong - uUp) * -0.10 + 300.0 + vUV.y);
  vec3 base = texture2D(uPaint, (at - vec2(${U0}.0, ${V0}.0)) / vec2(${W}.0, ${H}.0), 2.5).rgb;
  gl_FragColor = vec4(wet(base, n, 0.0), a);
}`;

// The star's shape, softened (red), a cell every so many star pixels.
const SOFT = 8;
const soften = ({ cover }: Picture) => {
    const w = Math.ceil(W / SOFT),
        h = Math.ceil(H / SOFT);
    let a = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const sx = Math.round((x + 0.5) * SOFT + U0),
                sy = Math.round((y + 0.5) * SOFT + V0);
            if (sx >= 0 && sy >= 0 && sx < SW && sy < SH) a[y * w + x] = cover[sy * SW + sx] / 255;
        }
    // (Averaged with its neighbours, three times over, each way: more up and down, the way it comes up.)
    const blur = (step: number, r: number, at: (i: number) => number, len: number) => {
        a = a.map((_, i) => {
            let sum = 0;
            for (let k = -r; k <= r; k++) if (at(i) + k >= 0 && at(i) + k < len) sum += a[i + k * step];
            return sum / (2 * r + 1);
        });
    };
    for (let n = 0; n < 3; n++) {
        blur(1, 4, (i) => i % w, w);
        blur(w, 6, (i) => Math.floor(i / w), h);
    }
    const data = new Uint8Array(w * h * 4);
    a.forEach((v, i) => {
        data[i * 4] = Math.round(255 * v);
    });
    return new DataTexture(data, w, h, RGBAFormat);
};

// A splat where a drip has landed on the ground: at aAt (across, and to the front), when, and how big; aU: where its colour is
// from. It spreads from the middle in a moment, a blot with a few specks round it.
const SPLAT_VERT = `${HEAD}
attribute vec4 aAt;
attribute float aU;
varying vec2 vQ;
varying vec4 vAt;
void main() {
  vQ = position.xy * 1.9;
  vAt = aAt;
  vP = vec3(aAt.x + vQ.x * aAt.w, PY - 1.0, aAt.y + vQ.y * aAt.w);
  vN = vec3(0.0, 1.0, 0.0);
  vUV = vec2(aU, 300.0) + vQ * aAt.w * 0.6;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
const SPLAT_FRAG = `${HEAD}${WET}
varying vec2 vQ;
varying vec4 vAt;
void main() {
  float age = uNow - vAt.z;
  if (uA <= 0.0 || age <= 0.0) discard;
  float r = length(vQ), grown = 1.0 - exp(-age * 9.0);
  vec2 way = vQ / max(r, 1e-3), own = vAt.xy * 0.37;
  float film = (0.62 + 0.55 * vn(way * 1.9 + own)) * grown - r;
  for (int i = 0; i < 4; i++) {
    float k = float(i), an = 1.57 * k + 1.4 * hash(own + k);
    film = max(film, (0.07 + 0.11 * hash(own + k + 9.0)) * grown - distance(vQ, vec2(cos(an), sin(an)) * (1.25 + 0.4 * hash(own + k + 5.0)) * grown));
  }
  float w = fwidth(film) + 1e-5, a = smoothstep(-0.7 * w, 0.7 * w, film) * (1.0 - uFade);
  if (a < 0.01) discard;
  vec3 base = texture2D(uPaint, (vUV - vec2(${U0}.0, ${V0}.0)) / vec2(${W}.0, ${H}.0), 2.5).rgb;
  gl_FragColor = vec4(wet(base, vN, 3.0 * sqrt(clamp(film / 0.3, 0.0, 1.0))), a);
}`;
// The splash as it lands: a few specks thrown up and out (aFly: which way, and how fast up; how big), falling back.
const SPECK_VERT = `${HEAD}
attribute vec4 aAt, aFly;
attribute float aU;
varying vec2 vQ;
void main() {
  float age = uNow - aAt.z;
  vec3 p = vec3(aAt.x + aFly.x * age, PY + 1.0 + aFly.z * age - 310.0 * age * age, aAt.y + aFly.y * age);
  float size = age > 0.0 && p.y > PY ? aFly.w : 0.0;
  vQ = position.xy;
  vP = p + vec3(vQ * size, 0.0);
  vN = vec3(0.0, 0.0, 1.0);
  vUV = vec2(aU, 300.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
const SPECK_FRAG = `${HEAD}${WET}
varying vec2 vQ;
void main() {
  float r = length(vQ), w = fwidth(r), a = smoothstep(1.0, 1.0 - 1.5 * w, r);
  if (uA <= 0.0 || a < 0.02) discard;
  vec3 base = texture2D(uPaint, (vUV - vec2(${U0}.0, ${V0}.0)) / vec2(${W}.0, ${H}.0), 2.5).rgb;
  gl_FragColor = vec4(wet(base, vec3(vQ, sqrt(max(0.02, 1.0 - r * r))), 0.0), a);
}`;

/** Where strands hang from (star pixels): the star's undersides, at the foot of each run down its front, and of some down its
 * back; and the way on from there, down the slope of that edge, that a drop takes before it falls. */
const undersides = ({ cover }: Picture, lanes: Vector3[]) => {
    const on = (x: number, y: number) => x >= 0 && x < SW && y >= 0 && y < SH && cover[y * SW + x] > 127,
        spots: { front: boolean; way: [x: number, y: number][] }[] = [];
    [true, false].forEach((front) =>
        lanes.forEach(({ x: off, y: long }, i) => {
            if (long < 60 || (!front && i % 2)) return;
            const x = Math.round((i - LANE0 + 0.5) * LANE + off + (front ? 0 : DEEP) + 397);
            if (x < 4 || x > SW - 4) return;
            for (let y = 200; y < SH; y++) {
                if (!on(x, y) || on(x, y + 1)) continue;
                // (Not into the narrow cuts between the pieces.)
                let clear = true;
                for (let d = 2; d < 46; d += 4) clear &&= !on(x, y + d) && !(on(x - 16, y + d) && on(x + 16, y + d));
                if (!clear) continue;
                const foot = (x: number, y: number) => {
                    for (let d = 8; d > 0; d--) if (on(x, y + d) && !on(x, y + d + 1)) return y + d;
                    return null;
                };
                const way: [number, number][] = [[x, y]],
                    to = foot(x + 4, y) !== null ? 4 : -4,
                    most = rand(6, 20);
                for (let n = 0; n < most; n++) {
                    const [a, b] = way[way.length - 1],
                        next = foot(a + to, b);
                    if (next === null) break;
                    way.push([a + to, next]);
                }
                spots.push({ front, way });
            }
        }),
    );
    return spots;
};

/** The pool and the coat, on their own group (in the star's scene, not moving with the star). */
export const makePaint = (picture: Picture, U: { uTime: { value: number } }) => {
    const u = {
        uTime: U.uTime,
        // How far up the star is (0: risen, below 0: not yet), turned (radians).
        uUp: { value: 0 },
        uTurn: { value: 0 },
        // When the star comes up (seconds), when it is up, and how far down it starts (star pixels, below 0).
        uRise: { value: new Vector3(0, 1, -1) },
        uSlides: { value: Array.from({ length: SLIDES }, () => new Vector4()) },
        uLanes: {
            value: Array.from(
                { length: LANES },
                () =>
                    // (Some have hardly a run, and nothing drips from those.)
                    new Vector3(rand(-6, 6), Math.random() < 0.3 ? 30 : rand(90, 300), Math.random()),
            ),
        },
        // The pool: how stirred it is, how far it has spread (across, and front to back: 0 to 1).
        uStir: { value: 0 },
        uSpread: { value: new Vector2(1, 1) },
        // How far it, and the splats round it, have faded (0 to 1); and the time in the move (seconds).
        uFade: { value: 0 },
        uNow: { value: 0 },
        // How hard the star drags it up as it goes through (0 to 1).
        uDrag: { value: 0 },
        // How dry the coat is: from wet and lit to the star's own flat colours (0 to 1).
        uFlat: { value: 0 },
        // How solid the star's glass is (0: only its face).
        uBody: { value: 1 },
        // How much of the coat is left to see (0 to 1): at the last the star's own paint takes over from it.
        uCoat: { value: 1 },
        uA: { value: 0 },
        uPaint: { value: null as DataTexture | null },
        uOpen: { value: null as DataTexture | null },
        uSwell: { value: null as DataTexture | null },
    };
    const group = new Group(),
        add = (geo: BufferGeometry, vertexShader: string, fragmentShader: string, order: number, depth = 1) => {
            const mesh = new Mesh(
                geo,
                new ShaderMaterial({
                    uniforms: { ...u, uDepth: { value: depth } },
                    vertexShader,
                    fragmentShader,
                    transparent: true,
                    side: DoubleSide,
                    forceSinglePass: true,
                }),
            );
            mesh.frustumCulled = false;
            mesh.renderOrder = order;
            group.add(mesh);
            return mesh;
        };
    // The pool's grid, for a half of it: closer together at the star.
    const NX = 150,
        NY = 80,
        pos = new Float32Array((NX + 1) * (NY + 1) * 3),
        idx: number[] = [];
    for (let j = 0; j <= NY; j++)
        for (let i = 0; i <= NX; i++) {
            const a = j * (NX + 1) + i,
                b = a + NX + 1;
            pos[a * 3] = (i / NX) * 2 - 1;
            pos[a * 3 + 1] = (j / NY) ** 1.25;
            if (i < NX && j < NY) idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
    const half = new BufferGeometry();
    half.setAttribute('position', new BufferAttribute(pos, 3));
    half.setIndex(idx);
    // The coat reaches below the star, down to the pool, for what drips.
    const flat = new PlaneGeometry(SW + 20, SH + 130).translate(0, -55, 0);
    add(half, POOL_VERT, POOL_FRAG, -10, -POOL.back);
    const coat = add(flat, COAT_VERT, COAT_FRAG, 10);
    // (Its far walls first, seen through the star's own glass; its near ones after that and the coat.)
    const solid = mergeGeometries(
            PIECES.map(
                ([d]) =>
                    new ExtrudeGeometry(new Shape(outline(d).map(([x, y]) => new Vector2(x - 397, 378 - y))), {
                        depth: DEEP,
                        bevelEnabled: false,
                    }),
            ),
        ).translate(0, 0, -DEEP),
        body = [add(solid, BODY_VERT, BODY_FRAG, -6), add(solid, BODY_VERT, BODY_FRAG, 20)];
    body[0].material.side = BackSide;
    body[1].material.side = FrontSide;
    // (Its far side first, too.)
    const skin = [
        add(new BufferGeometry(), SKIN_VERT, SKIN_FRAG, -5),
        add(new BufferGeometry(), SKIN_VERT, SKIN_FRAG, 21),
    ];
    skin[0].material.side = BackSide;
    skin[1].material.side = FrontSide;
    add(half, POOL_VERT, POOL_FRAG, 61, POOL.front);
    // The strands, two ropes each: what hangs from the star, and what has parted from it (the stub on the pool, then the drop).
    // The drops that slide down the two sides of the top point, two to a side, each down one of the runs there: when it sets off
    // (seconds after the point comes up), how fast it goes (star pixels a second, down), and how big it is.
    const slides = [POINT.right, POINT.left].flatMap((wall) => {
        const mid = (wall.x0 + wall.x1) / 2;
        return u.uLanes.value
            .flatMap((lane, i) => {
                const z = (i - LANE0 + 0.5) * LANE + lane.x - mid;
                return z > -10 || z < -DEEP + 10 ? [] : [{ wall, z, lane }];
            })
            .slice(-SLIDES / 2)
            .map((run, i) => {
                // (There is always a run for it.)
                run.lane.y = Math.max(run.lane.y, 240);
                return { ...run, after: rand(1.2, 1.6) + i * rand(0.5, 1), pace: rand(105, 135), R: rand(7, 9) };
            });
    });
    // The cut below the foot of each side (star pixels): what drips from there falls just that far, onto the piece below.
    const GAP = 11.5;
    const spots = undersides(picture, u.uLanes.value).map(({ front, way }, i) => ({
            x: way[0][0] - 397,
            y: 378 - way[0][1],
            z: (front ? 1 : -1) * (DEEP / 2 - rand(3, 8)),
            way: way.map(([x, y]) => [x - 397, 378 - y]),
            life: rand(0.55, 1.5),
            R: rand(3.6, 7.5),
            drip: rand(0.35, 1.8),
            // How far to the front or back its drops drift as they fall, so they don't all land in a line.
            drift: (i % 2 ? 1 : -1) * rand(15, 120),
            blot: rand(2.2, 4.2),
            // How many fall from here, how often after the first, and when the last one does.
            drops: 1,
            every: 1,
            done: 0,
            late: rand(-0.35, 0.3),
        })),
        count = spots.length * 2 + slides.length,
        rope = new InstancedBufferGeometry(),
        SEG = 28,
        ends: number[] = [],
        faces: number[] = [];
    for (let i = 0; i <= SEG; i++) {
        ends.push(-1, i / SEG, 0, 1, i / SEG, 0);
        if (i < SEG) faces.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
    }
    rope.setAttribute('position', new BufferAttribute(new Float32Array(ends), 3));
    rope.setIndex(faces);
    rope.instanceCount = count;
    const each = (size: number) => {
        const a = new InstancedBufferAttribute(new Float32Array(count * size), size);
        a.setUsage(DynamicDrawUsage);
        return a;
    };
    const tops = each(3),
        feet = each(3),
        radii = each(4),
        across = each(2);
    rope.setAttribute('aTop', tops);
    rope.setAttribute('aFoot', feet);
    rope.setAttribute('aR', radii);
    rope.setAttribute('aU', across);
    spots.forEach((p, i) => {
        across.setXY(2 * i, p.x + 397, 0);
        across.setXY(2 * i + 1, p.x + 397, 0);
    });
    // (The colour of the run each goes down: the picture folds back onto the sides there.)
    slides.forEach(({ wall, z }, i) =>
        across.setXY(spots.length * 2 + i, wall.x1 + 397 - (7 - z) * 0.95 * Math.sign(wall.x1), 0),
    );
    const strands = add(rope, STRAND_VERT, STRAND_FRAG, 62);
    // Its thread, from where it hangs: thin midway, by how far it is through its life, then parted.
    const hide = (i: number) => radii.setXYZW(i, 0, 0, 0, 0);
    // The drops a strand lets fall, each a little smaller, but the last, of all that is left: how big the nth is, how far it hangs down first (from so high above
    // the pool), and how long after the strand parted it falls.
    type Spot = (typeof spots)[number];
    const size = (p: Spot, n: number) => p.R * 0.95 * (n > 0 && n === p.drops - 1 ? 1.15 : 0.86 ** n),
        far = (p: Spot, n: number, h: number) => Math.min(h, size(p, n) * 8.6),
        falls = (p: Spot, n: number) => 0.55 + p.drip + n * p.every,
        FALL = 620,
        // Where a drop is, so far (0 to 1) along its way down the edge.
        along = (p: Spot, k: number) => {
            const at = clamp01(k) * (p.way.length - 1),
                i = Math.min(p.way.length - 1, Math.floor(at)),
                [a, b] = [p.way[i], p.way[Math.min(p.way.length - 1, i + 1)]];
            return [lerp(a[0], b[0], at - i), lerp(a[1], b[1], at - i)];
        };
    /** Hangs the strands as they are at s seconds: given when a height (star pixels) came out of the pool, and how the star is
     * at a time (how far up, and turned). */
    const hang = (s: number, cameUp: (y: number) => number, up: number, turn: (s: number) => number): void => {
        const c = Math.cos(turn(s)),
            n = Math.sin(turn(s));
        spots.forEach((p, i) => {
            const hung = 2 * i,
                fell = hung + 1,
                since = s - cameUp(p.y),
                y = p.y + up + 1,
                h = y - POOL.y;
            hide(hung);
            hide(fell);
            if (since <= 0 || h <= 0) return;
            const x = c * p.x + n * p.z,
                z = c * p.z - n * p.x - DEEP / 2,
                // (Its foot stays about where it came out, drawn in after the star.)
                then = turn(cameUp(p.y)),
                fx = lerp(Math.cos(then) * p.x + Math.sin(then) * p.z, x, 0.8),
                fz = lerp(Math.cos(then) * p.z - Math.sin(then) * p.x - DEEP / 2, z, 0.8),
                parted = since - p.life;
            tops.setXYZ(hung, x, y, z);
            if (parted < 0) {
                const k = since / p.life;
                feet.setXYZ(hung, fx, POOL.y, fz);
                radii.setXYZW(hung, p.R * (0.12 + 0.95 * (1 - k) ** 1.4), p.R * 0.9, p.R * (2.2 - k), 0);
                return;
            }
            // Parted, a third of the way up: the stub sinks back; the rest draws up into a bead, which swells, sags and falls.
            // Then another gathers there, and so on, each a little smaller.
            // (Once its last has fallen, no more begin.)
            const fallen =
                    parted < falls(p, 0) ? 0 : Math.min(p.drops, 1 + Math.floor((parted - falls(p, 0)) / p.every)),
                thread = p.R * 0.14;
            // (Since the last fell, or it parted; and since this one began to gather.)
            const off = parted - falls(p, fallen - 1),
                gathers = fallen ? off - 0.4 : parted,
                sag = clamp01((gathers - 0.55) / (fallen ? p.every - 0.95 : p.drip)),
                R = size(p, fallen);
            // (It slides on down the edge as it swells, and falls from the end of its way.)
            const placed = (k: number) => {
                const [a, b] = along(p, k),
                    y = b + up + 1;
                return { x: c * a + n * p.z, y, z: c * p.z - n * a - DEEP / 2, h: y - POOL.y };
            };
            const end = placed(1);
            if (fallen < p.drops && (!fallen || gathers > 0)) {
                const { x, y, z, h } = placed(smooth(gathers / (fallen ? p.every - 0.4 : falls(p, 0)))),
                    begun = fallen ? easeOut(gathers / 0.5) : 1,
                    drawn = fallen ? 0 : h * 0.66,
                    reach = lerp(lerp(drawn, R * 3.4, easeOut(gathers / 0.55)), far(p, fallen, h), sag ** 2.2);
                tops.setXYZ(hung, x, y, z);
                feet.setXYZ(hung, x, y - reach, z);
                radii.setXYZW(
                    hung,
                    lerp(p.R * 0.3, thread, sag) * begun,
                    p.R * 0.8 * begun,
                    0,
                    R * (fallen ? easeOut(gathers / 0.8) : lerp(0.47, 1, easeOut(gathers / 0.7))),
                );
            } else {
                // (The thread springs back up to it.)
                const back = Math.exp(-off * 9);
                tops.setXYZ(hung, end.x, end.y, end.z);
                feet.setXYZ(hung, end.x, end.y - far(p, fallen - 1, end.h) * back - 1, end.z);
                radii.setXYZW(hung, thread * back, p.R * 0.8 * back, 0, 0);
            }
            if (!fallen) {
                const stub = h * 0.34 * Math.exp(-parted * 7);
                if (stub > 2) {
                    tops.setXYZ(fell, fx, POOL.y + stub, fz);
                    feet.setXYZ(fell, fx, POOL.y, fz);
                    radii.setXYZW(fell, 0, 0, p.R * 1.3, 0);
                }
                return;
            }
            const bead = size(p, fallen - 1),
                at = end.y - far(p, fallen - 1, end.h) + bead - FALL * off * off,
                stretch = bead * (2 + 1.6 * Math.exp(-off * 5));
            if (at > POOL.y - 14) {
                const down =
                    end.z +
                    p.drift * Math.min(1, off / Math.sqrt(Math.max(1, end.h - far(p, fallen - 1, end.h)) / FALL)) ** 2;
                tops.setXYZ(fell, end.x, at + stretch, down);
                feet.setXYZ(fell, end.x, at - bead, down);
                radii.setXYZW(fell, 0, 0, 0, bead);
            }
        });
        slides.forEach(({ wall, z, lane, after, pace, R }, i) => {
            const j = spots.length * 2 + i,
                t = s - cameUp(POINT.top) - after,
                y = Math.max(wall.foot, POINT.top - 6 - pace * t - 5 * Math.sin(t * 3 + i)),
                // (Since it got to the foot: it gathers there, reaches down over the cut, lets go, and sinks into what is below.)
                t1 = t - (POINT.top - 6 - wall.foot) / pace,
                left = 1 - smooth(t1 / 0.5);
            hide(j);
            u.uSlides.value[i].set(
                Math.sign(wall.x1) * (1 + lane.z),
                z,
                y,
                t > 0 && y + up > POOL.y ? R * easeOut(t / 0.6) * left : 0,
            );
            if (t1 <= 0 || t1 > 1.1) return;
            // (Its colour there: just as the skin's, see SKIN_FRAG.)
            across.setY(j, 60.5 - 0.06 * wall.foot - 18 * (s - cameUp(wall.foot)));
            // (From just under the corner: a bead, which swells, reaches across the cut on a thread, and goes in behind the face below.)
            const b = z + DEEP / 2,
                a = wall.x1 - 2 * Math.sign(wall.x1),
                r = 0.55 * R * easeOut(t1 / 0.45),
                foot = wall.foot + up;
            tops.setXYZ(j, c * a + n * b, foot + 3, c * b - n * a - DEEP / 2);
            feet.setXYZ(
                j,
                c * a + n * b,
                foot - lerp(r, GAP + 2.6 * r, clamp01((t1 - 0.35) / 0.5) ** 2),
                c * b - n * a - DEEP / 2,
            );
            radii.setXYZW(j, 0.3 * r * (1 - smooth((t1 - 0.6) / 0.5)), 0, 0, t1 < 0.9 ? r : 0);
        });
        across.needsUpdate = tops.needsUpdate = feet.needsUpdate = radii.needsUpdate = true;
    };
    // Where and when each drop lands, worked out beforehand: all splash, and those that miss the pool leave a splat.
    const quad = (attributes: Record<string, [size: number, values: number[]]>) => {
        const geo = new InstancedBufferGeometry();
        geo.setAttribute(
            'position',
            new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3),
        );
        geo.setIndex([0, 1, 2, 1, 3, 2]);
        Object.entries(attributes).forEach(([name, [n, values]]) =>
            geo.setAttribute(name, new InstancedBufferAttribute(new Float32Array(values), n)),
        );
        geo.instanceCount = attributes.aU[1].length;
        return geo;
    };
    /** Lays out the splats and splashes, as for hang; spread is how far the pool has at a time. */
    const land = (
        cameUp: (y: number) => number,
        height: (s: number) => number,
        turn: (s: number) => number,
        spread: (s: number) => [across: number, deep: number],
        last: number,
    ) => {
        const splats: number[] = [],
            splatU: number[] = [],
            specks: number[] = [],
            fly: number[] = [],
            speckU: number[] = [];
        const lands = (x: number, z: number, at: number, R: number, blot: number, from: number) => {
            const [wide, deep] = spread(at);
            if (Math.hypot(x / (POOL.across * wide), z / ((z > 0 ? POOL.front : POOL.back) * deep)) > 0.86) {
                splats.push(x, z, at, blot);
                splatU.push(from);
            }
            for (let i = 0; i < 5; i++) {
                const way = ((i + rand(0, 0.8)) / 5) * Math.PI * 2,
                    out = rand(28, 62);
                specks.push(x, z, at, 0);
                fly.push(Math.cos(way) * out, Math.sin(way) * out, rand(75, 150), R * rand(0.18, 0.36));
                speckU.push(from);
            }
        };
        spots.forEach((p) => {
            const from = cameUp(p.y) + p.life,
                [px, py] = p.way[p.way.length - 1];
            // (All near one another are done at about the same time, as the last of the paint above runs out.)
            p.done = Math.min(last, cameUp(p.y) + 4.6) + p.late;
            p.drip = Math.min(p.drip, p.done - from - 0.6);
            const left = p.done - from - falls(p, 0);
            p.drops = 1 + Math.floor(left / (p.drip + 0.95));
            if (p.drops > 1) p.every = left / (p.drops - 1);
            else p.drip += left;
            for (let n = 0; n < p.drops; n++) {
                const let_ = from + falls(p, n),
                    h = py + height(let_) + 1 - POOL.y,
                    at = let_ + Math.sqrt(Math.max(0, h - far(p, n, h)) / FALL),
                    a = turn(at),
                    x = Math.cos(a) * px + Math.sin(a) * p.z,
                    z = Math.cos(a) * p.z - Math.sin(a) * px - DEEP / 2 + p.drift,
                    R = size(p, n);
                // (Each on the last: its puddle grows.)
                lands(x, z, at, R, p.R * p.blot * (1 + 0.3 * n), p.x + 397);
            }
        });
        add(quad({ aAt: [4, splats], aU: [1, splatU] }), SPLAT_VERT, SPLAT_FRAG, -11);
        add(quad({ aAt: [4, specks], aFly: [4, fly], aU: [1, speckU] }), SPECK_VERT, SPECK_FRAG, 63);
    };
    // For the skin: how low the star goes under a spot, and when the coat there is down to that, so that the last of its runs
    // are gone with the last drop.
    const covered = (x: number, y: number) => {
        const c = Math.round(x + 397),
            r = Math.round(378 - y);
        return c >= 0 && c < SW && r >= 0 && r < SH && picture.cover[r * SW + c] > 127;
    };
    const footOf = (x: number, y: number) => {
        let foot = y;
        // (Over the narrow cuts between the pieces, however steep.)
        for (let d = 0, gap = 0; gap < 46; d += 2) {
            if (covered(x, y - d)) {
                foot = y - d;
                gap = 0;
            } else if (!covered(x - 13, y - d) || !covered(x + 13, y - d)) gap += 2;
        }
        return foot;
    };
    const below = (x: number, y: number): [foot: number, until: number, slope: number] => {
        const foot = footOf(x, y),
            // (How that edge slopes, to each side: at a corner, or a step, the one side only.)
            sides = [-6, 6].map((d) => (footOf(x + d, y) - foot) / d).filter((m) => Math.abs(m) < 2);
        let until = 0;
        spots.forEach((p) =>
            [p.way[0], p.way[p.way.length >> 1], p.way[p.way.length - 1]].forEach(([a, b]) => {
                until = Math.max(until, p.done + 0.3 - RUN_OUT - Math.hypot(a - x, (b - foot) * 0.6) * 0.011);
            }),
        );
        return [foot, until, sides.reduce((a, m) => a + m, 0) / Math.max(1, sides.length)];
    };
    let made = false;
    return {
        group,
        coat,
        strands,
        body,
        skin,
        hang,
        land,
        u,
        /** Mixes the paint, from the splash: once, when the page is quiet. */
        make() {
            if (made) return;
            made = true;
            const { colour, open } = mixPaint(picture.img, picture),
                paint = new DataTexture(colour, W, H, RGBAFormat),
                holes = new DataTexture(open, W, H, RGBAFormat),
                swell = soften(picture);
            paint.wrapS = paint.wrapT = MirroredRepeatWrapping;
            paint.minFilter = LinearMipmapLinearFilter;
            paint.generateMipmaps = true;
            paint.anisotropy = 4;
            holes.minFilter = swell.minFilter = LinearFilter;
            [paint, holes, swell].forEach((t) => {
                t.magFilter = LinearFilter;
                t.needsUpdate = true;
            });
            u.uPaint.value = paint;
            u.uOpen.value = holes;
            u.uSwell.value = swell;
            const shape = makeSkin(DEEP, covered, below);
            skin.forEach((m) => {
                m.geometry = shape;
            });
        },
    };
};
