/* eslint-disable -- generated from the Seasons board; lint and format the board, not this */
// @ts-nocheck
// The seasonal star: the relief star in three.js with 2D layers behind and in front, and a scene for the date that
// fades in and out. Ported from the Seasons board (claude.ai artifact BGbPCAvTfww7oaasDVjxjR) by port-seasons.py;
// change the board and port again rather than editing this by hand. Kept out of Prettier (.prettierignore).
import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Points, Shape, ExtrudeGeometry, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshPhysicalMaterial, PointsMaterial, TextureLoader, SRGBColorSpace, AmbientLight, DirectionalLight, Color, Vector2, Vector3, Quaternion, MathUtils, PlaneGeometry, CanvasTexture, DoubleSide, PMREMGenerator, ACESFilmicToneMapping, HemisphereLight, TorusGeometry, SphereGeometry, LatheGeometry, CatmullRomCurve3, BoxGeometry, CylinderGeometry, ConeGeometry, RepeatWrapping, MeshDepthMaterial, RGBADepthPacking } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const THREE = { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Points, Shape, ExtrudeGeometry, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshPhysicalMaterial, PointsMaterial, TextureLoader, SRGBColorSpace, AmbientLight, DirectionalLight, Color, Vector2, Vector3, Quaternion, MathUtils, PlaneGeometry, CanvasTexture, DoubleSide, PMREMGenerator, ACESFilmicToneMapping, HemisphereLight, TorusGeometry, SphereGeometry, LatheGeometry, CatmullRomCurve3, BoxGeometry, CylinderGeometry, ConeGeometry, RepeatWrapping, MeshDepthMaterial, RGBADepthPacking, RoomEnvironment };


const SPLASH = '/splash.jpg';
// How much of the white in the star shows: it is frosted glass, over a blurred copy of the sky behind it.
const GLASS = 0.2, GLASS_NIGHT = 0.07;
// Christmas: strings of lights on the star in place of the Santa hat. 'wrap': coiled round each arm, crossing the face
// and going round the back. 'edge': one string round the outline, bulbs pointing out. false: the Santa hat instead.
const XMAS_LIGHTS = 'wrap';
// The sequence: the star alone first, then its scene fades in, stays a while and fades out again.
// Seconds: FIRST alone at the start, FADE in or out, HOLD on show, ALONE between showings; TOUR_* when touring every scene.
// The star's moves (seconds), and the order the menu's run of them goes in (ending with its rise and flying apart).
const MOVE_DUR = { hop: 1.7, shine: 2.4, flip: 3, ripple: 3, breathe: 2.8, tilt: 5 };
const STAR_RUN = ['tilt', 'breathe', 'ripple', 'flip', 'relief'];
const SEQ = { FIRST: 5, FADE: 1.5, HOLD: 90, ALONE: 25, TOUR_HOLD: 40, TOUR_ALONE: 5 };
// A bright rim along the glass edges (0 = none).
const RIM = 0;
// The six pieces of the logo, with how far each flies in a burst: [path, dx, dy, dz, spin z (deg)]. dy is down.
const PIECES = [
  ['M396.792,220.426L436.686,344.624L565.787,344.624L461.342,421.383L501.237,545.581L396.792,468.822L292.347,545.581L332.241,421.383L227.796,344.624L356.897,344.624Z', 0, 0, 300, 0],
  ['M448.917,0L518.721,215L406.956,215L396.775,183.231L348.599,333.7L236.335,333.7L344.737,0Z', -8, -95, 200, 8],
  ['M119.68,693.93L189.581,478.962L280.001,544.656L269.564,576.342L396.983,482.927L487.806,548.914L203.963,755.166Z', -60, 80, -110, -10],
  ['M590.434,754.966L407.587,622.057L498.008,556.363L524.917,576.081L475.449,426.031L566.272,360.044L674.717,693.73Z', 60, 80, 160, 12],
  ['M32.193,227.285L258.241,227.336L223.704,333.632L190.343,333.496L318.561,425.813L283.87,532.581L0,326.366Z', -100, -12, 70, -6],
  ['M793.925,326.049L611.018,458.875L576.48,352.579L603.549,333.08L445.557,333.759L410.866,226.99L761.731,226.967Z', 100, -28, -180, 9],
];
const SW = 794, SH = 756, STEP = 2, LOOP = 14000;
// The relief: the paint as flat cut-out sheets stacked by tone (darkest on top), LAYER_GAP apart.
const LAYERS = 4, LAYER_GAP = 5;
// Thin slices between the sheets make each step's side solid and square-cut (0 leaves open gaps between them).
const WALL_SLICES = 5;
// Each look: its tint (hue only, over the paint), whether it is night, its events, and when it shows on the site.
const LOOKS = {
  winter: { label: 'Winter', kind: 'season', events: ['blizzard'], when: 'On the site: 27 to 30 December, and 2 January to February', alt: 'The star with snow settling on its edges above a patch of snowy ground with drifts and a snowman, and now and then a blizzard' },
  christmas: { label: 'Christmas', kind: 'season', events: ['sleigh', 'blizzard'], when: 'On the site: 1 to 26 December; the presents are gone on Boxing Day', alt: 'The star in the snow wearing a floppy Santa hat, presents on the snowy ground below, and a sleigh flying past behind it' },
  spring: { label: 'Spring', kind: 'season', tint: ['#3fbf8f', 0.22], events: ['shower'], when: 'On the site: March to May', alt: 'Daffodils, tulips and crocuses opening on the star above a light patch of grass with a clump of daffodils and crocuses, and a cloud that gathers over it and rains gently, the drops running down the paint' },
  summer: { label: 'Summer', kind: 'season', events: ['butterfly'], when: 'On the site: June to August', alt: 'The star under a summer sky with the sun at the top right, small flowers on the star and tall flowers in long grass below, all swaying in a breeze, bees visiting them, and now and then butterflies landing' },
  autumn: { label: 'Autumn', kind: 'season', events: ['gust'], when: 'On the site: September to November', alt: 'Leaves falling on the star and the short grass below, where the flowers are dying back, and gusts that blow them off and ripple the paint' },
  newyear: { label: 'New Year', kind: 'occasion', night: true, events: ['message'], when: 'On the site: 31 December and 1 January', alt: 'The star at night over snowy ground, where a snowman in a party hat blows a party blower, with fireworks bursting into the digits of the new year in an arc over its top' },
  easter: { label: 'Easter', kind: 'occasion', tint: ['#b98cff', 0.18], events: ['wiggle'], when: 'On the site: Good Friday to Easter Monday, worked out each year', alt: 'The star with bunny ears, and two painted eggs in the grass below' },
  halloween: { label: 'Halloween', kind: 'occasion', night: true, events: ['witch'], when: 'On the site: 31 October', alt: 'The star at dusk under a moon and wispy clouds, with bats, glowing pumpkins in the grass below, and a witch flying past on a broom' },
  bonfire: { label: 'Bonfire Night', kind: 'occasion', night: true, events: ['finale'], when: 'On the site: 5 November', alt: 'The star at night above a bonfire, with fireworks and embers rising' },
};
// Event name, label and length in seconds.
// The scenes in the menu: through the year, from New Year to Christmas.
const YEAR_ORDER = ['newyear', 'winter', 'spring', 'easter', 'summer', 'autumn', 'halloween', 'bonfire', 'christmas'];
const EVENTS = {
  blizzard: ['blizzard', 10], sleigh: ['sleigh', 7.5], message: ['firework message', 8.5], shower: ['rain cloud', 14],
  butterfly: ['butterflies', 12], gust: ['gust', 5.5], wiggle: ['ear wiggle', 2.4], witch: ['witch on a broom', 8.5], finale: ['finale', 4.5],
};
const LEAF = ['#c2410c', '#d97706', '#b91c1c', '#ea580c', '#a16207'];
// Spring flowers (as in a British spring), seen face-on as they open on the star: [kind, petals, middle].
const SPRING_FLOWERS = [
  ['daffodil', '#fbe46a', '#f39a1c'], ['daffodil', '#fff6d8', '#f6b21e'], ['daffodil', '#fbe46a', '#f7d43a'],
  ['tulip', '#d8283a', '#2a1a2a'], ['tulip', '#f07aa0', '#3a2440'], ['tulip', '#f6c22a', '#5a3a1a'], ['tulip', '#f07a2a', '#3a2020'],
  ['crocus', '#8a5cc8', '#f08a1a'], ['crocus', '#b490e6', '#f08a1a'], ['crocus', '#f3eefa', '#f08a1a'], ['crocus', '#f6c533', '#e8700f'],
];
const EGGS = [['#ffd6e7', '#ff8fbf'], ['#d6f0ff', '#5aa9e6'], ['#fff1b8', '#f0b429'], ['#dcf5d2', '#58b56e']];
const FIRE = {
  newyear: ['255,214,120', '255,246,220', '180,210,255', '255,170,90', '230,200,255'],
  bonfire: ['255,90,80', '255,170,70', '80,220,190', '200,120,255', '255,230,90', '110,170,255'],
};
// Paint pieces ripple in the wind and shimmer in the heat: the shift is in world units, before the camera.
const VSHIFT = `#include <begin_vertex>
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
const RIPFN = `
vec3 ripH(vec2 p) {
  vec2 d = p - uRipC;
  float r = max(length(d), 1.0);
  float a = (r - uRip) / 75.0, b = (r - uRip + 190.0) / 60.0;
  float h1 = 52.0 * exp(-a * a), h2 = 24.0 * exp(-b * b);
  float dh = h1 * (-2.0 * a / 75.0) + h2 * (-2.0 * b / 60.0);
  return uRipA * vec3(h1 + h2, dh * d / r);
}
`;
const NSHIFT = `#include <beginnormal_vertex>
  {
    vec3 np = ripH((modelMatrix * vec4(position, 1.0)).xy);
    objectNormal = normalize(vec3(-np.yz, uScaleZ * objectNormal.z));
  }`;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const easeOutBack = (x) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);
// 0 to 1 and back over an event: up over the first part, down over the last.
const envelope = (f, up, down) => (f <= 0 || f >= 1 ? 0 : f < up ? smooth(f / up) : f > 1 - down ? smooth((1 - f) / down) : 1);

// Easter Sunday (anonymous Gregorian algorithm), as [month, day].
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return [Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1];
}

// The menu's names for a run of events (a scene's in turn, or the star's moves): the item's title, a short line under
// it saying what plays, and what the bar says while it runs.
function runLabel(lk) {
  if (lk === 'star') return { title: 'The star', sub: 'Tilts, ripples, flips, flies apart', bar: "The star's moves" };
  const names = LOOKS[lk].events.map((e) => EVENTS[e][0]);
  const sub = names.join(', then ');
  return { title: LOOKS[lk].label, sub: sub[0].toUpperCase() + sub.slice(1), bar: LOOKS[lk].label + ' events' };
}
function lookFor(d) {
  const m = d.getMonth() + 1, day = d.getDate();
  if ((m === 12 && day === 31) || (m === 1 && day === 1)) return 'newyear';
  const [em, ed] = easter(d.getFullYear());
  const diff = Math.round((new Date(d.getFullYear(), m - 1, day) - new Date(d.getFullYear(), em - 1, ed)) / 86400000);
  if (diff >= -2 && diff <= 1) return 'easter';
  if (m === 10 && day === 31) return 'halloween';
  if (m === 11 && day === 5) return 'bonfire';
  if (m === 12 && day <= 26) return 'christmas';
  if (m === 12 || m <= 2) return 'winter';
  if (m <= 5) return 'spring';
  if (m <= 8) return 'summer';
  return 'autumn';
}

// Box blur of a SW x SH float grid, in place, one pass each way.
function blur(a, r) {
  const tmp = new Float32Array(a.length);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < SW) { s += a[y * SW + xx]; n++; } }
    tmp[y * SW + x] = s / n;
  }
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < SH) { s += tmp[yy * SW + x]; n++; } }
    a[y * SW + x] = s / n;
  }
}

// Runs along the pieces' edges with paint just inside, whose outward normal passes keep(nx, ny) (y is down).
// Bare edges of the mask get nothing, so nothing ever traces the star's outline.
function edgeRuns(keep, painted) {
  const g = document.createElement('canvas').getContext('2d');
  const out = [];
  PIECES.forEach(([d], k) => {
    const n = d.match(/-?[\d.]+/g).map(Number), pts = [];
    for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]);
    const path = new Path2D(d);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < 14) continue;
      let nx = dy / len, ny = -dx / len;
      if (g.isPointInPath(path, (a[0] + b[0]) / 2 + nx * 3, (a[1] + b[1]) / 2 + ny * 3)) { nx = -nx; ny = -ny; }
      if (!keep(nx, ny)) continue;
      const steps = Math.ceil(len / 4);
      let run = null;
      for (let j = 0; j <= steps; j++) {
        const f = j / steps, x = a[0] + dx * f, y = a[1] + dy * f;
        const ok = painted(x - nx * 5, y - ny * 5) && painted(x - nx * 10, y - ny * 10);
        if (ok) { if (!run) run = [x, y]; run[2] = x; run[3] = y; }
        if ((!ok || j === steps) && run) {
          const rl = Math.hypot(run[2] - run[0], run[3] - run[1]);
          if (rl >= 14) out.push({ a: [run[0], run[1]], b: [run[2], run[3]], len: rl, k, nx, ny });
          run = null;
        }
      }
    }
  });
  return out;
}

// A tube whose rings follow a spine, for hats: (segs + 1) rings of (radial + 1) points and a tip.
function makeTube(T, segs, radial) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(((segs + 1) * (radial + 1) + 1) * 3), 3));
  const idx = [], tip = (segs + 1) * (radial + 1);
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  for (let j = 0; j < radial; j++) { const a = segs * (radial + 1) + j; idx.push(a, tip, a + 1); }
  geo.setIndex(idx);
  geo.userData = { segs, radial };
  return geo;
}
function shapeTube(T, geo, pts, radiusAt, u0 = 0, u1 = 1) {
  const { segs, radial } = geo.userData;
  const pos = geo.attributes.position.array;
  const nrm = new T.Vector3(), bin = new T.Vector3(), tng = new T.Vector3();
  for (let i = 0; i <= segs; i++) {
    tng.subVectors(pts[Math.min(segs, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    if (i === 0) nrm.set(0, 0, 1);
    nrm.addScaledVector(tng, -nrm.dot(tng)).normalize();
    bin.crossVectors(tng, nrm);
    const u = u0 + (u1 - u0) * (i / segs), p = pts[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, r = radiusAt(u, a), c = Math.cos(a) * r, s = Math.sin(a) * r;
      const o = (i * (radial + 1) + j) * 3;
      pos[o] = p.x + nrm.x * c + bin.x * s;
      pos[o + 1] = p.y + nrm.y * c + bin.y * s;
      pos[o + 2] = p.z + nrm.z * c + bin.z * s;
    }
  }
  const e = pts[segs], o = (segs + 1) * (radial + 1) * 3;
  pos[o] = e.x; pos[o + 1] = e.y; pos[o + 2] = e.z;
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}
// Fluff: push each vertex out along its normal by a little smooth noise.
function fluff(geo, amount) {
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = amount * (Math.sin(x * 0.31 + y * 0.17) * Math.sin(y * 0.29 - z * 0.23) * Math.sin(z * 0.33 + x * 0.13) + 0.35 * Math.sin(x * 0.9 + z * 0.7));
    p.setXYZ(i, x + n.getX(i) * f, y + n.getY(i) * f, z + n.getZ(i) * f);
  }
  geo.computeVertexNormals();
  return geo;
}

export class Seasons {
  /** @param {{ mode?: string, startIn?: boolean, quality?: number, onState?: (state: { look: string, mode: string }) => void, onReady?: () => void, onSlow?: (quality: number, medianFrameMs: number) => void }} [options] */
  constructor({ mode = 'auto', startIn = false, quality = 2, onState, onReady, onSlow } = {}) {
    this.state = { look: lookFor(new Date()), mode };
    this.startIn = startIn;
    this.fit = true;
    this.quality = quality;
    this.onSlow = onSlow;
    this.onState = onState;
    this.onReady = onReady;
    this.cmd = { raise: false, play: false, move: null };
  }

  setState(o) {
    Object.assign(this.state, o);
    if (this.onState) this.onState(this.state);
  }

  mount(back, gl, front) {
    this.back = back; this.gl = gl; this.front = front;
    const img = new Image();
    img.onload = () => { this.img = img; this.start(); };
    img.src = SPLASH;
  }

  destroy() {
    clearTimeout(this.retry);
    cancelAnimationFrame(this.raf);
    if (this.renderer) this.renderer.dispose();
  }

  // The splash in star coordinates: its pixels, which piece each pixel belongs to, which are paint, and paint height.
  prepare() {
    const c = document.createElement('canvas');
    c.width = SW; c.height = SH;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(this.img, -70, -71, 898, 898);
    const px = g.getImageData(0, 0, SW, SH).data;
    const piece = new Int8Array(SW * SH).fill(-1), cover = new Uint8Array(SW * SH);
    PIECES.forEach(([d], k) => {
      g.clearRect(0, 0, SW, SH);
      g.fillStyle = '#fff';
      g.fill(new Path2D(d));
      const m = g.getImageData(0, 0, SW, SH).data;
      for (let i = 0; i < SW * SH; i++) if (m[i * 4 + 3] > cover[i]) { cover[i] = m[i * 4 + 3]; piece[i] = k; }
    });
    const height = new Float32Array(SW * SH), paint = new Uint8Array(SW * SH);
    for (let i = 0; i < SW * SH; i++) {
      const lum = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
      const p = clamp01((0.93 - lum) / 0.08) * (cover[i] > 127 ? 1 : 0);
      paint[i] = p > 0.5 ? 1 : 0;
      height[i] = p * (5 + (1 - lum) * 34);
    }
    blur(height, 2);
    blur(height, 1);
    // The glass rim: how near each pixel is to its piece's edge, graded smoothly from the anti-aliased
    // outline (blurred coverage), so the rim has soft edges and no steps on the diagonals.
    const rim = new Float32Array(SW * SH);
    for (let i = 0; i < SW * SH; i++) rim[i] = cover[i] / 255;
    blur(rim, 2);
    blur(rim, 1);
    for (let i = 0; i < SW * SH; i++) rim[i] = smooth((0.93 - rim[i]) / 0.33) * (cover[i] / 255);
    return { px, piece, paint, height, cover, rim };
  }

  start() {
    const T = THREE;
    const { back, gl, front } = this;
    if (!T || !back || !gl || !front || !front.clientWidth) { this.retry = setTimeout(() => this.start(), 100); return; }
    // With fit (the site), the scene is laid out at the board's scale, a star pixel half a screen pixel, and the whole
    // picture enlarged (or shrunk) by k to the screen: snow, bulbs and the rest keep their size against the star.
    let k = 1;
    if (this.fit) {
      const sFor = (W, H) => Math.min((W * 0.66) / SW, ((H - 100) * 0.68) / SH);
      for (let i = 0; i < 6; i++) k *= sFor(front.clientWidth / k, front.clientHeight / k) / 0.5;
    }
    // Resolution: on the site at most 1.5 device pixels a pixel and 4 million a layer (the star's art is 794 px across, so
    // more adds GPU load and no detail).
    // Quality 2 is the full thing. 1 (phones, slow machines): 30 fps, lower resolution, shadows and frost redrawn every
    // third frame. 0: also no shadows, frost blur or antialiasing. The site chooses, and steps down on onSlow.
    // (Q can drop while running, see the slow check in the loop: only resolution and antialiasing stay as first set.)
    let Q = this.quality ?? 2;
    let dpr = Math.min(window.devicePixelRatio || 1, this.fit ? [1, 1.25, 1.5][Q] : 2);
    if (this.fit) dpr = Math.min(dpr, Math.sqrt(4e6 / (front.clientWidth * front.clientHeight)));
    dpr *= k;
    // The stage is 100px taller than the scene above it: that strip is for the ground under the star.
    const w = front.clientWidth / k, h = front.clientHeight / k, GROUND = 100, H0 = h - GROUND;
    [back, front].forEach((c) => { c.width = w * dpr; c.height = h * dpr; });
    const bc = back.getContext('2d'), fc = front.getContext('2d');

    // Star coordinates to the screen when flat: the camera is set so 1 star pixel is s screen pixels, a little low.
    const s = Math.min((w * 0.66) / SW, (H0 * 0.68) / SH), drop = 18, FOV = 35;
    // The camera frames a taller view centred on the scene, and the canvas shows its lower part.
    const HV = h + GROUND, D = HV / (2 * s * Math.tan((FOV * Math.PI) / 360));
    const X = (x) => w / 2 + (x - 397) * s, Y = (y) => H0 / 2 + (y - 378) * s + drop;

    const renderer = new T.WebGLRenderer({ canvas: gl, antialias: Q > 0, alpha: true });
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = Q > 0;
    // Below full quality the shadow map is redrawn every few frames, or every frame while the star moves.
    renderer.shadowMap.autoUpdate = Q === 2;
    renderer.autoClear = false;
    this.renderer = renderer;
    const camera = new T.PerspectiveCamera(FOV, w / HV, 10, 8000);
    camera.setViewOffset(w, HV, 0, GROUND, w, h);
    camera.position.set(0, drop / s, D);

    // The relief, as on the Relief board: lit only while raised, flat it shows its own colour unlit.
    const scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    const hemi = new T.HemisphereLight(0xffffff, 0xcfe4f7, 0.35);
    scene.add(hemi);
    const key = new T.DirectionalLight(0xfff4e6, 1.9);
    key.castShadow = true;
    key.shadow.mapSize.set(Q === 2 ? 2048 : 1024, Q === 2 ? 2048 : 1024);
    key.shadow.camera.left = key.shadow.camera.bottom = -700;
    key.shadow.camera.right = key.shadow.camera.top = 700;
    key.shadow.camera.near = 100;
    key.shadow.camera.far = 4000;
    key.shadow.bias = -0.0004;
    // Each sheet is flat and casts onto its own surface: push the test off it so it doesn't stripe as the sheets part.
    key.shadow.normalBias = 1.6;
    key.shadow.normalBias = 1.5;
    scene.add(key);
    scene.add(key.target);
    const rim = new T.DirectionalLight(0x9fd3ff, 0.7);
    rim.position.set(700, -300, 300);
    scene.add(rim);

    const U = { uTime: { value: 0 }, uWind: { value: 0 }, uHaze: { value: 0 }, uRip: { value: 0 }, uRipA: { value: 0 }, uRipC: { value: new T.Vector2() }, uScaleZ: { value: 1 } };
    const { px, piece, paint, height, cover, rim: edge } = this.prepare();
    const painted = (x, y) => {
      x = Math.round(x); y = Math.round(y);
      return x >= 0 && y >= 0 && x < SW && y < SH && paint[y * SW + x] === 1;
    };
    const root = new T.Group();
    scene.add(root);
    // Tone thresholds for the sheets, from how dark the paint is across the whole star.
    const darkAt = (i) => 1 - (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
    const darks = [];
    for (let i = 0; i < SW * SH; i += 3) if (paint[i] && cover[i] > 127) darks.push(darkAt(i));
    darks.sort((a, b) => a - b);
    const thr = [0, 0, ...[0.32, 0.58, 0.8].map((q) => darks[Math.floor(q * (darks.length - 1))] || 1)];
    const meshes = PIECES.map(([d, dx, dy, dz, rz], k) => {
      const n = d.match(/-?[\d.]+/g).map(Number);
      const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
      const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2), x1 = Math.min(SW, Math.ceil(Math.max(...xs)) + 2);
      const y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2), y1 = Math.min(SH, Math.ceil(Math.max(...ys)) + 2);
      const bw = x1 - x0, bh = y1 - y0;
      const cx = xs.reduce((a, b) => a + b, 0) / xs.length, cy = ys.reduce((a, b) => a + b, 0) / ys.length;
      // This piece's paint alone, cropped to its box; kept untinted in base, tinted per look in art.
      const base = document.createElement('canvas');
      base.width = bw; base.height = bh;
      const bg = base.getContext('2d');
      const img = bg.createImageData(bw, bh), imgN = bg.createImageData(bw, bh);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const i = (y + y0) * SW + (x + x0), o = (y * bw + x) * 4;
        img.data[o] = px[i * 4]; img.data[o + 1] = px[i * 4 + 1]; img.data[o + 2] = px[i * 4 + 2];
        if (piece[i] !== k) { img.data[o + 3] = 0; continue; }
        const lum = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255, pv = clamp01((0.93 - lum) / 0.08);
        const r = RIM * edge[i] * (1 - pv), glass = GLASS + (0.9 - GLASS) * r, glassN = GLASS_NIGHT + (0.8 - GLASS_NIGHT) * r;
        for (let c = 0; c < 3; c++) img.data[o + c] += (255 - img.data[o + c]) * r;
        img.data[o + 3] = cover[i] * (glass + (1 - glass) * pv);
        imgN.data[o] = img.data[o]; imgN.data[o + 1] = img.data[o + 1]; imgN.data[o + 2] = img.data[o + 2];
        imgN.data[o + 3] = cover[i] * (glassN + (1 - glassN) * pv);
      }
      bg.putImageData(img, 0, 0);
      const baseN = document.createElement('canvas');
      baseN.width = bw; baseN.height = bh;
      baseN.getContext('2d').putImageData(imgN, 0, 0);
      const art = document.createElement('canvas');
      art.width = bw; art.height = bh;
      const ag = art.getContext('2d');
      ag.drawImage(base, 0, 0);
      const tex = new T.CanvasTexture(art);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      // Sheet 0 is the whole piece (glass and paint); sheets 1..LAYERS hold paint at least as dark as their tone,
      // each with its own anti-aliased cut edge, so the relief has crisp, square edges with gaps between.
      const layers = [];
      for (let b = 1; b <= LAYERS; b++) {
        const mask = document.createElement('canvas');
        mask.width = bw; mask.height = bh;
        const mg = mask.getContext('2d'), md = mg.createImageData(bw, bh);
        for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
          const i = (y + y0) * SW + (x + x0), o = (y * bw + x) * 4;
          if (piece[i] !== k) continue;
          const d = darkAt(i), pv = clamp01((d - 0.07) / 0.08);
          md.data[o + 3] = cover[i] * pv * (b === 1 ? 1 : clamp01((d - thr[b]) / 0.035 + 0.5));
        }
        mg.putImageData(md, 0, 0);
        const cv = document.createElement('canvas');
        cv.width = bw; cv.height = bh;
        const lt = new T.CanvasTexture(cv);
        lt.colorSpace = T.SRGBColorSpace;
        lt.anisotropy = 4;
        layers.push({ mask, cv, g: cv.getContext('2d'), tex: lt });
      }
      const mesh = new T.Group();
      const mats = [], walls = [];
      [{ tex }, ...layers].forEach((L, b) => {
        const geo = new T.PlaneGeometry(bw, bh, Math.ceil(bw / 16), Math.ceil(bh / 16));
        geo.translate(x0 + bw / 2 - cx, cy - (y0 + bh / 2), 0);
        const mat = new T.MeshStandardMaterial({
          map: L.tex, emissiveMap: L.tex, emissive: 0xffffff, transparent: true, alphaTest: 0.02, roughness: 0.5, metalness: 0, side: T.DoubleSide,
        });
        const uLayer = { value: b };
        mat.onBeforeCompile = (sh) => {
          sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind; sh.uniforms.uHaze = U.uHaze; sh.uniforms.uRip = U.uRip; sh.uniforms.uRipA = U.uRipA; sh.uniforms.uRipC = U.uRipC;
          sh.uniforms.uScaleZ = U.uScaleZ; sh.uniforms.uLayer = uLayer;
          sh.vertexShader = 'uniform float uTime;\nuniform float uWind;\nuniform float uHaze;\nuniform float uRip;\nuniform float uRipA;\nuniform vec2 uRipC;\nuniform float uScaleZ;\nuniform float uLayer;\n' + RIPFN + sh.vertexShader.replace('#include <beginnormal_vertex>', NSHIFT).replace('#include <begin_vertex>', VSHIFT);
        };
        const sheet = new T.Mesh(geo, mat);
        sheet.position.z = b * LAYER_GAP;
        sheet.renderOrder = b;
        sheet.receiveShadow = true;
        if (b > 0) {
          // Shadows in the shape of the cut-out, not of the sheet's rectangle.
          sheet.castShadow = true;
          sheet.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: L.tex, alphaTest: 0.5 });
          // Its shadow moves with it in the ripple.
          sheet.customDepthMaterial.onBeforeCompile = mat.onBeforeCompile;
        }
        mats.push(mat);
        mesh.add(sheet);
        // The step's side, below this sheet: copies of its cut-out, a shade darker, filling the gap.
        if (b > 0) {
          const wall = new T.MeshStandardMaterial({ map: L.tex, color: 0xd6dde6, emissive: 0xffffff, emissiveMap: L.tex, emissiveIntensity: 0.35, transparent: true, alphaTest: 0.35, roughness: 0.7, metalness: 0, side: T.DoubleSide });
          wall.onBeforeCompile = mat.onBeforeCompile;
          for (let j = 1; j < WALL_SLICES; j++) {
            const sl = new T.Mesh(geo, wall);
            sl.position.z = (b - 1 + j / WALL_SLICES) * LAYER_GAP;
            sl.renderOrder = b - 1 + j / WALL_SLICES;
            mesh.add(sl);
          }
          walls.push(wall);
        }
      });
      const home = new T.Vector3(cx - 397, 378 - cy, 0);
      mesh.position.copy(home);
      root.add(mesh);
      const tumble = new T.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, (rz * Math.PI) / 180);
      return { mesh, mats, walls, layers, baseN, home, out: new T.Vector3(dx, -dy, dz), tumble, cx, cy, base, art, ag, tex, x0, y0 };
    });
    const pieceAt = (x, y) => piece[Math.round(y) * SW + Math.round(x)];
    const tintPieces = (tint, nightGlass) => meshes.forEach((m) => {
      const g = m.ag, n = +nightGlass || 0, src = n >= 0.5 ? m.baseN : m.base;
      g.globalCompositeOperation = 'copy';
      g.globalAlpha = n > 0 && n < 1 ? 1 - n : 1;
      g.drawImage(n >= 1 ? m.baseN : m.base, 0, 0);
      if (n > 0 && n < 1) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = n; g.drawImage(m.baseN, 0, 0); }
      g.globalAlpha = 1;
      if (tint) {
        g.globalCompositeOperation = 'color';
        g.globalAlpha = tint[1];
        g.fillStyle = tint[0];
        g.fillRect(0, 0, m.art.width, m.art.height);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(src, 0, 0);
      }
      g.globalCompositeOperation = 'source-over';
      m.tex.needsUpdate = true;
      m.layers.forEach((L) => {
        L.g.globalCompositeOperation = 'copy';
        L.g.drawImage(m.art, 0, 0);
        L.g.globalCompositeOperation = 'destination-in';
        L.g.drawImage(L.mask, 0, 0);
        L.g.globalCompositeOperation = 'source-over';
        L.tex.needsUpdate = true;
      });
    });
    // The whole star's paint as the visitor sees it, in star coordinates, for raindrops to refract.
    const starArt = document.createElement('canvas');
    starArt.width = SW; starArt.height = SH;
    const sag = starArt.getContext('2d');
    const paintStarArt = () => { sag.clearRect(0, 0, SW, SH); meshes.forEach((m) => sag.drawImage(m.art, m.x0, m.y0)); };

    // A point on a piece, wherever that piece is now, in screen pixels. lz is height above the paint.
    const v3 = new T.Vector3();
    const proj = (k, sx, sy, lz = 22) => {
      const m = meshes[k];
      v3.set(sx - m.cx, m.cy - sy, lz).applyMatrix4(m.mesh.matrixWorld).project(camera);
      return [(v3.x + 1) * 0.5 * w, (1 - v3.y) * 0.5 * h];
    };

    // Where hats sit: the topmost paint of the top point, and the top of the right arm where a Santa hat's bobble lands.
    let topY = 60;
    find: for (let y = 0; y < 300; y++) for (let x = 382; x <= 412; x++) if (painted(x, y) && painted(x, y + 6)) { topY = y; break find; }
    let armY = 227;
    for (let y = 150; y < 330; y++) if (painted(612, y) && painted(612, y + 5)) { armY = y; break; }

    // ---- Hats: their own scene and lights, drawn after the relief so the relief hides the back of the brim.
    const hatScene = new T.Scene();
    hatScene.environment = env;
    hatScene.environmentIntensity = 0.35;
    hatScene.add(new T.HemisphereLight(0xffffff, 0x8a9cb0, 1.0));
    const hatKey = new T.DirectionalLight(0xfff2e0, 1.9);
    hatKey.position.set(-500, 800, 900);
    hatScene.add(hatKey);
    const hatRoot = new T.Group(), hatPivot = new T.Group();
    hatScene.add(hatRoot);
    hatRoot.add(hatPivot);
    const top = meshes[1];
    const L = (x, y, z) => new T.Vector3(x - top.cx, top.cy - y, z);
    const SEG = 64, RAD = 36;
    const furMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x23272c });

    const santa = new T.Group();
    const santaBody = new T.Mesh(makeTube(T, SEG, RAD), new T.MeshPhysicalMaterial({
      color: 0xa80f1c, roughness: 0.8, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new T.Color(0xff6a6a), side: T.DoubleSide,
    }));
    const santaBrim = new T.Mesh(fluff(new T.TorusGeometry(96, 21, 28, 120), 3.2), furMat);
    const santaBobble = new T.Mesh(fluff(new T.SphereGeometry(27, 40, 28), 3), furMat);
    santa.add(santaBody, santaBrim, santaBobble);
    const bobV = new T.Vector3();
    // The spine: up from a brim on the point, over the top and down onto the right arm.
    // Tipped to the right at a jaunty angle; the brim still rings the point well down from its tip.
    const santaCtl = [[396, 134, 0], [409, 79, 22], [424, 25, 40], [444, -26, 52], [478, -61, 58], [523, -53, 56], [552, -8, 50], [569, 68, 42], [582, 156, 34], [591, 223, 28]];
    const tip = new T.Vector3(), tipV = new T.Vector3(), lastP = new T.Vector3(), lastV = new T.Vector3(), lastR = new T.Vector3(), rv = new T.Vector3(), aim = new T.Vector3();

    const witch = new T.Group();
    const witchMat = new T.MeshPhysicalMaterial({ color: 0x2a1d3d, roughness: 0.72, sheen: 1, sheenRoughness: 0.45, sheenColor: new T.Color(0x9a6bd0), side: T.DoubleSide });
    const witchBody = new T.Mesh(makeTube(T, SEG, RAD), witchMat);
    const witchBand = new T.Mesh(makeTube(T, 8, RAD), new T.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.6, side: T.DoubleSide }));
    const brimProfile = [[60, 9], [66, 0], [110, -4], [150, -1], [176, 7], [184, 16]].map(([x, y]) => new T.Vector2(x, y));
    const witchBrim = new T.Mesh(new T.LatheGeometry(brimProfile, 120), witchMat);
    const buckle = new T.Mesh(new T.TorusGeometry(15, 3.6, 8, 4), new T.MeshStandardMaterial({ color: 0xf6c90e, metalness: 0.85, roughness: 0.3 }));
    witch.add(witchBody, witchBand, witchBrim, buckle);
    const witchCtl = [[398, 150, 24], [401, 72, 28], [404, -8, 32], [402, -88, 34], [390, -146, 36], [366, -178, 36], [342, -186, 34]];
    hatPivot.add(santa, witch);

    // ---- Things on the ground, in 3D: their own scene and light, drawn last over the relief.
    const propScene = new T.Scene();
    propScene.environment = env;
    propScene.environmentIntensity = 0.3;
    const propHemi = new T.HemisphereLight(0xeef4fb, 0x7088b2, 0.7);
    const propKey = new T.DirectionalLight(0xfff4e6, 1.7);
    propKey.position.set(-900, 520, 700);
    propScene.add(propHemi, propKey);
    const propRoot = new T.Group();
    propScene.add(propRoot);
    // A screen point on the ground to the world (star pixels, origin at the star's middle, z = 0).
    const toWorld = (sx, sy) => [(sx - w / 2) / s, -(sy - H0 / 2 - drop) / s];
    const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.9, ...o });
    const canvasTex = (cw, ch, paint) => {
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      paint(c.getContext('2d'), cw, ch);
      const tx = new T.CanvasTexture(c);
      tx.colorSpace = T.SRGBColorSpace;
      tx.wrapS = tx.wrapT = T.RepeatWrapping;
      return tx;
    };
    // Wrapping paper.
    const paperTex = (base, motif, col2) => canvasTex(128, 128, (g, cw, ch) => {
      g.fillStyle = base; g.fillRect(0, 0, cw, ch);
      g.fillStyle = g.strokeStyle = col2;
      if (motif === 'stripes') { g.lineWidth = 9; for (let i = -cw; i < cw * 2; i += 30) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + ch, ch); g.stroke(); } }
      if (motif === 'dots') for (let y = 8; y < ch; y += 21) for (let x = (y / 21) % 2 ? 18 : 8; x < cw; x += 21) { g.beginPath(); g.arc(x, y, 4.5, 0, Math.PI * 2); g.fill(); }
      if (motif === 'stars') for (let y = 16; y < ch; y += 32) for (let x = (y / 32) % 2 ? 32 : 16; x < cw; x += 32) {
        g.beginPath();
        for (let k = 0; k < 10; k++) { const r = k % 2 ? 3.2 : 8, a = (k / 10) * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
        g.fill();
      }
    });
    // A present: the box, a ribbon that goes right round it both ways, a bow with tails, and a cap of snow.
    // A prop that never moves, made of many small meshes, drawn as one mesh per material: far fewer draw calls (the
    // presents and the sapling were most of Christmas's 478). Only plain indexed geometry is merged; anything else stays.
    const bake = (grp) => {
      grp.updateMatrixWorld(true);
      const inv = grp.matrixWorld.clone().invert(), buckets = new Map(), out = new T.Group();
      grp.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry, names = Object.keys(g.attributes).sort().join();
        if (!g.index || names !== 'normal,position,uv' || Array.isArray(o.material)) { const m = o.clone(); m.matrixAutoUpdate = false; m.matrix.copy(inv).multiply(o.matrixWorld); out.add(m); return; }
        const list = buckets.get(o.material) || [];
        list.push([g, inv.clone().multiply(o.matrixWorld)]);
        buckets.set(o.material, list);
      });
      buckets.forEach((list, mat) => {
        let nv = 0, ni = 0;
        list.forEach(([g]) => { nv += g.attributes.position.count; ni += g.index.count; });
        const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
        const v = new T.Vector3(), nm = inv.clone();
        let ov = 0, oi = 0;
        list.forEach(([g, mx]) => {
          nm.copy(mx).invert().transpose();
          const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index;
          for (let i = 0; i < P.count; i++) {
            v.fromBufferAttribute(P, i).applyMatrix4(mx); pos.set([v.x, v.y, v.z], (ov + i) * 3);
            v.fromBufferAttribute(N, i).transformDirection(nm); nor.set([v.x, v.y, v.z], (ov + i) * 3);
            uv[(ov + i) * 2] = U.getX(i); uv[(ov + i) * 2 + 1] = U.getY(i);
          }
          for (let i = 0; i < I.count; i++) idx[oi + i] = I.getX(i) + ov;
          ov += P.count; oi += I.count;
        });
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
        geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
        geo.setIndex(new T.BufferAttribute(idx, 1));
        const m = new T.Mesh(geo, mat);
        m.castShadow = true;
        out.add(m);
      });
      return out;
    };

    const makePresent = ([bw, bh, bd, base, motif, col2, rib]) => {
      const grp = new T.Group();
      const tex = paperTex(base, motif, col2);
      tex.repeat.set(bw / 70, bh / 70);
      const body = new T.Mesh(new T.BoxGeometry(bw, bh, bd), std(0xffffff, { map: tex, roughness: 0.7 }));
      body.position.y = bh / 2;
      const rw = Math.max(5, bw * 0.13), ribMat = std(rib, { roughness: 0.35, metalness: 0.1 });
      const band1 = new T.Mesh(new T.BoxGeometry(bw + 1.4, bh + 1.4, rw), ribMat);
      const band2 = new T.Mesh(new T.BoxGeometry(rw, bh + 1.4, bd + 1.4), ribMat);
      band1.position.y = band2.position.y = bh / 2;
      const bowR = rw * 1.5;
      const loopGeo = new T.TorusGeometry(bowR, rw * 0.26, 10, 28);
      [-1, 1].forEach((sd) => {
        const loop = new T.Mesh(loopGeo, ribMat);
        loop.scale.set(1, 0.72, 1);
        loop.position.set(sd * bowR * 0.95, bh + bowR * 0.62, 0);
        loop.rotation.set(0, sd * 0.45, sd * 0.42);
        const tail = new T.Mesh(new T.BoxGeometry(rw * 0.85, 0.9, bowR * 1.7), ribMat);
        tail.position.set(sd * rw * 0.6, bh + 1.4, bowR * 0.75 * sd);
        tail.rotation.y = sd * 0.5;
        grp.add(loop, tail);
      });
      const knot = new T.Mesh(new T.SphereGeometry(rw * 0.6, 16, 12), ribMat);
      knot.position.y = bh + rw * 0.4;
      const cap = new T.Mesh(fluff(new T.SphereGeometry(1, 24, 12), 0.04), std(0xffffff, { roughness: 1, emissive: 0x1c2026 }));
      cap.scale.set(bw * 0.4, 3.2, bd * 0.4);
      cap.position.set(-bw * 0.12, bh + 1, bd * 0.08);
      grp.add(body, band1, band2, knot, cap);
      return grp;
    };
    const snowMat = std(0xffffff, { roughness: 0.95, emissive: 0x141a22 });
    const treeBend = { value: 0 };
    // A sad little sapling: spindly and nearly bare, thin branches reaching up with a little fan of needles at each tip,
    // a dusting of snow, a top that bows right over, and one red bauble weighing down the branch below it.
    const makeSapling = () => {
      const grp = new T.Group();
      const bark = std(0x6b4a2e, { roughness: 1 }), needles = std(0x3f7a3a, { roughness: 0.85 }), tsnow = snowMat.clone();
      // In a blizzard the whole tree bends with the wind, more the higher up it is (in the shader: it is baked into one
      // mesh per material).
      [bark, needles, tsnow].forEach((m) => {
        m.onBeforeCompile = (sh) => {
          sh.uniforms.uBend = treeBend;
          sh.vertexShader = 'uniform float uBend;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  float bh = clamp(position.y / 190.0, 0.0, 1.4);\n  transformed.x += uBend * 46.0 * bh * bh;\n  transformed.y -= uBend * uBend * 10.0 * bh * bh * bh;');
        };
      });
      const H = 190;
      // The trunk: one smooth bend, nearly straight low down, bowing over more and more towards the top.
      const trunk = [new T.Vector3(0, 0, 0)], dirs = [], cum = [0];
      const SEGS = [[0.3, 0.0], [0.13, 0.06], [0.11, 0.14], [0.1, 0.22], [0.1, 0.3], [0.09, 0.36], [0.09, 0.4], [0.08, 0.42]];
      let lean = 0.03;
      SEGS.forEach(([f, bend], i) => {
        lean += bend;
        const dir = new T.Vector3(Math.sin(lean), Math.cos(lean), 0.06).normalize(), len = H * f;
        const a0 = trunk[i], a1 = a0.clone().addScaledVector(dir, len);
        const r0 = 2.8 - 2.0 * cum[i], r1 = 2.8 - 2.0 * (cum[i] + f);
        const seg = new T.Mesh(new T.CylinderGeometry(r1, r0, len, 6), bark);
        seg.position.copy(a0).lerp(a1, 0.5);
        seg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
        grp.add(seg);
        if (i) { const j = new T.Mesh(new T.SphereGeometry(r0, 8, 6), bark); j.position.copy(a0); grp.add(j); }
        trunk.push(a1); dirs.push(dir); cum.push(cum[i] + f);
      });
      const at = (u) => {
        for (let i = 0; i < SEGS.length; i++) if (u <= cum[i + 1]) return trunk[i].clone().lerp(trunk[i + 1], (u - cum[i]) / SEGS[i][0]);
        return trunk[trunk.length - 1].clone();
      };
      // A fan of needles: thin strands splayed from the tip.
      const fan = (size, snow) => {
        const f = new T.Group();
        for (let i = 0; i < 9; i++) {
          const sp = -0.85 + (i / 8) * 1.7, L = size * (0.75 + 0.3 * Math.sin(i * 2.3));
          const n = new T.Mesh(new T.CylinderGeometry(0.35, 0.6, L, 4), needles);
          n.geometry.translate(0, L / 2, 0);
          n.rotation.set(0.25 * Math.sin(i * 1.7), 0, -Math.PI / 2 + sp);
          f.add(n);
        }
        if (snow) {
          const sn = new T.Mesh(fluff(new T.SphereGeometry(size * 0.3, 12, 8), 0.5), tsnow);
          sn.scale.set(1.5, 0.45, 1);
          sn.position.set(size * 0.35, size * 0.12, 0);
          f.add(sn);
        }
        return f;
      };
      // Branches: [height up the trunk, turn round it, rise from level, length, snow?]
      const branches = [[0.24, 0.3, 0.55, 40, true], [0.33, 3.3, 0.5, 36, false], [0.46, 2.6, 0.6, 32, true], [0.55, 0.2, 0.55, 30, false], [0.72, 3.4, 0.6, 22, true]];
      branches.forEach(([u, turn, rise, len, snow]) => {
        const b = new T.Group(), arm = new T.Group();
        b.position.copy(at(u));
        b.rotation.y = turn;
        arm.rotation.z = rise;
        const twig = new T.Mesh(new T.CylinderGeometry(0.55, 1, len, 5), bark);
        twig.rotation.z = -Math.PI / 2;
        twig.position.x = len / 2;
        const tip = fan(len * 0.42, snow);
        tip.position.x = len;
        arm.add(twig, tip);
        b.add(arm);
        grp.add(b);
      });
      // The bowed tip: a fan pointing the way the top bends.
      const tipDir = dirs[dirs.length - 1], top = fan(16, true);
      top.position.copy(trunk[trunk.length - 1]);
      top.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), tipDir);
      grp.add(top);
      // The highest branch carries the bauble, and droops under it.
      const bb = new T.Group(), barm = new T.Group(), blen = 32;
      bb.position.copy(at(0.66));
      bb.rotation.y = 0.7;
      barm.rotation.z = -0.15;
      const btw = new T.Mesh(new T.CylinderGeometry(0.5, 0.9, blen, 5), bark);
      btw.rotation.z = -Math.PI / 2;
      btw.position.x = blen / 2;
      const btip = fan(12, false);
      btip.position.x = blen;
      btip.rotation.z = -0.55;
      const bx = blen * 0.82;
      // The bauble hangs from its own pivot, so it can swing (kept out of the baked mesh).
      const pend = new T.Group();
      pend.position.set(bx, 0, 0);
      const string = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 8, 4), std(0xc9a640));
      string.position.set(0, -4, 0);
      const bauble = new T.Mesh(new T.SphereGeometry(8.5, 20, 14), std(0xc81e2a, { roughness: 0.25, metalness: 0.3 }));
      bauble.position.set(0, -16, 0);
      const cap = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 3, 8), std(0xd4b24c, { roughness: 0.4, metalness: 0.6 }));
      cap.position.set(0, -8, 0);
      pend.add(string, bauble, cap);
      barm.add(btw, btip, pend);
      grp.userData.pend = pend;
      bb.add(barm);
      grp.add(bb);
      grp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      return grp;
    };

    const makeSnowman = (party = false) => {
      // Hand-made: three balls not quite stacked straight, the whole thing leaning a little,
      // twig arms at odd angles, and a battered top hat (at New Year, a party hat and a blower instead).
      const grp = new T.Group(), body = new T.Group();
      grp.add(body);
      body.rotation.set(0.03, -0.22, 0.13);
      const r1 = 52, r2 = 38, r3 = 27, y1 = r1 * 0.92, y2 = y1 + r1 * 0.78 + r2 * 0.72, y3 = y2 + r2 * 0.8 + r3 * 0.78;
      const balls = [[r1, 0, y1, 0, 0], [r2, 6, y2, -3, 0.12], [r3, -3, y3, 4, -0.1]].map(([r, x, y, z, ry]) => {
        const g = new T.Group();
        g.position.set(x, y, z);
        g.rotation.y = ry;
        g.add(new T.Mesh(fluff(new T.SphereGeometry(r, 40, 28), 1.2), snowMat));
        body.add(g);
        return g;
      });
      const [, mid, head] = balls;
      const coal = std(0x18181c, { roughness: 0.6 });
      const on = (g, r, dx, dy, size) => {
        const d = new T.Vector3(dx, dy, 1).normalize();
        const m = new T.Mesh(new T.SphereGeometry(size, 10, 8), coal);
        m.position.set(d.x * r, d.y * r, d.z * r);
        g.add(m);
      };
      [[-0.3, 0.42, 3.4], [0.34, 0.38, 3.1]].forEach(([dx, dy, sz]) => on(head, r3, dx, dy, sz));
      for (let i = 0; i < 5; i++) on(head, r3, -0.34 + i * 0.17, -0.1 - 0.1 * Math.sin((i / 4) * Math.PI) + (i === 3 ? 0.03 : 0), 2.1);
      [[0.04, 0.44], [-0.02, 0.1], [0.05, -0.25]].forEach(([dx, dy]) => on(mid, r2, dx, dy, 3.6));
      const nose = new T.Mesh(new T.ConeGeometry(5.5, 34, 16), std(0xe67e22, { roughness: 0.7 }));
      nose.geometry.rotateX(Math.PI / 2);
      nose.position.set(4, 3, r3 + 14);
      nose.rotation.set(0.08, 0.3, 0);
      head.add(nose);
      // Arms: fairly straight twigs, one higher and flatter than the other, each with a single small fork.
      const twig = std(0x5a3c22, { roughness: 1 });
      [[-1, 1.28, 0.25, 76], [1, 1.02, -0.2, 68]].forEach(([sd, ang, fwd, len]) => {
        const arm = new T.Group();
        const main = new T.Mesh(new T.CylinderGeometry(1.7, 3, len, 6), twig);
        main.position.y = len / 2;
        main.rotation.z = sd * 0.04;
        const br = new T.Mesh(new T.CylinderGeometry(0.9, 1.4, 18, 5), twig);
        br.position.set(-sd * 4, len * 0.74, 0); br.rotation.z = sd * 0.55;
        arm.add(main, br);
        arm.position.set(sd * r2 * 0.86, 6 + (sd < 0 ? 4 : -2), -3);
        arm.rotation.set(fwd, 0, -sd * ang);
        mid.add(arm);
      });
      const scarfMat = std(0xa8262c, { roughness: 1 });
      const scarf = new T.Mesh(new T.TorusGeometry(r3 * 0.68, 6.5, 12, 36), scarfMat);
      scarf.rotation.x = Math.PI / 2 - 0.12;
      scarf.rotation.y = 0.1;
      scarf.position.y = -r3 * 0.9;
      const tail = new T.Mesh(new T.BoxGeometry(13, 44, 4), scarfMat);
      tail.geometry.translate(0, -20, 0);
      tail.position.set(10, -r3 * 0.95, r3 * 0.68);
      head.add(scarf, tail);
      if (party) {
        // A striped party hat at a jaunty angle, with a pompom, and a party blower unrolled from the corner of his mouth.
        const stripes = canvasTex(256, 256, (g, cw, ch) => {
          g.fillStyle = '#f2c230'; g.fillRect(0, 0, cw, ch);
          g.fillStyle = '#d6336c';
          for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 48, 0); g.lineTo(i * 48 + 24, 0); g.lineTo(i * 48 + 24 + 90, ch); g.lineTo(i * 48 + 90, ch); g.fill(); }
          g.fillStyle = '#ffffff';
          for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((i * 71) % cw, (i * 113) % ch, 5, 0, Math.PI * 2); g.fill(); }
        });
        const hat = new T.Group();
        const cone = new T.Mesh(new T.ConeGeometry(17, 48, 36, 1, true), std(0xffffff, { map: stripes, roughness: 0.6, side: T.DoubleSide }));
        cone.position.y = 24;
        const pom = new T.Mesh(fluff(new T.SphereGeometry(6.5, 16, 12), 1), std(0xf4f1ea, { roughness: 1 }));
        pom.position.y = 49;
        const trim = new T.Mesh(new T.TorusGeometry(17, 2.6, 8, 32), std(0x3a7de0, { roughness: 0.8 }));
        trim.rotation.x = Math.PI / 2;
        hat.add(cone, pom, trim);
        hat.position.set(-2, r3 * 0.72, 0);
        hat.rotation.set(-0.12, 0, 0.32);
        head.add(hat);
        const blower = new T.Group();
        const mouthpiece = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 10, 10), std(0x3a7de0, { roughness: 0.6 }));
        mouthpiece.rotation.z = Math.PI / 2;
        mouthpiece.position.x = -5;
        const paper = new T.Mesh(new T.BoxGeometry(32, 8, 1.2), std(0xffffff, { map: stripes, roughness: 0.6 }));
        paper.position.x = -26;
        const tassel = new T.Mesh(new T.ConeGeometry(3.5, 9, 8), std(0xd6336c, { roughness: 0.8 }));
        tassel.rotation.z = Math.PI / 2;
        tassel.position.x = -46;
        blower.add(mouthpiece, paper, tassel);
        blower.position.set(-6, -8, r3 * 0.95);
        blower.rotation.set(0, 0.35, 0.22);
        head.add(blower);
        grp.scale.setScalar(1.22);
        grp.userData.tail = tail;
        return grp;
      }
      // The top hat, tipped back and to one side.
      const felt = std(0x1c1c22, { roughness: 0.75 });
      const hat = new T.Group();
      const brim = new T.Mesh(new T.CylinderGeometry(29, 29, 3, 32), felt);
      const crown = new T.Mesh(new T.CylinderGeometry(18, 19.5, 36, 28), felt);
      crown.position.y = 19;
      const band = new T.Mesh(new T.CylinderGeometry(19.8, 19.8, 7, 28), std(0x8a1f24, { roughness: 0.8 }));
      band.position.y = 5.5;
      hat.add(brim, crown, band);
      hat.position.set(2, r3 * 0.82, -2);
      hat.rotation.set(-0.14, 0.3, 0.16);
      head.add(hat);
      grp.scale.setScalar(1.22);
      grp.userData.tail = tail;
      return grp;
    };
    // Wind-sculpted drift: a patch of ground raised into ridges with a long windward slope and a steep lee,
    // fading out at its edges so it grows out of the snow under it.
    const makeDrift = (W, Dz, ridges) => {
      const geo = new T.PlaneGeometry(W, Dz, 220, 90);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 4);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), u = x / (W / 2), v = z / (Dz / 2), e = smooth((1 - u * u - v * v) * 2);
        let hm = 0;
        for (const [a, b, H, w1, w2] of ridges) {
          const xc = a * (W / 2) + b * z + 10 * Math.sin(z * 0.035 + a * 7), d = x - xc;
          const prof = d < 0 ? Math.exp(d / w1) : 1 - smooth(d / w2);
          hm = Math.max(hm, H * prof * (0.8 + 0.2 * Math.sin(z * 0.03 + a * 5)));
        }
        pos.setY(i, (hm + 3) * e);
        col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1;
        col[i * 4 + 3] = smooth(e * 2.4);
      }
      geo.setAttribute('color', new T.BufferAttribute(col, 4));
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, std(0xd4e0ee, { roughness: 1, vertexColors: true, transparent: true, envMapIntensity: 0.25 }));
      // Tipped towards us a little, so the ridges read from above rather than as a skyline.
      m.rotation.x = 0.42;
      return m;
    };
    // A bank of snow across the ground: barely there on the left, building up to the right, with soft
    // wind ripples on it.
    const makeBank = (W, Dz) => {
      const geo = new T.PlaneGeometry(W, Dz, 220, 90);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 4);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), u = x / (W / 2), v = z / (Dz / 2);
        const e = smooth((1 - u * u * 0.85 - v * v) * 1.8);
        // The crest wanders a little front to back, so it is not a straight ridge.
        const wob = 0.08 * Math.sin(z * 0.021 + 1.3) + 0.05 * Math.sin(z * 0.047 + 4.1);
        const ramp = Math.pow(smooth((u + 0.05 + wob) / 0.85), 2.6), tail = smooth((1.02 - u) / 0.42);
        const swell = 1 + 0.12 * Math.sin(u * 5.3 + z * 0.012) * Math.sin(z * 0.03 + u * 2);
        let rip = 0;
        for (const [a, k] of [[-0.12, 0.7], [0.14, 1], [0.38, 0.8]]) {
          const d = (x - (a * (W / 2) + 0.28 * z + 6 * Math.sin(z * 0.025 + a * 7))) / 38;
          rip += k * Math.exp(-d * d * (d < 0 ? 0.6 : 1.4));
        }
        // A smaller hump of snow on the way, before the big crest.
        const hd = (x - (0.1 * (W / 2) + 0.28 * z + 8 * Math.sin(z * 0.02 + 2))) / 58;
        const hump = Math.exp(-hd * hd * (hd < 0 ? 0.55 : 1.3)) * smooth((v + 1) / 0.5) * smooth((1 - v) / 0.5);
        pos.setY(i, (104 * ramp * tail * swell + 40 * hump + 7 * rip * smooth((u + 0.3) / 0.4) * tail + 1.5) * e);
        col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1;
        col[i * 4 + 3] = smooth(e * 2.2);
      }
      geo.setAttribute('color', new T.BufferAttribute(col, 4));
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, std(0xdbe5f1, { roughness: 1, vertexColors: true, transparent: true, envMapIntensity: 0.25 }));
      m.rotation.x = 0.1;
      return m;
    };
    const eggTex = ([c0, c1]) => canvasTex(256, 128, (g, cw, ch) => {
      g.fillStyle = c0; g.fillRect(0, 0, cw, ch);
      g.strokeStyle = c1; g.lineWidth = 9; g.lineJoin = 'round';
      g.beginPath();
      for (let x = 0; x <= cw; x += 16) g.lineTo(x, ch * 0.52 + ((x / 16) % 2 ? -9 : 9));
      g.stroke();
      g.fillStyle = c1;
      for (let x = 10; x < cw; x += 32) { g.beginPath(); g.arc(x, ch * 0.78, 5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x + 16, ch * 0.28, 4, 0, Math.PI * 2); g.fill(); }
    });
    const makeEgg = (cols, size) => {
      const pts = [];
      for (let i = 0; i <= 24; i++) { const th = (i / 24) * Math.PI; pts.push(new T.Vector2(Math.max(0.001, Math.sin(th) * 38 * (1 + 0.13 * Math.cos(th))), (1 - Math.cos(th)) * 50)); }
      const m = new T.Mesh(new T.LatheGeometry(pts, 40), std(0xffffff, { map: eggTex(cols), roughness: 0.45 }));
      const grp = new T.Group();
      grp.add(m);
      grp.scale.setScalar(size);
      return grp;
    };
    // What stands on the ground for each look, built when the look changes: [object, screen x, depth, shadow radius].
    let props = [];
    // Grouped on the left: a back row, a front row and one off to the side; one stacked on another.
    const PRESENT_SET = [
      [20, 0.1, [58, 42, 50, '#b3202a', 'stripes', '#d94a4a', '#f2d06b'], 0.45],
      [105, 0.1, [50, 62, 50, '#1f6e43', 'stars', '#f2d06b', '#d63a3a'], -0.35],
      [185, 0.1, [44, 34, 44, '#d6a531', 'stripes', '#f5e0a0', '#1f6e43'], 0.2],
      [55, 0.8, [58, 40, 50, '#3a5fb0', 'dots', '#e9eef3', '#f0f0f0'], 0.6],
      [140, 0.8, [36, 48, 36, '#b3202a', 'stars', '#f6e7b0', '#e9eef3'], -0.15],
      [220, 0.8, [40, 30, 40, '#6b3fa0', 'dots', '#f2d06b', '#f2d06b'], 0.35],
      [268, 0.45, [30, 26, 30, '#c9ced6', 'stripes', '#eef1f5', '#b3202a'], -0.5],
    ];
    const buildProps = (lk) => {
      propRoot.children.slice().forEach((c) => propRoot.remove(c));
      props = [];
      const place = (obj, sxStar, depth, shadow, lift = 0, zk = 40) => {
        const sx = X(sxStar), sy = groundAt(sx, depth), [wx, wy] = toWorld(sx, sy);
        obj.position.set(wx, wy + lift, depth * zk);
        propRoot.add(obj);
        props.push({ obj, sx, sy, shadow, lift });
      };
      // At Christmas the drift is shorter and further right, so its thin left edge stays clear of the presents.
      if (lk === 'winter') place(makeBank(800, 500), 570, 0.15, 0);
      if (lk === 'christmas') place(makeBank(660, 480), 660, 0.15, 0);
      // Sticking out of the drift on the right: its foot is buried.
      if (lk === 'christmas') {
        const sap = makeSapling(), pend = sap.userData.pend;
        sap.updateMatrixWorld(true);
        const pivot = new T.Vector3().setFromMatrixPosition(pend.matrixWorld), hang = new T.Quaternion();
        pend.getWorldQuaternion(hang);
        pend.parent.remove(pend);
        const tree = bake(sap), pg = new T.Group();
        pend.position.set(0, 0, 0);
        pend.quaternion.copy(hang);
        // The swing is about the tree's z axis (side to side as we see it), whatever way the branch points.
        const sw = new T.Group();
        sw.add(pend);
        pg.add(sw);
        pg.position.copy(pivot);
        tree.add(pg);
        tree.userData.sway = { pg, sw, pivot, ang: 0, vel: 0 };
        tree.scale.setScalar(2.1); tree.rotation.y = -0.4; place(tree, 800, 0.12, 0, 4);
      }
      if (lk === 'winter') place(makeSnowman(), 25, 0.15, 42);
      if (lk === 'newyear') place(makeSnowman(true), 25, 0.15, 42);
      // On Boxing Day the presents have been opened.
      const boxing = new Date().getMonth() === 11 && new Date().getDate() === 26;
      if (lk === 'christmas' && !boxing) PRESENT_SET.forEach(([x, dep, spec, rot, on]) => {
        const g = bake(makePresent(spec));
        g.rotation.y = rot;
        g.scale.setScalar(1.8);
        place(g, 150 + (x - 150) * 1.38, dep, on ? 0 : spec[0] * s * 1.38, (on || 0) * 1.8, 120);
      });
      if (lk === 'easter') [[300, 872, 0, 1.0, 0.6, -0.12], [660, 862, 1, 0.85, 1.0, 0.2], [110, 880, 2, 0.75, 1.3, 0.35], [470, 896, 3, 0.7, 1.6, -0.3]].forEach(([x, y, ci, size, d, tilt]) => {
        const egg = makeEgg(EGGS[ci], size);
        egg.userData = { pop: d, tilt, size };
        const sx = X(x), sy = Y(y), [wx, wy] = toWorld(sx, sy);
        egg.position.set(wx, wy, (y - 870) * 3);
        egg.rotation.y = rand(-0.8, 0.8);
        propRoot.add(egg);
        props.push({ obj: egg, sx, sy, shadow: 26 * size, egg: true });
      });
    };
    let lastPropT = 0;
    const stepProps = (t, on) => {
      const dtP = Math.min(0.05, Math.max(0, t - lastPropT)); lastPropT = t;
      const lit = 1 - 0.55 * night;
      propHemi.intensity = 0.7 * lit; propKey.intensity = 1.9 * lit;
      props.forEach((p) => {
        if (p.egg) {
          const k = easeOutBack(clamp01((t - p.obj.userData.pop) / 0.7)), wig = on('wiggle');
          p.obj.scale.setScalar(Math.max(0.001, k) * (p.obj.userData.size || 1));
          p.obj.children[0].rotation.z = p.obj.userData.tilt + wig * 0.2 * Math.sin(t * 20 + p.sx);
        }
        if (p.obj.userData.tail) p.obj.userData.tail.rotation.z = 0.15 + Math.sin(t * 1.6) * 0.12 * breeze(t, p.sx);
        const sway = p.obj.userData.sway;
        if (sway) {
          // The sapling in the blizzard: it bends right over with the wind in gusts and shivers; the bauble swings on its
          // string, pushed by the bend and jiggled by the gusts, and settles after.
          const bz = on('blizzard');
          const bend = bz * (0.55 + 0.3 * Math.sin(t * 1.9) * Math.sin(t * 0.7 + 1)) + bz * 0.06 * Math.sin(t * 13);
          const db = (bend - (sway.bend || 0)) / Math.max(dtP, 0.001);
          sway.bend = bend;
          treeBend.value = bend;
          const h = clamp01(sway.pivot.y / 190) ** 2;
          sway.pg.position.set(sway.pivot.x + bend * 46 * h, sway.pivot.y - bend * bend * 10 * h * clamp01(sway.pivot.y / 190), sway.pivot.z);
          const target = 0.5 * bz + 0.18 * bz * Math.sin(t * 9.5);
          sway.vel += ((target - sway.ang) * 40 - sway.vel * 2.2 - db * 0.9) * dtP;
          sway.ang += sway.vel * dtP;
          sway.sw.rotation.z = sway.ang;
        }
      });
    };

    const zAxis = new T.Vector3(0, 0, 1), yAxis = new T.Vector3(0, 1, 0), tg = new T.Vector3();
    const santaR = (u, a) => (86 * Math.pow(1 - u, 0.9) + 10) * (1 + 0.035 * Math.sin(7 * a + u * 18));
    const witchR = (u, a) => (72 * Math.pow(1 - u, 0.95) + 1.2) * (1 + 0.05 * Math.sin(5 * a + u * 13));
    const shapeSanta = (t, dt) => {
      // The floppy end lags behind the point when it moves, and bounces off the arm.
      const p = top.mesh.position, R = hatRoot.rotation;
      if (dt > 0) {
        const vx = (p.x - lastP.x) / dt, vy = (p.y - lastP.y) / dt, vz = (p.z - lastP.z) / dt;
        const ax = Math.max(-4000, Math.min(4000, (vx - lastV.x) / dt)), ay = Math.max(-4000, Math.min(4000, (vy - lastV.y) / dt)), az = Math.max(-4000, Math.min(4000, (vz - lastV.z) / dt));
        lastV.set(vx, vy, vz);
        // The end lags behind as the star turns: where it would hang if it trailed the turn.
        rv.set((R.x - lastR.x) / dt, (R.y - lastR.y) / dt, (R.z - lastR.z) / dt);
        aim.set(-rv.z * 260, rv.x * 260 + Math.abs(rv.y) * 40, rv.y * 420);
        // A soft, lightly damped spring, so it overshoots and swings a little before settling.
        tipV.x += (16 * (aim.x - tip.x) - 2.4 * tipV.x - ax * 1.4) * dt;
        tipV.y += (16 * (aim.y - tip.y) - 2.4 * tipV.y - ay * 1.4 - 20) * dt;
        tipV.z += (16 * (aim.z - tip.z) - 2.4 * tipV.z - az * 1.4) * dt;
        tip.addScaledVector(tipV, dt);
        if (tip.y < -10) { tip.y = -10; tipV.y = Math.abs(tipV.y) * 0.3; }
        if (tip.length() > 150) tip.setLength(150);
      }
      lastP.copy(p);
      lastR.set(R.x, R.y, R.z);
      const sway = Math.sin(t * 1.15);
      const pts = santaCtl.map(([x, y, z], i) => {
        const wt = Math.max(0, (i - 4) / 5);
        const v = L(x + sway * 6 * wt, y + Math.sin(t * 1.7) * 2 * wt, z);
        return v.addScaledVector(tip, wt * wt);
      });
      const spine = new T.CatmullRomCurve3(pts, false, 'centripetal').getSpacedPoints(SEG);
      shapeTube(T, santaBody.geometry, spine, santaR);
      santaBrim.position.copy(spine[0]);
      santaBrim.quaternion.setFromUnitVectors(zAxis, tg.subVectors(spine[3], spine[0]).normalize());
      santaBobble.position.copy(spine[SEG]).addScaledVector(tg.subVectors(spine[SEG], spine[SEG - 2]).normalize(), 14);
    };
    const shapeWitch = (t) => {
      const pts = witchCtl.map(([x, y, z], i) => L(x + Math.sin(t * 1.3) * 5 * Math.pow(i / 6, 2), y, z));
      const spine = new T.CatmullRomCurve3(pts, false, 'centripetal').getSpacedPoints(SEG);
      shapeTube(T, witchBody.geometry, spine, witchR);
      shapeTube(T, witchBand.geometry, spine.slice(1, 10), (u, a) => witchR(u, a) + 1.8, 1 / SEG, 9 / SEG);
      witchBrim.position.copy(spine[0]);
      witchBrim.quaternion.setFromUnitVectors(yAxis, tg.subVectors(spine[3], spine[0]).normalize());
      buckle.position.copy(spine[5]).add(new T.Vector3(0, 0, witchR(5 / SEG, Math.PI / 2) + 3));
      buckle.rotation.set(0, 0, Math.PI / 4);
    };

    // ---- Edges and spots on the paint.
    // Upward edges with paint inside, and (less snow, in clumps) those of the bare glass, such as the top point's.
    const up = (nx, ny) => ny < -0.25;
    const caps = edgeRuns(up, painted).concat(edgeRuns(up, (x, y) => !painted(x, y)).map((e) => ({ ...e, bare: true }))).map((e, ei) => {
      const n = Math.max(3, Math.round(e.len / 6)), flat = -e.ny, pts = [];
      for (let i = 0; i <= n; i++) {
        const f = i / n;
        // Level edges hold an even blanket; slopes hold clumps with gaps; bare glass a thinner, broken line.
        const patch = e.bare
          ? (flat > 0.7 ? 0.55 + 0.2 * Math.sin(i * 1.3 + ei * 2.7) : 0.6 * clamp01(Math.sin(i * 0.6 + ei * 1.9) * 1.4 - 0.15))
          : flat > 0.7
          ? 0.8 + 0.2 * Math.sin(i * 1.7 + ei * 3.1)
          : clamp01(Math.sin(i * 0.55 + ei * 2.3) * 1.3 - 0.2) * (0.7 + 0.3 * Math.sin(i * 2.1 + ei));
        pts.push({ x: e.a[0] + (e.b[0] - e.a[0]) * f, y: e.a[1] + (e.b[1] - e.a[1]) * f, w: patch * Math.pow(Math.sin(Math.PI * f), 0.35) });
      }
      return { ...e, flat, pts };
    });
    const ledges = caps.filter((c) => c.flat > 0.6 && !c.bare);
    const drips = edgeRuns((nx, ny) => ny > 0.45, painted);
    const randomPaint = (minGap, others) => {
      for (let tries = 0; tries < 400; tries++) {
        const x = rand(40, 760), y = rand(40, 730);
        if (!painted(x, y) || !painted(x + 8, y) || !painted(x - 8, y) || !painted(x, y + 8)) continue;
        if (y < topY + 120 && Math.abs(x - 400) < 110) continue;
        if (others.some((o) => Math.hypot(o.sx - x, o.sy - y) < minGap)) continue;
        return { sx: x, sy: y, k: pieceAt(x, y) };
      }
      return null;
    };

    // ---- 2D helpers, in screen pixels.
    const shape = (g, fill, stroke, width, build) => {
      g.beginPath();
      build();
      g.fillStyle = fill;
      g.fill();
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
    };
    const drawFlower = (f, t, rain) => {
      const age = t - f.born;
      if (age <= 0) return;
      const close = clamp01((t - f.dies) / 1.4);
      const open = easeOutBack(clamp01(age / 1.4)) * (1 - close) * (1 - 0.3 * rain), grow = clamp01(age / 0.8) * (1 - close);
      const [kind, col, mid] = f.fl;
      const [x, y] = proj(f.k, f.sx, f.sy, 24);
      const g = fc;
      g.save();
      g.translate(x, y);
      g.scale(s * f.size * 2.1, s * f.size * 2.1);
      g.rotate(Math.sin(t * 1.3 + f.spin) * 0.08 + jolt * 0.35 * Math.sin(t * 12 + f.spin) + ringAt(f.sx, f.sy) * 0.3);
      { const rb = 1 + 0.18 * ringAt(f.sx, f.sy); g.scale(rb, rb); }
      // Two slim leaves behind the flower, pointing down either side, just their tips showing past the petals: broader
      // and grey-green for tulips, straps for daffodils, thin with a pale stripe for crocuses.
      const LEAF = { tulip: ['#5f8f5a', 3.4, 11], daffodil: ['#4f8f3a', 2.4, 12], crocus: ['#3f7f30', 1.5, 11] }[kind];
      [-0.5, 0.5].forEach((a) => {
        g.save();
        g.rotate(Math.PI + a);
        g.fillStyle = LEAF[0];
        g.beginPath();
        g.ellipse(0, -LEAF[2] * grow, LEAF[1], Math.max(0.1, LEAF[2] * grow), 0, 0, Math.PI * 2);
        g.fill();
        if (kind === 'crocus') { g.fillStyle = 'rgba(240,250,230,0.7)'; g.fillRect(-0.4, -2 * LEAF[2] * grow, 0.8, 2 * LEAF[2] * grow); }
        g.restore();
      });
      g.rotate(f.spin + age * 0.1);
      const o = Math.max(0.01, open), w = Math.max(0.3, o);
      // Shading, like the summer flowers: each petal deeper towards the middle and lighter at its tip.
      const tone = (hex, k) => {
        const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
        return `rgb(${c.map((v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)).join(',')})`;
      };
      const shade = (len, base = -0.3, tip = 0.3) => {
        const gr = g.createLinearGradient(0, 0, 0, -len);
        gr.addColorStop(0, tone(col, base)); gr.addColorStop(0.55, col); gr.addColorStop(1, tone(col, tip));
        return gr;
      };
      // A pointed petal along -y, len long and wid wide.
      const petal = (len, wid) => {
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(wid, -len * 0.3, wid * 0.8, -len * 0.8, 0, -len);
        g.bezierCurveTo(-wid * 0.8, -len * 0.8, -wid, -len * 0.3, 0, 0);
      };
      if (kind === 'daffodil') {
        // Six pointed petals round a frilled trumpet, deeper in colour.
        for (let i = 0; i < 6; i++) {
          g.save(); g.rotate((i / 6) * Math.PI * 2);
          petal(17 * o, 7.5 * w); g.fillStyle = shade(17 * o, -0.22, 0.35); g.fill();
          g.strokeStyle = 'rgba(170,130,20,0.35)'; g.lineWidth = 0.8; g.stroke();
          g.restore();
        }
        const r = 7.5 * Math.min(1, o), tg = g.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r * 1.1);
        tg.addColorStop(0, tone(mid, 0.35)); tg.addColorStop(0.6, mid); tg.addColorStop(1, tone(mid, -0.25));
        g.fillStyle = tg;
        g.beginPath();
        for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, rr = r * (1 + 0.1 * Math.sin(i * Math.PI)); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.fill();
        g.strokeStyle = 'rgba(150,80,0,0.45)'; g.lineWidth = 0.9; g.stroke();
        g.fillStyle = 'rgba(150,80,0,0.35)';
        g.beginPath(); g.arc(0, 0, r * 0.5, 0, Math.PI * 2); g.fill();
      } else if (kind === 'tulip') {
        // A cup of six broad, rounded petals, three outer and three inner, and a dark heart with stamens.
        [[0, 15, 10, 1], [Math.PI / 3, 12, 8.5, 0.86]].forEach(([r0, len, wid, sh]) => {
          for (let i = 0; i < 3; i++) {
            g.save(); g.rotate(r0 + (i / 3) * Math.PI * 2);
            g.beginPath(); g.ellipse(0, -len * o * 0.5, wid * w, len * o * 0.55, 0, 0, Math.PI * 2);
            g.fillStyle = shade(len * o, -0.35, 0.25); g.fill();
            g.fillStyle = `rgba(0,0,0,${0.12 * (1 - sh) + 0.04})`; g.fill();
            g.strokeStyle = 'rgba(80,10,20,0.3)'; g.lineWidth = 0.8; g.stroke();
            g.restore();
          }
        });
        g.fillStyle = mid;
        g.beginPath(); g.arc(0, 0, 4.2 * Math.min(1, o), 0, Math.PI * 2); g.fill();
        g.fillStyle = '#2a1a10';
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; g.beginPath(); g.ellipse(Math.cos(a) * 3, Math.sin(a) * 3, 1.1, 1.1, 0, 0, Math.PI * 2); g.fill(); }
      } else {
        // Crocus: six slender pointed petals (the inner three paler), feathered veins, and a bright orange stigma.
        for (let i = 0; i < 6; i++) {
          g.save(); g.rotate((i / 6) * Math.PI * 2);
          petal((i % 2 ? 14 : 16) * o, 5.5 * w);
          g.fillStyle = shade((i % 2 ? 14 : 16) * o, -0.3, 0.3); g.fill();
          if (i % 2) { g.fillStyle = 'rgba(255,255,255,0.18)'; g.fill(); }
          g.strokeStyle = 'rgba(60,20,90,0.3)'; g.lineWidth = 0.8; g.stroke();
          g.beginPath(); g.moveTo(0, -1); g.lineTo(0, -9 * o); g.stroke();
          g.restore();
        }
        g.strokeStyle = mid; g.lineWidth = 1.6; g.lineCap = 'round';
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 5 * Math.min(1, o), Math.sin(a) * 5 * Math.min(1, o)); g.stroke(); }
        g.fillStyle = '#f6d23a';
        g.beginPath(); g.arc(0, 0, 1.8, 0, Math.PI * 2); g.fill();
      }
      // Catching the shine as it passes: a little four-pointed glint on the petals.
      const gl = shineAt(f.sx, f.sy) * o;
      if (gl > 0.05) {
        g.rotate(-(f.spin + age * 0.1));
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = `rgba(255,255,255,${0.9 * gl})`;
        g.beginPath();
        g.moveTo(-6, -8); g.lineTo(-5, -5.5); g.lineTo(-2.5, -4.5); g.lineTo(-5, -3.5); g.lineTo(-6, -1); g.lineTo(-7, -3.5); g.lineTo(-9.5, -4.5); g.lineTo(-7, -5.5);
        g.closePath(); g.fill();
        g.globalCompositeOperation = 'source-over';
      }
      g.restore();
    };
    const drawHead = (st, o, sz) => {
      const g = fc;
      if (st.kind === 'daffodil') {
        // Nodding to one side: six petals seen at an angle, and the trumpet pointing out of them.
        const side = st.spin > Math.PI ? 1 : -1, R = sz * 0.52 * o, w = sz * 0.15 * o, T = sz * 0.4 * o;
        g.save();
        g.rotate(side * 1.2);
        g.strokeStyle = '#5e8a34'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -sz * 0.14); g.stroke();
        g.translate(0, -sz * 0.16);
        for (let i = 0; i < 6; i++) {
          g.save();
          g.scale(1, 0.5);
          g.rotate(st.spin + (i / 6) * Math.PI * 2);
          g.beginPath(); g.ellipse(0, -R * 0.5, R * 0.24, R * 0.52, 0, 0, Math.PI * 2);
          g.fillStyle = st.col; g.fill();
          g.strokeStyle = 'rgba(170,130,20,0.35)'; g.lineWidth = 0.6; g.stroke();
          g.restore();
        }
        g.fillStyle = st.mid;
        g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.lineTo(w * 1.3, -T); g.lineTo(-w * 1.3, -T); g.closePath(); g.fill();
        g.beginPath();
        for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI * 2, r = 1 + 0.12 * Math.sin(i * Math.PI); g.lineTo(Math.cos(a) * w * 1.45 * r, -T + Math.sin(a) * w * 0.5 * r); }
        g.fill();
        g.strokeStyle = 'rgba(150,80,0,0.5)'; g.lineWidth = 0.7; g.stroke();
        g.fillStyle = 'rgba(150,80,0,0.45)';
        g.beginPath(); g.ellipse(0, -T, w * 0.9, w * 0.28, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      } else if (st.kind === 'crocus') {
        // An upright goblet of pointed petals that splay a little as it opens, the orange stigma showing.
        const h = sz * 0.72, sp = 0.12 + 0.3 * o;
        [[-sp, 0.85], [sp, 0.85], [0, 1]].forEach(([a, k]) => {
          g.save();
          g.rotate(a);
          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(sz * 0.2 * k, -h * 0.25, sz * 0.18 * k, -h * 0.8, 0, -h * k);
          g.bezierCurveTo(-sz * 0.18 * k, -h * 0.8, -sz * 0.2 * k, -h * 0.25, 0, 0);
          g.fillStyle = st.col; g.fill();
          if (a === 0) { g.fillStyle = 'rgba(255,255,255,0.15)'; g.fill(); }
          g.strokeStyle = 'rgba(60,20,90,0.35)'; g.lineWidth = 0.6; g.stroke();
          g.beginPath(); g.moveTo(0, -h * 0.1); g.lineTo(0, -h * 0.55 * k); g.stroke();
          g.restore();
        });
        if (o > 0.4) {
          g.strokeStyle = '#f08a1a'; g.lineWidth = 1.2; g.lineCap = 'round';
          [-0.3, 0, 0.3].forEach((a) => { g.beginPath(); g.moveTo(0, -h * 0.45); g.lineTo(Math.sin(a) * sz * 0.12, -h * 0.45 - Math.cos(a) * sz * 0.16 * o); g.stroke(); });
        }
      } else if (st.kind === 'poppy') {
        // Four papery petals cupped round a dark centre, each with a black blotch at its base.
        for (let i = 0; i < 4; i++) {
          g.save();
          g.rotate(st.spin + i * Math.PI / 2 + (i % 2) * 0.12);
          const pr = sz * 0.62 * o, gr = g.createRadialGradient(0, 0, 0, 0, -sz * 0.4 * o, pr * 1.3);
          gr.addColorStop(0, '#1d0d0c');
          gr.addColorStop(0.22, '#8f0f12');
          gr.addColorStop(0.6, '#d8261c');
          gr.addColorStop(1, '#ee4a32');
          g.fillStyle = gr;
          g.globalAlpha = 0.93;
          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(-pr * 1.1, -pr * 0.2, -pr * 0.95, -pr * 1.55, -pr * 0.1, -pr * 1.45);
          g.quadraticCurveTo(pr * 0.15, -pr * 1.6, pr * 0.35, -pr * 1.42);
          g.bezierCurveTo(pr * 1.1, -pr * 1.3, pr * 1.05, -pr * 0.15, 0, 0);
          g.fill();
          g.globalAlpha = 1;
          g.strokeStyle = 'rgba(110,10,10,0.35)';
          g.lineWidth = 0.6;
          g.stroke();
          g.restore();
        }
        g.fillStyle = '#2d3a22';
        g.beginPath(); g.arc(0, 0, sz * 0.17 * o, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#16120e';
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * sz * 0.24 * o, Math.sin(a) * sz * 0.24 * o, 0.9, 0, Math.PI * 2); g.fill(); }
      } else if (st.kind === 'daisy') {
        // Ox-eye daisy: a ring of thin white petals and a domed yellow middle.
        const n = 18;
        for (let i = 0; i < n; i++) {
          g.save();
          g.rotate(st.spin + (i / n) * Math.PI * 2);
          g.fillStyle = i % 2 ? '#fbfbf6' : '#f1f1ea';
          g.strokeStyle = 'rgba(140,140,125,0.45)';
          g.lineWidth = 0.5;
          g.beginPath();
          g.ellipse(0, -sz * 0.52 * o, sz * 0.1 * Math.max(0.4, o), sz * 0.36 * o, 0, 0, Math.PI * 2);
          g.fill(); g.stroke();
          g.restore();
        }
        const gr = g.createRadialGradient(-sz * 0.06, -sz * 0.06, 0, 0, 0, sz * 0.24);
        gr.addColorStop(0, '#ffd84a');
        gr.addColorStop(0.7, '#e7a914');
        gr.addColorStop(1, '#b97f0c');
        g.fillStyle = gr;
        g.beginPath(); g.arc(0, 0, sz * 0.24 * Math.max(0.5, o), 0, Math.PI * 2); g.fill();
      } else if (st.kind === 'seedhead') {
        // A spent coneflower: the cone gone dark and a few dry petals hanging off it.
        [2.7, 3.2, 3.7, 2.3].forEach((a, i) => {
          g.save(); g.rotate(a + Math.sin(st.ph + i) * 0.15);
          g.fillStyle = i % 2 ? '#8a6a3a' : '#7a5a30';
          g.beginPath(); g.ellipse(0, -sz * 0.42, sz * 0.06, sz * 0.26, 0.1, 0, Math.PI * 2); g.fill();
          g.restore();
        });
        const cg = g.createRadialGradient(-sz * 0.07, -sz * 0.1, 0, 0, 0, sz * 0.26);
        cg.addColorStop(0, '#7a5530'); cg.addColorStop(1, '#2e1d0e');
        g.fillStyle = cg;
        g.beginPath(); g.arc(0, 0, sz * 0.26, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(160,120,70,0.7)';
        for (let i = 0; i < 22; i++) { const a = i * 2.39996, r = sz * 0.23 * Math.sqrt((i + 0.5) / 22); g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.6, 0, Math.PI * 2); g.fill(); }
      } else if (st.kind === 'bronze') {
        // A rudbeckia going over: bronze and rust petals, a few already gone, round a dark cone.
        const n = 13;
        for (let i = 0; i < n; i++) {
          if (!st.fresh && (i * 7 + Math.round(st.ph * 3)) % 5 === 0) continue;
          const a = (i / n) * Math.PI * 2 + st.spin, down = Math.max(0, -Math.cos(a));
          g.save(); g.rotate(a);
          const len = sz * (0.42 + 0.14 * down), r0 = sz * 0.17;
          const gr = g.createLinearGradient(0, -r0, 0, -r0 - len);
          gr.addColorStop(0, '#8a3a12'); gr.addColorStop(0.4, '#c0662a'); gr.addColorStop(1, '#e0a040');
          g.fillStyle = gr;
          g.beginPath(); g.ellipse(0, -r0 - len / 2, sz * 0.11, len / 2, 0, 0, Math.PI * 2); g.fill();
          g.restore();
        }
        const cg = g.createRadialGradient(-sz * 0.06, -sz * 0.08, 0, 0, 0, sz * 0.22);
        cg.addColorStop(0, '#5a3418'); cg.addColorStop(1, '#1e1008');
        g.fillStyle = cg;
        g.beginPath(); g.arc(0, 0, sz * 0.22, 0, Math.PI * 2); g.fill();
      } else if (st.kind === 'aster') {
        // Michaelmas daisy: the last flowers of the year, lilac with a gold eye.
        const n = 22;
        for (let i = 0; i < n; i++) {
          g.save(); g.rotate(st.spin + (i / n) * Math.PI * 2);
          g.fillStyle = i % 2 ? '#b8a2e6' : '#a28ad6';
          g.beginPath(); g.ellipse(0, -sz * 0.48, sz * 0.06, sz * 0.3, 0, 0, Math.PI * 2); g.fill();
          g.restore();
        }
        g.fillStyle = '#e4b02a';
        g.beginPath(); g.arc(0, 0, sz * 0.18, 0, Math.PI * 2); g.fill();
      } else if (st.kind === 'plume') {
        // A grass gone to seed: a soft buff plume nodding at the top.
        for (let j = 0; j < 11; j++) {
          g.fillStyle = j % 2 ? 'rgba(226,206,160,0.9)' : 'rgba(205,182,130,0.9)';
          g.beginPath(); g.ellipse(Math.sin(j * 1.7) * sz * 0.05 + (j % 2 ? 1 : -1) * sz * 0.05, -j * sz * 0.085, sz * 0.07, sz * 0.13, (j % 2 ? 0.4 : -0.4), 0, Math.PI * 2); g.fill();
        }
      } else if (st.kind === 'wilted') {
        // A daisy past its best: fewer petals, browning, all hanging down.
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * (0.55 + 0.9 * (i / 8)) + Math.sin(st.ph + i) * 0.08;
          g.save(); g.rotate(a);
          g.fillStyle = i % 3 ? '#d8caa4' : '#bfa877';
          g.beginPath(); g.ellipse(0, -sz * 0.45, sz * 0.08, sz * 0.3, 0, 0, Math.PI * 2); g.fill();
          g.restore();
        }
        g.fillStyle = '#9c7a2e';
        g.beginPath(); g.arc(0, 0, sz * 0.19, 0, Math.PI * 2); g.fill();
      } else if (st.kind === 'echinacea') {
        // Coneflower: narrow mauve-pink petals that droop, round a raised spiky orange-brown cone.
        const n = 14;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + st.spin * 0.2, down = Math.max(0, -Math.cos(a));
          g.save();
          g.rotate(a);
          const len = sz * (0.5 + 0.22 * down) * o, r0 = sz * 0.18;
          const gr = g.createLinearGradient(0, -r0, 0, -r0 - len);
          gr.addColorStop(0, '#9c3d84'); gr.addColorStop(0.5, '#d074b4'); gr.addColorStop(1, '#eba0d0');
          g.fillStyle = gr;
          g.beginPath();
          g.moveTo(-sz * 0.05, -r0);
          g.quadraticCurveTo(-sz * 0.12, -r0 - len * 0.6, -sz * 0.03, -r0 - len);
          g.lineTo(0, -r0 - len * 0.94);
          g.lineTo(sz * 0.03, -r0 - len);
          g.quadraticCurveTo(sz * 0.12, -r0 - len * 0.6, sz * 0.05, -r0);
          g.closePath();
          g.fill();
          g.restore();
        }
        const cr = sz * 0.27 * Math.max(0.5, o), cg = g.createRadialGradient(-cr * 0.3, -cr * 0.45, 0, 0, -cr * 0.1, cr);
        cg.addColorStop(0, '#f0a040'); cg.addColorStop(0.55, '#c0601c'); cg.addColorStop(1, '#6a300e');
        g.fillStyle = cg;
        g.beginPath(); g.arc(0, -cr * 0.12, cr, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,190,90,0.85)';
        for (let i = 0; i < 26; i++) { const a = i * 2.39996, r = cr * 0.92 * Math.sqrt((i + 0.5) / 26); g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r - cr * 0.12, 0.7, 0, Math.PI * 2); g.fill(); }
      } else if (st.kind === 'rudbeckia') {
        // Black-eyed Susan: golden petals, darker at the base, round a near-black dome.
        const n = 13;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + st.spin, down = Math.max(0, -Math.cos(a));
          g.save();
          g.rotate(a);
          const len = sz * (0.44 + 0.1 * down) * o, r0 = sz * 0.17, wd = sz * 0.13 * Math.max(0.4, o);
          const gr = g.createLinearGradient(0, -r0, 0, -r0 - len);
          gr.addColorStop(0, '#c86f08'); gr.addColorStop(0.35, '#f0a514'); gr.addColorStop(1, '#fcc93a');
          g.fillStyle = gr;
          g.beginPath(); g.ellipse(0, -r0 - len / 2, wd, len / 2, 0, 0, Math.PI * 2); g.fill();
          g.strokeStyle = 'rgba(170,95,5,0.35)'; g.lineWidth = 0.5;
          g.beginPath(); g.moveTo(0, -r0); g.lineTo(0, -r0 - len * 0.85); g.stroke();
          g.restore();
        }
        const cr = sz * 0.22 * Math.max(0.5, o), cg = g.createRadialGradient(-cr * 0.35, -cr * 0.4, 0, 0, 0, cr);
        cg.addColorStop(0, '#6e4220'); cg.addColorStop(0.6, '#3a2010'); cg.addColorStop(1, '#1c0f06');
        g.fillStyle = cg;
        g.beginPath(); g.arc(0, 0, cr, 0, Math.PI * 2); g.fill();
      } else if (st.kind === 'rose') {
        // A garden rose seen from above: an outer ring of broad petals, a tighter inner ring and a curled heart.
        const ring = (n, dist, rx, ry, c0, c1, off) => {
          for (let i = 0; i < n; i++) {
            g.save();
            g.rotate(st.spin + off + (i / n) * Math.PI * 2);
            const gr = g.createRadialGradient(0, 0, 0, 0, -dist, rx * 1.4);
            gr.addColorStop(0, c0); gr.addColorStop(1, c1);
            g.fillStyle = gr;
            g.beginPath(); g.ellipse(0, -dist, rx, ry, 0, 0, Math.PI * 2); g.fill();
            g.strokeStyle = 'rgba(255,200,215,0.55)'; g.lineWidth = 0.7;
            g.beginPath(); g.ellipse(0, -dist, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
            g.restore();
          }
        };
        ring(5, sz * 0.36 * o, sz * 0.36 * o, sz * 0.3 * o, '#7e1030', '#d8456a', 0);
        ring(5, sz * 0.25 * o, sz * 0.27 * o, sz * 0.22 * o, '#6e0d2a', '#c4345a', 0.63);
        ring(4, sz * 0.14 * o, sz * 0.19 * o, sz * 0.15 * o, '#600a24', '#b02a50', 0.3);
        const cr = sz * 0.13 * Math.max(0.4, o);
        const cg = g.createRadialGradient(0, 0, 0, 0, 0, cr);
        cg.addColorStop(0, '#4e0619'); cg.addColorStop(1, '#9a1f44');
        g.fillStyle = cg;
        g.beginPath(); g.arc(0, 0, cr, 0, Math.PI * 2); g.fill();
        // The tight curl at the heart.
        g.strokeStyle = 'rgba(240,140,170,0.7)'; g.lineWidth = 0.8;
        g.beginPath();
        for (let a = 0; a < Math.PI * 5; a += 0.2) { const r = cr * (1 - a / (Math.PI * 5)); g.lineTo(Math.cos(a + st.spin) * r, Math.sin(a + st.spin) * r); }
        g.stroke();
      } else {
        // Cornflower: ragged blue florets with toothed ends round a dark middle.
        const n = 10;
        for (let i = 0; i < n; i++) {
          g.save();
          g.rotate(st.spin + (i / n) * Math.PI * 2 + (i % 2) * 0.1);
          const r0 = sz * 0.15, r1 = sz * (0.72 + (i % 3) * 0.06) * o, wd = sz * 0.2 * o;
          const gr = g.createLinearGradient(0, -r0, 0, -r1);
          gr.addColorStop(0, '#24398f');
          gr.addColorStop(1, '#5b8cf0');
          g.fillStyle = gr;
          g.beginPath();
          g.moveTo(-wd * 0.25, -r0);
          g.lineTo(-wd * 0.55, -r1 * 0.92);
          for (let j = 0; j <= 4; j++) g.lineTo(-wd * 0.55 + (wd * 1.1 * j) / 4, -r1 * (j % 2 ? 0.86 : 1));
          g.lineTo(wd * 0.25, -r0);
          g.closePath();
          g.fill();
          g.restore();
        }
        g.fillStyle = '#2a2a5a';
        g.beginPath(); g.arc(0, 0, sz * 0.17 * Math.max(0.5, o), 0, Math.PI * 2); g.fill();
      }
    };
    const drawStem = (st, t) => {
      const age = t - st.born;
      if (age <= 0) { st.tip = null; return; }
      const g = fc, grow = easeOut(age / 2.6), o = smooth((age - 2.3) / 1.8);
      st.open = o;
      const [bx, by] = st.ground ? [st.gx, st.gy] : proj(st.k, st.sx, st.sy, 22);
      const L = st.len * s * grow;
      // A breeze from the left that comes and goes, reaching the stems on the left a moment sooner.
      const bz = breeze(t, bx) * (st.dry ? 0.7 : 1), dr = st.droop || 0;
      const ang = st.lean + dr + bz * 0.22 - 0.08 + Math.sin(t * 1.7 + st.ph) * 0.045 * (0.4 + bz) + Math.sin(t * 4.3 + st.ph * 3) * 0.018 * bz + (st.ground ? 0 : jolt * 0.3 * Math.sin(t * 10 + st.ph) + ringAt(st.sx, st.sy) * 0.25);

      const tx = bx + Math.sin(ang) * L, ty = by - Math.cos(ang) * L;
      const cx = bx + Math.sin((ang - dr) * 0.4 + dr * 0.25) * L * 0.5 + st.bend * L * 0.12, cy = by - L * 0.52;
      const Q = (u) => [(1 - u) * (1 - u) * bx + 2 * u * (1 - u) * cx + u * u * tx, (1 - u) * (1 - u) * by + 2 * u * (1 - u) * cy + u * u * ty];
      st.tip = [tx, ty];
      g.save();
      g.lineCap = 'round';
      g.strokeStyle = st.dry ? '#8b7a44' : '#3d6a25'; g.lineWidth = st.kind === 'plume' ? 1.4 : st.ground ? 2.8 : 2.4;
      g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(cx, cy, tx, ty); g.stroke();
      g.strokeStyle = st.dry ? 'rgba(200,180,120,0.6)' : 'rgba(150,200,105,0.7)'; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(bx - 0.6, by); g.quadraticCurveTo(cx - 0.6, cy, tx - 0.6, ty); g.stroke();
      // Daffodils and crocuses: long strap leaves straight up from the ground beside the stem, not on it.
      if (st.kind === 'daffodil' || st.kind === 'crocus') {
        const LH = st.kind === 'daffodil' ? 0.7 : 1.15, LW = st.kind === 'daffodil' ? 2.6 : 1.6;
        [[-1, 0.9, 0.16], [1, 0.75, 0.24], [-1, 0.6, 0.34]].forEach(([sd, hk, tilt], i) => {
          const lh = st.len * s * LH * hk * smooth(grow * 1.3 - i * 0.1), la = sd * tilt + bz * 0.18 + Math.sin(t * 1.9 + st.ph + i) * 0.03;
          if (lh <= 0) return;
          const lx = bx + Math.sin(la) * lh, ly = by - Math.cos(la) * lh, mx = bx + Math.sin(la * 0.5) * lh * 0.5 + sd * 2, my = by - lh * 0.55;
          g.fillStyle = i === 1 ? '#5c9a3c' : '#4a8a32';
          g.beginPath();
          g.moveTo(bx - LW, by);
          g.quadraticCurveTo(mx - LW, my, lx + sd * lh * 0.12, ly + lh * 0.02);
          g.quadraticCurveTo(mx + LW, my, bx + LW, by);
          g.fill();
          if (st.kind === 'crocus') { g.strokeStyle = 'rgba(235,245,220,0.7)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(mx, my, lx + sd * lh * 0.1, ly + lh * 0.04); g.stroke(); }
        });
      }
      // Leaves unfurl as the stem passes them.
      [[0.22, 1], [0.42, -1], [0.6, 1]].forEach(([u, side], i) => {
        if ((st.kind === 'cornflower' && i === 2) || st.kind === 'plume' || st.kind === 'crocus' || st.kind === 'daffodil') return;
        const lk = smooth((grow - u) / 0.35);
        if (lk <= 0) return;
        const [lx, ly] = Q(u * 0.98), len = st.len * s * (st.kind === 'daisy' ? 0.2 : 0.26) * lk * (1 - i * 0.12);
        g.save();
        g.translate(lx, ly);
        g.rotate(ang - Math.PI / 2 + side * (1.05 - 0.4 * (1 - lk)) + Math.sin(t * 2.4 + st.ph + i) * (0.05 + 0.1 * st.bz));
        const lg = g.createLinearGradient(0, -len * 0.2, 0, len * 0.2);
        if (st.dry) { lg.addColorStop(0, '#c07a3a'); lg.addColorStop(1, '#7e4a22'); } else { lg.addColorStop(0, '#6aa040'); lg.addColorStop(1, '#3e6e26'); }
        g.fillStyle = lg;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(len * 0.45, -len * (st.kind === 'poppy' ? 0.3 : 0.2) * side, len, -len * 0.08 * side);
        g.quadraticCurveTo(len * 0.5, len * 0.16 * side, 0, 0);
        g.fill();
        g.strokeStyle = 'rgba(40,80,25,0.5)'; g.lineWidth = 0.5;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -len * 0.04 * side, len * 0.9, -len * 0.07 * side); g.stroke();
        g.restore();
      });
      // A bud swells at the tip, then the flower opens out of it.
      g.translate(tx, ty);
      g.rotate(ang * 0.85 + Math.sin(t * 2.9 + st.ph) * 0.04 * bz);
      const sz = st.size * s * 1.6;
      const bud = smooth((grow - 0.55) / 0.45);
      if (bud > 0 && o < 1) {
        g.globalAlpha = 1 - o;
        g.fillStyle = '#4f8530';
        g.beginPath(); g.ellipse(0, -sz * 0.18 * bud, sz * 0.17 * bud, sz * 0.26 * bud, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = { seedhead: '#6a4a20', wilted: '#cdbb8e', bronze: '#c0662a', aster: '#a990d8', plume: '#d8c49a', poppy: '#c8281e', daisy: '#f4f4ec', cornflower: '#4a74d8', echinacea: '#d47ab4', rudbeckia: '#f2b01c', rose: '#d5486f', daffodil: '#f6d64a', crocus: st.col }[st.kind];
        g.beginPath(); g.ellipse(0, -sz * 0.3 * bud, sz * 0.08 * bud, sz * 0.12 * bud, 0, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
      }
      if (o > 0) {
        // Seen a little from below, so the head is a touch squashed.
        g.scale(1, 0.86);
        drawHead(st, o, sz);
      }
      g.restore();
    };
    const drawBee = (b, t) => {
      const g = fc, face = b.vx >= 0 ? 1 : -1;
      g.save();
      g.translate(b.x, b.y);
      g.scale(face * 1.2, 1.2);
      g.rotate(Math.max(-0.45, Math.min(0.45, b.vy * 0.005)) * face);
      const bg = g.createLinearGradient(0, -3.8, 0, 3.8);
      bg.addColorStop(0, '#f6c84a'); bg.addColorStop(1, '#b57a12');
      g.fillStyle = bg;
      g.beginPath(); g.ellipse(-0.5, 0.4, 5.6, 3.6, 0, 0, Math.PI * 2); g.fill();
      g.save();
      g.beginPath(); g.ellipse(-0.5, 0.4, 5.6, 3.6, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#2a1e10';
      g.fillRect(-2.2, -4, 1.6, 9); g.fillRect(0.9, -4, 1.4, 9); g.fillRect(-7, -4, 1.9, 9);
      g.restore();
      g.fillStyle = '#2a1e10';
      g.beginPath(); g.arc(5.2, 0.6, 2.3, 0, Math.PI * 2); g.fill();
      // Wings: a blur that flickers.
      const sit = b.state === 'sit', fl = sit ? 0.42 : 0.55 + 0.45 * Math.abs(Math.sin(t * 70 + b.ph));
      g.fillStyle = 'rgba(232,242,255,0.55)';
      g.strokeStyle = 'rgba(110,130,150,0.45)';
      g.lineWidth = 0.5;
      // Sitting, the wings fold back along the body.
      (sit ? [[-2.6, 1.35], [-1.6, 1.15]] : [[-0.5, 0.5], [1.5, 0.15]]).forEach(([wx, ra]) => {
        g.beginPath(); g.ellipse(wx, -3.6 * fl, 2.6, 4.6 * fl, ra, 0, Math.PI * 2); g.fill(); g.stroke();
      });
      g.restore();
    };
    const d0 = (a, x, y) => Math.hypot(x - a.x, y - a.y);
    const FLY = [['#ec7a2a', '#9b3c12', '#3a2414'], ['#f7f5ea', '#d8d4bd', '#3b3a36'], ['#8fb4ee', '#4d73c6', '#2e3550']];
    const drawFly = (f, t) => {
      const g = fc, sc = 1.25;
      const sit = f.state === 'sit', rate = f.state === 'land' ? 9 : f.state === 'circle' ? 12 : 15;
      const ang = sit ? 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.7 + f.ph)) : 0.7 + 0.62 * Math.sin(t * rate + f.ph);
      const [c0, c1, edge] = f.col;
      g.save();
      g.translate(f.x, f.y);
      g.rotate(sit ? f.tilt : Math.max(-0.4, Math.min(0.4, f.vx * 0.004)));
      g.scale(sc, sc);
      [-1, 1].forEach((side) => {
        g.save();
        g.scale(side * Math.max(0.06, Math.cos(ang)), 1);
        const gr = g.createRadialGradient(0, 0, 1, 0, 0, 17);
        gr.addColorStop(0, c1); gr.addColorStop(0.45, c0); gr.addColorStop(0.88, c0); gr.addColorStop(1, edge);
        g.fillStyle = gr;
        g.strokeStyle = edge; g.lineWidth = 0.7;
        g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(9, 1, 14, 6, 11, 11); g.bezierCurveTo(7, 14, 2, 9, 0, 3); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(4, -10, 14, -15, 17, -11); g.bezierCurveTo(17, -5, 10, 0, 0, 1); g.fill(); g.stroke();
        g.fillStyle = edge;
        g.beginPath(); g.moveTo(17, -11); g.bezierCurveTo(16, -7, 14, -6, 12, -6); g.bezierCurveTo(13, -9, 14, -12, 17, -11); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.85)';
        [[14.5, -9.5], [12.4, -11.2]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 0.8, 0, Math.PI * 2); g.fill(); });
        g.restore();
      });
      g.fillStyle = '#2b2118';
      g.beginPath(); g.ellipse(0, 1.5, 1.2, 6.5, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#2b2118'; g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(-0.4, -4.5); g.quadraticCurveTo(-2, -8, -3.4, -10); g.moveTo(0.4, -4.5); g.quadraticCurveTo(2, -8, 3.4, -10); g.stroke();
      g.restore();
    };
    const drawEgg = (g, x, y, sc, col, tilt) => {
      g.save();
      g.fillStyle = 'rgba(40,60,80,0.16)';
      g.beginPath();
      g.ellipse(x, y + 1, 26 * sc, 6 * sc, 0, 0, Math.PI * 2);
      g.fill();
      g.translate(x, y);
      g.rotate(tilt);
      g.scale(sc, sc);
      g.beginPath();
      g.ellipse(0, -30, 22, 30, 0, 0, Math.PI * 2);
      g.fillStyle = col[0];
      g.fill();
      g.save();
      g.clip();
      g.strokeStyle = col[1];
      g.lineWidth = 5;
      g.beginPath();
      for (let i = -24; i <= 24; i += 8) g.lineTo(i, -32 + ((i / 8) % 2 ? -6 : 6));
      g.stroke();
      g.fillStyle = col[1];
      g.beginPath();
      g.arc(-8, -48, 4, 0, Math.PI * 2);
      g.arc(10, -14, 4, 0, Math.PI * 2);
      g.fill();
      const sh = g.createRadialGradient(-8, -42, 2, 0, -30, 34);
      sh.addColorStop(0, 'rgba(255,255,255,0.55)');
      sh.addColorStop(0.5, 'rgba(255,255,255,0)');
      sh.addColorStop(1, 'rgba(40,50,80,0.25)');
      g.fillStyle = sh;
      g.fillRect(-30, -64, 60, 68);
      g.restore();
      g.beginPath();
      g.ellipse(0, -30, 22, 30, 0, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(80,90,110,0.45)';
      g.lineWidth = 2;
      g.stroke();
      g.restore();
    };
    const bat = (g, x, y, r, t, ph) => {
      const flap = Math.sin(t * 14 + ph);
      g.save();
      g.translate(x, y);
      g.fillStyle = '#0e0818';
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-r * 0.5, -r * 0.6 * flap, -r * 1.3, -r * 0.2 * flap);
      g.quadraticCurveTo(-r * 0.9, r * 0.1, -r * 0.7, r * 0.35);
      g.quadraticCurveTo(-r * 0.4, r * 0.15, 0, r * 0.4);
      g.quadraticCurveTo(r * 0.4, r * 0.15, r * 0.7, r * 0.35);
      g.quadraticCurveTo(r * 0.9, r * 0.1, r * 1.3, -r * 0.2 * flap);
      g.quadraticCurveTo(r * 0.5, -r * 0.6 * flap, 0, 0);
      g.fill();
      g.beginPath();
      g.ellipse(0, r * 0.1, r * 0.22, r * 0.35, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };
    const leafAt = (p) => {
      fc.save();
      fc.translate(p.x, p.y);
      fc.rotate(p.rot);
      fc.scale(Math.cos(p.ph), 1);
      shape(fc, p.col, null, 0, () => {
        fc.moveTo(0, -p.r);
        fc.bezierCurveTo(p.r * 0.7, -p.r * 0.5, p.r * 0.8, p.r * 0.3, 0, p.r);
        fc.bezierCurveTo(-p.r * 0.8, p.r * 0.3, -p.r * 0.7, -p.r * 0.5, 0, -p.r);
      });
      fc.strokeStyle = 'rgba(80,30,10,0.5)';
      fc.lineWidth = 1;
      fc.beginPath();
      fc.moveTo(0, -p.r * 0.8); fc.lineTo(0, p.r * 1.25);
      fc.stroke();
      fc.restore();
    };
    // Pumpkins and squashes sitting on the ground at (x, y), lit from inside when carved. About 90 px wide at scale 1.
    const GOURDS = {
      round: { wx: 1, ry: 32, cols: ['#c4560f', '#e06a14', '#ee7a1c'] },
      tall: { wx: 0.72, ry: 44, cols: ['#b84d0c', '#d8640f', '#e8741a'] },
      plump: { wx: 1.12, ry: 34, cols: ['#bf520e', '#dc6612', '#ec781c'] },
      yellow: { wx: 1, ry: 28, cols: ['#d29a12', '#ebb626', '#f6ca44'], deep: true },
      gold: { wx: 0.95, ry: 30, cols: ['#c97a10', '#e8951c', '#f5aa2e'], deep: true },
    };
    const face = (g, kind) => {
      g.beginPath();
      if (kind === 'classic') {
        g.moveTo(-24, -8); g.lineTo(-10, -8); g.lineTo(-17, -20); g.closePath();
        g.moveTo(10, -8); g.lineTo(24, -8); g.lineTo(17, -20); g.closePath();
        g.moveTo(-4, 0); g.lineTo(4, 0); g.lineTo(0, -6); g.closePath();
        g.moveTo(-28, 8); g.quadraticCurveTo(0, 2, 28, 8);
        g.lineTo(22, 16); g.lineTo(16, 11); g.lineTo(9, 20); g.lineTo(2, 13); g.lineTo(-5, 21); g.lineTo(-12, 13); g.lineTo(-19, 19);
        g.closePath();
      } else if (kind === 'happy') {
        g.arc(-12, -9, 6, 0, Math.PI * 2);
        g.moveTo(18, -9); g.arc(12, -9, 6, 0, Math.PI * 2);
        g.moveTo(-21, 3); g.quadraticCurveTo(0, 28, 21, 3); g.quadraticCurveTo(0, 14, -21, 3);
      } else if (kind === 'scary') {
        g.moveTo(-26, -12); g.lineTo(-6, -4); g.lineTo(-13, -18); g.closePath();
        g.moveTo(26, -12); g.lineTo(6, -4); g.lineTo(13, -18); g.closePath();
        g.moveTo(-26, 4); g.lineTo(26, 4); g.lineTo(20, 18); g.lineTo(13, 10); g.lineTo(7, 22); g.lineTo(0, 12);
        g.lineTo(-7, 22); g.lineTo(-13, 10); g.lineTo(-20, 18); g.closePath();
      } else if (kind === 'surprised') {
        g.ellipse(-11, -9, 5, 8, 0, 0, Math.PI * 2);
        g.moveTo(16, -9); g.ellipse(11, -9, 5, 8, 0, 0, Math.PI * 2);
        g.moveTo(7, 12); g.ellipse(0, 12, 7, 9, 0, 0, Math.PI * 2);
      } else if (kind === 'sleepy') {
        g.moveTo(-17, -7); g.quadraticCurveTo(-10, 2, -3, -7); g.quadraticCurveTo(-10, -2, -17, -7);
        g.moveTo(3, -7); g.quadraticCurveTo(10, 2, 17, -7); g.quadraticCurveTo(10, -2, 3, -7);
        g.moveTo(-9, 5); g.quadraticCurveTo(0, 15, 9, 5); g.quadraticCurveTo(0, 9, -9, 5);
      }
      g.fill();
    };
    const gourd = (g, x, y, sc, t, seed, kind, look) => {
      if (sc <= 0.01) return;
      const fl = 0.8 + 0.2 * Math.sin(t * 13 + seed) * Math.sin(t * 7.7 + seed * 2);
      g.save();
      if (look) {
        const glow = g.createRadialGradient(x, y, 4, x, y, 110 * sc);
        glow.addColorStop(0, `rgba(255,150,40,${0.32 * fl})`);
        glow.addColorStop(1, 'rgba(255,120,30,0)');
        g.fillStyle = glow;
        g.fillRect(x - 110 * sc, y - 110 * sc, 220 * sc, 220 * sc);
      }
      g.translate(x, y);
      g.scale(sc, sc);
      let cy, top, fw = 1, fh = 1;
      if (kind === 'butternut') {
        // A butternut squash: a round bulb with a long neck, standing up.
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.beginPath(); g.ellipse(0, 2, 30, 6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#d9a75c';
        g.beginPath();
        g.moveTo(-14, -34); g.quadraticCurveTo(-32, -26, -28, -12); g.quadraticCurveTo(-24, 0, 0, 0); g.quadraticCurveTo(24, 0, 28, -12);
        g.quadraticCurveTo(32, -26, 14, -34); g.quadraticCurveTo(12, -66, 8, -74); g.quadraticCurveTo(0, -80, -8, -74); g.quadraticCurveTo(-12, -66, -14, -34);
        g.fill();
        g.fillStyle = 'rgba(255,240,200,0.25)';
        g.beginPath(); g.ellipse(-6, -50, 3, 18, 0, 0, Math.PI * 2); g.fill();
        cy = -15; top = -76; fw = 1.05; fh = 1.05;
      } else {
        const d = GOURDS[kind];
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.beginPath(); g.ellipse(0, 2, 50 * d.wx, 8, 0, 0, Math.PI * 2); g.fill();
        [[-30, 22, 0], [30, 22, 0], [-16, 26, 1], [16, 26, 1], [0, 27, 2]].forEach(([dx, rx, c]) => {
          g.fillStyle = d.cols[c];
          g.beginPath(); g.ellipse(dx * d.wx, -d.ry, rx * d.wx, d.ry, 0, 0, Math.PI * 2); g.fill();
        });
        g.strokeStyle = 'rgba(60,30,5,0.4)';
        g.lineWidth = 1.5;
        [-22, -8, 8, 22].forEach((dx) => { g.beginPath(); g.moveTo(dx * 0.4 * d.wx, -d.ry * 1.94); g.quadraticCurveTo(dx * 1.25 * d.wx, -d.ry, dx * 0.4 * d.wx, -2); g.stroke(); });
        cy = -d.ry; top = -d.ry * 1.9; fw = Math.min(1, d.wx); fh = d.ry / 32;
      }
      g.fillStyle = '#4b6b1e';
      g.beginPath(); g.moveTo(-4, top + 2); g.quadraticCurveTo(-2, top - 12, 8, top - 16); g.lineTo(10, top - 11); g.quadraticCurveTo(3, top - 8, 4, top + 2); g.closePath(); g.fill();
      if (look) {
        g.translate(0, cy);
        g.scale(fw, Math.max(0.7, fh));
        // Light pumpkins get a deeper glow so their faces still stand out.
        g.fillStyle = GOURDS[kind] && GOURDS[kind].deep ? `rgb(${(200 + 40 * fl) | 0},${(70 + 40 * fl) | 0},10)` : `rgb(255,${(190 + 50 * fl) | 0},${(60 + 60 * fl) | 0})`;
        g.shadowColor = 'rgba(255,170,40,0.95)';
        g.shadowBlur = 12 * fl;
        face(g, look);
      }
      g.restore();
    };
    // A sleigh and four reindeer, in colour (it flies by day), facing +x, about 200 px long at scale 1.
    const sleigh = (g, x, y, ang, sc, t) => {
      const FUR = '#8a5a34', DARK = '#5a3a22', ANTLER = '#c9a27a', RED = '#c8202c', GOLD = '#d6a83a', WHITE = '#f6f4ee', SKIN = '#f0c6a4';
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.scale(sc, sc);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      // The reins.
      g.strokeStyle = DARK;
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(-4, -14); g.lineTo(150, -14); g.stroke();
      for (let i = 0; i < 4; i++) {
        const rx = 40 + i * 34, ph = t * 13 + i * 0.9, a1 = Math.sin(ph) * 0.7, a2 = Math.sin(ph + Math.PI) * 0.7;
        // Legs first, behind the body.
        g.strokeStyle = DARK;
        g.lineWidth = 2;
        [[rx + 8, a1], [rx + 5, a1 * 0.6], [rx - 8, a2], [rx - 5, a2 * 0.6]].forEach(([lx, a]) => {
          g.beginPath(); g.moveTo(lx, -9); g.lineTo(lx + Math.sin(a) * 10, -9 + Math.cos(a) * 10); g.stroke();
        });
        g.fillStyle = FUR;
        g.beginPath(); g.ellipse(rx, -12, 12, 5.5, -0.08, 0, Math.PI * 2); g.fill();
        // A paler belly.
        g.fillStyle = '#b98a5e';
        g.beginPath(); g.ellipse(rx, -9.5, 8, 2.4, -0.08, 0, Math.PI * 2); g.fill();
        g.strokeStyle = FUR;
        g.lineWidth = 4;
        g.beginPath(); g.moveTo(rx + 8, -14); g.lineTo(rx + 15, -22); g.stroke();
        g.fillStyle = FUR;
        g.beginPath(); g.ellipse(rx + 18, -23, 5.5, 2.8, 0.3, 0, Math.PI * 2); g.fill();
        g.strokeStyle = ANTLER;
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(rx + 14, -25); g.lineTo(rx + 11, -33); g.moveTo(rx + 12.5, -29); g.lineTo(rx + 8, -31);
        g.moveTo(rx + 15.5, -25); g.lineTo(rx + 16.5, -34); g.moveTo(rx + 16, -30); g.lineTo(rx + 20, -33);
        g.stroke();
        // A white tail.
        g.strokeStyle = WHITE;
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(rx - 11, -14); g.lineTo(rx - 15, -17); g.stroke();
        // A red harness strap.
        g.strokeStyle = RED;
        g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(rx + 5, -17); g.lineTo(rx + 7, -7.5); g.stroke();
      }
      // The lead reindeer's red nose, glowing.
      g.save();
      g.fillStyle = '#e0242f';
      g.shadowColor = 'rgba(255,60,60,0.9)';
      g.shadowBlur = 8;
      g.beginPath(); g.arc(40 + 3 * 34 + 23, -22, 2.4, 0, Math.PI * 2); g.fill();
      g.restore();
      // The runners, in gold.
      g.strokeStyle = GOLD;
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(-48, 6); g.lineTo(2, 6); g.quadraticCurveTo(12, 6, 10, -2); g.stroke();
      g.beginPath(); g.moveTo(-36, 0); g.lineTo(-36, 6); g.moveTo(-10, 0); g.lineTo(-10, 6); g.stroke();
      // The sack (behind Santa), Santa's red coat with its white trim, his face, beard and hat.
      // The sack: big and brown, its bottom down in the sleigh (hidden by the body, drawn after), drawn in a little at
      // the top by a rope round its wide neck, with a couple of presents poking out of its mouth.
      const SACK = '#7a4a2a', ROPE = '#e2c48a';
      g.fillStyle = SACK;
      g.beginPath();
      g.moveTo(-42, -7);
      g.bezierCurveTo(-60, -20, -61, -40, -50, -46);
      g.quadraticCurveTo(-46, -47.5, -45, -49);
      g.lineTo(-25, -49);
      g.quadraticCurveTo(-24, -47, -21, -45);
      g.bezierCurveTo(-16, -37, -17, -18, -22, -7);
      g.closePath(); g.fill();
      // The presents, behind the mouth.
      g.save();
      g.translate(-40, -57.5); g.rotate(-0.2);
      g.fillStyle = GOLD; g.fillRect(-6.5, -5.5, 13, 11);
      g.fillStyle = '#c8202c'; g.fillRect(-1.1, -5.5, 2.2, 11); g.fillRect(-6.5, -1.1, 13, 2.2);
      g.beginPath(); g.ellipse(-3, -7.2, 3.2, 1.8, -0.5, 0, Math.PI * 2); g.ellipse(3, -7.2, 3.2, 1.8, 0.5, 0, Math.PI * 2); g.fill();
      g.restore();
      g.save();
      g.translate(-29, -56); g.rotate(0.22);
      g.fillStyle = '#2f8a4a'; g.fillRect(-5, -5, 10, 10);
      g.fillStyle = GOLD; g.fillRect(-0.9, -5, 1.8, 10); g.fillRect(-5, -0.9, 10, 1.8);
      g.restore();
      // The mouth: the sack's top above the rope, flaring out a little, its edge loosely gathered.
      g.fillStyle = SACK;
      g.beginPath();
      g.moveTo(-45, -48.5);
      g.quadraticCurveTo(-50, -52, -50, -54.5);
      g.quadraticCurveTo(-46, -52.5, -43, -54); g.quadraticCurveTo(-39, -52, -35, -53.6);
      g.quadraticCurveTo(-31, -52, -27, -53.8); g.quadraticCurveTo(-23.5, -52.5, -20.5, -54.2);
      g.quadraticCurveTo(-21, -51.5, -25, -48.5);
      g.closePath(); g.fill();
      // The rope round the neck, tied in a knot at the front with its ends hanging down.
      g.strokeStyle = ROPE;
      g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(-45.5, -49); g.quadraticCurveTo(-35, -47.4, -24.5, -49); g.stroke();
      g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(-33.5, -48); g.quadraticCurveTo(-35.5, -44.5, -36, -40.5); g.moveTo(-32.5, -48); g.quadraticCurveTo(-31, -44.5, -30.5, -41); g.stroke();
      g.fillStyle = ROPE;
      g.beginPath(); g.arc(-33, -48, 1.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = RED;
      g.beginPath(); g.ellipse(-19, -17, 8, 9, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(60,0,10,0.35)'; g.lineWidth = 0.9; g.stroke();
      g.fillStyle = SKIN;
      g.beginPath(); g.arc(-16, -29, 4.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = WHITE;
      g.beginPath(); g.moveTo(-20, -28); g.quadraticCurveTo(-18, -20, -13, -22); g.quadraticCurveTo(-11.5, -26, -12, -28); g.closePath(); g.fill();
      g.fillStyle = RED;
      g.beginPath(); g.moveTo(-21.5, -32); g.lineTo(-10, -32);
      g.quadraticCurveTo(-10.5, -40, -15, -44); g.quadraticCurveTo(-21, -46.5, -26, -42);
      g.quadraticCurveTo(-20.5, -41.5, -18.5, -38.5); g.quadraticCurveTo(-20.5, -35, -21.5, -32); g.fill();
      g.fillStyle = WHITE;
      g.beginPath(); g.roundRect(-23, -34.5, 14.5, 4, 2); g.fill();
      g.beginPath(); g.arc(-26.5, -41.5, 2.8, 0, Math.PI * 2); g.fill();
      // The arm holding the reins.
      g.strokeStyle = RED;
      g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-15, -20); g.lineTo(-4, -14); g.stroke();
      // The sleigh's body in front, red with a gold rim.
      g.fillStyle = RED;
      g.beginPath();
      g.moveTo(-46, -22); g.quadraticCurveTo(-50, -2, -36, 0); g.lineTo(-2, 0);
      g.quadraticCurveTo(8, -4, 6, -14); g.quadraticCurveTo(2, -10, -6, -9); g.lineTo(-38, -9); g.lineTo(-40, -22);
      g.closePath(); g.fill();
      g.strokeStyle = GOLD;
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(-40, -22); g.lineTo(-38, -9); g.lineTo(-6, -9); g.quadraticCurveTo(2, -10, 6, -14); g.stroke();
      g.restore();
    };

    // A witch on a broom in silhouette, with her cat on the front, facing +x, about 190 px long at scale 1.
    const witchFly = (g, x, y, ang, sc, t) => {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.scale(sc, sc);
      g.fillStyle = g.strokeStyle = '#0e0818';
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(-58, 4); g.lineTo(52, -2); g.stroke();
      g.beginPath();
      g.moveTo(-54, 1); g.quadraticCurveTo(-76, -10, -96, -5 + Math.sin(t * 9) * 2); g.lineTo(-94, 15 + Math.sin(t * 9 + 1) * 2); g.quadraticCurveTo(-76, 17, -54, 8);
      g.closePath(); g.fill();
      const flap = Math.sin(t * 11) * 4;
      g.beginPath();
      g.moveTo(-7, -25); g.quadraticCurveTo(-30, -24 + flap, -46, -14 + flap); g.quadraticCurveTo(-34, -8, -14, -2); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-17, 1); g.lineTo(-7, -27); g.lineTo(8, -25); g.lineTo(11, 1); g.closePath(); g.fill();
      g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(7, 0); g.lineTo(17, 7); g.lineTo(20, 9); g.stroke();
      g.beginPath(); g.moveTo(4, -20); g.lineTo(19, -6); g.stroke();
      g.beginPath(); g.arc(2, -32, 6.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(7, -33); g.lineTo(13, -30); g.lineTo(7, -29); g.fill();
      g.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-2, -33 + i * 3); g.quadraticCurveTo(-12, -30 + i * 3 + flap * 0.4, -20, -26 + i * 4 + flap * 0.6); g.stroke(); }
      g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-13, -36); g.lineTo(17, -39); g.stroke();
      g.beginPath(); g.moveTo(-6, -37); g.lineTo(8, -38.5); g.quadraticCurveTo(2, -50, -6, -60); g.quadraticCurveTo(-12, -62 + flap * 0.3, -19, -58 + flap * 0.3); g.quadraticCurveTo(-8, -52, -6, -37); g.fill();
      g.beginPath(); g.ellipse(34, -9, 5.5, 7, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(37, -18, 4.6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(34, -21); g.lineTo(34.5, -27); g.lineTo(37, -22); g.moveTo(38, -22); g.lineTo(41, -26.5); g.lineTo(41, -20); g.fill();
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(29, -5); g.quadraticCurveTo(20, -8, 22 + Math.sin(t * 5) * 2, -20); g.stroke();
      g.restore();
    };
    // Wispy clouds, drawn once soft and then drifted.
    const clouds = [[230, 34, 0.1], [300, 40, 0.24], [200, 30, 0.33], [280, 42, 0.2, -60, 0.8], [240, 38, 0.36, -140, 0.75]].map(([cw, ch, fy, fx, fa], i) => {
      const c = document.createElement('canvas');
      c.width = (cw + 80) * dpr; c.height = (ch + 60) * dpr;
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      g.filter = 'blur(7px)';
      g.fillStyle = 'rgba(200,180,220,0.55)';
      for (let j = 0; j < 7; j++) {
        g.beginPath();
        g.ellipse(40 + cw * (0.1 + 0.8 * (j / 6)), 30 + ch * 0.5 + rand(-ch * 0.2, ch * 0.2), cw * rand(0.12, 0.22), ch * rand(0.18, 0.32), rand(-0.1, 0.1), 0, Math.PI * 2);
        g.fill();
      }
      return { img: c, x: fx !== undefined ? fx : rand(-cw, w), y: H0 * fy, v: fx !== undefined ? rand(3, 5) : rand(6, 14), a: fa || (i % 2 ? 0.35 : 0.5) };
    });

    // ---- Fireworks: rockets with spark trails, then peony, willow, ring or crackle bursts. Drawn additively on the night sky.
    let rockets = [], sparks = [], flashes = [], glyphs = [];
    const burst = (x, y, type, col) => {
      flashes.push({ x, y, age: 0 });
      const n = { peony: 160, willow: 110, ring: 90, crackle: 130 }[type];
      const tilt = rand(0, Math.PI), squash = rand(0.35, 0.7);
      for (let i = 0; i < n; i++) {
        let vx, vy;
        if (type === 'ring') {
          const a = (i / n) * Math.PI * 2, sp = 210;
          const rx = Math.cos(a) * sp, ry = Math.sin(a) * sp * squash;
          vx = rx * Math.cos(tilt) - ry * Math.sin(tilt); vy = rx * Math.sin(tilt) + ry * Math.cos(tilt);
        } else {
          const a = rand(0, Math.PI * 2), sp = (type === 'willow' ? 150 : 235) * (0.35 + 0.65 * Math.cbrt(Math.random()));
          vx = Math.cos(a) * sp; vy = Math.sin(a) * sp;
        }
        sparks.push({
          x, y, vx, vy, age: 0, ph: rand(0, 6.3),
          life: type === 'willow' ? rand(2.4, 3.2) : rand(1.3, 2.0),
          drag: type === 'willow' ? 2.0 : 1.5, grav: type === 'willow' ? 38 : 65,
          col: type === 'willow' ? '255,196,92' : col, size: type === 'willow' ? 1.6 : 2.1, crackle: type === 'crackle', trail: type === 'willow' ? 0.09 : 0.045,
        });
      }
    };
    const launch = (palette, x1, y1) => {
      rockets.push({ x0: x1 + rand(-50, 50), x1, y1, age: 0, dur: rand(0.8, 1.15), type: pick(['peony', 'peony', 'willow', 'ring', 'crackle']), col: pick(palette) });
    };
    const stepFireworks = (g, dt) => {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      // Nothing shows in front of the land: rockets rise from behind its far edge, and sparks that fall
      // that low drop out of sight behind it.
      g.beginPath();
      g.rect(0, 0, w, h);
      g.ellipse(gx, gy, grx * 0.97, gry * 0.92, 0, 0, Math.PI * 2);
      g.clip('evenodd');
      rockets.forEach((r) => {
        r.age += dt;
        if (r.age < 0) return;
        if (r.y0 === undefined) {
          r.x0 = Math.max(gx - grx * 0.85, Math.min(gx + grx * 0.85, r.x0));
          r.y0 = groundAt(r.x0, -0.85);
        }
        const f = clamp01(r.age / r.dur), x = r.x0 + (r.x1 - r.x0) * f, y = r.y0 + (r.y1 - r.y0) * easeOut(f);
        sparks.push({ x, y, vx: rand(-15, 15), vy: rand(20, 50), age: 0, life: rand(0.3, 0.6), drag: 2, grav: 30, col: '255,190,120', size: 1.4, trail: 0.02, ph: 0 });
        g.fillStyle = 'rgba(255,230,190,0.9)';
        g.beginPath(); g.arc(x, y, 1.8, 0, Math.PI * 2); g.fill();
        if (f >= 1) { r.done = true; if (r.then) r.then(x, y); else burst(x, y, r.type, r.col); }
      });
      rockets = rockets.filter((r) => !r.done);
      flashes.forEach((fl) => {
        fl.age += dt;
        const a = 1 - fl.age / 0.3;
        if (a <= 0) return;
        const gr = g.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, 70);
        gr.addColorStop(0, `rgba(255,250,235,${0.45 * a * a})`);
        gr.addColorStop(1, 'rgba(255,240,200,0)');
        g.fillStyle = gr;
        g.fillRect(fl.x - 70, fl.y - 70, 140, 140);
      });
      flashes = flashes.filter((fl) => fl.age < 0.3);
      const born = [];
      sparks.forEach((p) => {
        p.age += dt;
        const k = Math.exp(-p.drag * dt);
        p.vx *= k; p.vy = p.vy * k + p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        let a = Math.pow(clamp01(1 - p.age / p.life), 1.2);
        if (p.age > p.life * 0.55) a *= 0.55 + 0.45 * Math.sin(p.age * 38 + p.ph);
        if (p.crackle && !p.popped && p.age > p.life * 0.7) {
          p.popped = true;
          for (let i = 0; i < 2; i++) born.push({ x: p.x, y: p.y, vx: rand(-40, 40), vy: rand(-40, 40), age: 0, life: 0.18, drag: 3, grav: 0, col: '255,255,255', size: 2.4, trail: 0.01, ph: 0 });
          p.age = p.life;
        }
        if (a <= 0) return;
        g.strokeStyle = `rgba(${p.col},${a})`;
        g.lineWidth = p.size;
        g.beginPath();
        g.moveTo(p.x - p.vx * p.trail, p.y - p.vy * p.trail);
        g.lineTo(p.x, p.y);
        g.stroke();
      });
      sparks = sparks.filter((p) => p.age < p.life).concat(born);
      g.restore();
    };
    // Text spelt in sparks: sample the words, then each spark flies from the burst to its place.
    // One digit of the year, turned to follow the arc, its sparks flying in from where its rocket burst.
    const spellDigit = (ch, size, cx, cy, rot, bx, by, t) => {
      const R = Math.ceil(size * 0.9), c = document.createElement('canvas');
      c.width = c.height = R * 2;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.translate(R, R);
      g.rotate(rot);
      g.font = `900 ${size}px Lato, Helvetica, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.fillText(ch, 0, size * 0.04);
      const d = g.getImageData(0, 0, R * 2, R * 2).data;
      for (let y = 0; y < R * 2; y += 4) for (let x = 0; x < R * 2; x += 4) {
        if (d[(y * R * 2 + x) * 4 + 3] > 128) glyphs.push({ tx: cx - R + x + rand(-0.8, 0.8), ty: cy - R + y + rand(-0.8, 0.8), bx, by, born: t + rand(0, 0.15), ph: rand(0, 6.3), arc: rand(-30, 30), fall: 0, vy: 0 });
      }
    };
    const spell = (text, size, ty, bx, by, t) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.font = `900 ${size}px Lato, Helvetica, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.fillText(text, w / 2, ty);
      const d = g.getImageData(0, 0, w, h).data;
      for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
        if (d[(y * w + x) * 4 + 3] > 128) glyphs.push({ tx: x + rand(-0.8, 0.8), ty: y + rand(-0.8, 0.8), bx, by, born: t + rand(0, 0.15), ph: rand(0, 6.3), arc: rand(-40, 40), fall: 0, vy: 0 });
      }
    };

    // ---- The ground: an oval patch under the star that fades out at its edges, different for each look.
    const gx = X(397), gy = Y(866), grx = Math.min(w * 0.47, 310), gry = 62;
    const groundAt = (x, depth) => gy + depth * gry * Math.sqrt(Math.max(0, 1 - ((x - gx) / grx) ** 2));
    // One breeze for grass, stems and flowers: it comes and goes, reaching the left a moment sooner.
    const breeze = (t, x) => { const u = t - x * 0.005; return 0.5 + 0.35 * Math.sin(u * 0.45) + 0.15 * Math.sin(u * 1.3 + 1.7); };
    const SPRING_GROUND = { base: '#a9d985', blobs: ['#93cb6b', '#c2e6a0', '#9ed277'], sway: 0.6, grass: { n: 280, len: [4, 10], cols: ['#76b84c', '#8fc964', '#a9db80', '#68a843'], wd: 1.1 } };
    const SNOW_GROUND = { snow: true, base: '#e6eff8', blobs: ['#ffffff', '#d0deec', '#dde8f3'], sway: 0 };
    const GROUNDS = {
      spring: SPRING_GROUND, easter: SPRING_GROUND,
      summer: { base: '#8ec25e', blobs: ['#79b04b', '#a9cf6f', '#c2cf7a'], sway: 1, grass: { n: 380, len: [12, 30], cols: ['#5a9636', '#73ab45', '#8fc05a', '#b2c766'], wd: 1.2, seeds: 30 } },
      autumn: { base: '#a3a55f', blobs: ['#8e9a52', '#b8ad6a', '#9a8a4c', '#aab06a'], sway: 0.8, grass: { n: 340, len: [5, 13], cols: ['#7f8c44', '#9a9a52', '#b3a45c', '#8a7d42', '#a8ae62'], wd: 1.1 } },
      winter: SNOW_GROUND, christmas: SNOW_GROUND, newyear: SNOW_GROUND,
      halloween: { base: '#4b4a37', blobs: ['#3c3c2c', '#5b5a42', '#44432f'], sway: 0.4, grass: { n: 170, len: [4, 11], cols: ['#46512f', '#5a623e', '#6a6844'], wd: 1 } },
      bonfire: { base: '#3e352a', blobs: ['#2d271f', '#4b4033', '#352d24'], sway: 0.3, grass: { n: 110, len: [3, 8], cols: ['#45452d', '#575336'], wd: 1 } },
    };
    let groundImg = null, blades = [];
    const buildGround = (lk) => {
      const G = GROUNDS[lk];
      blades = [];
      if (!G) { groundImg = null; return; }
      const c = document.createElement('canvas'), pw = grx + 12, ph = gry + 12;
      c.width = pw * 2 * dpr; c.height = ph * 2 * dpr;
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      g.translate(pw, ph);
      g.fillStyle = G.base;
      g.beginPath(); g.ellipse(0, 0, grx, gry, 0, 0, Math.PI * 2); g.fill();
      // Mottling, squashed flat as if seen at a low angle.
      for (let i = 0; i < 170; i++) {
        const x = rand(-grx, grx), y = rand(-gry, gry), r = rand(8, 36), col = pick(G.blobs);
        g.save();
        g.translate(x, y);
        g.scale(1, 0.42);
        const rg = g.createRadialGradient(0, 0, 0, 0, 0, r);
        rg.addColorStop(0, col); rg.addColorStop(1, col + '00');
        g.globalAlpha = 0.5;
        g.fillStyle = rg;
        g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      const lg = g.createLinearGradient(0, -gry, 0, gry);
      if (G.snow) { lg.addColorStop(0, 'rgba(255,255,255,0.35)'); lg.addColorStop(1, 'rgba(120,150,190,0.16)'); }
      else { lg.addColorStop(0, 'rgba(255,255,240,0.14)'); lg.addColorStop(1, 'rgba(30,40,10,0.12)'); }
      g.fillStyle = lg;
      g.fillRect(-pw, -ph, pw * 2, ph * 2);
      if (G.snow) {
        // A few glints in the snow.
        g.fillStyle = 'rgba(255,255,255,0.95)';
        for (let i = 0; i < 40; i++) { const x = rand(-grx * 0.8, grx * 0.8), y = rand(-gry * 0.7, gry * 0.7); g.fillRect(x, y, 1.2, 1.2); }
      }
      // Fade it out towards the edge of the oval.
      g.globalCompositeOperation = 'destination-in';
      g.save();
      g.scale(1, gry / grx);
      const mg = g.createRadialGradient(0, 0, 0, 0, 0, grx);
      mg.addColorStop(0, 'rgba(0,0,0,1)'); mg.addColorStop(0.5, 'rgba(0,0,0,0.96)'); mg.addColorStop(0.78, 'rgba(0,0,0,0.55)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = mg;
      g.fillRect(-grx, -grx, grx * 2, grx * 2);
      g.restore();
      groundImg = { c, pw, ph };
      if (!G.grass) return;
      const gr = G.grass;
      for (let tries = 0; blades.length < gr.n && tries < gr.n * 8; tries++) {
        const u = rand(-1, 1), v = rand(-1, 1), r = Math.hypot(u, v);
        if (r > 0.97 || Math.random() > 1 - Math.pow(r, 2.2)) continue;
        blades.push({ x: gx + u * grx, y: gy + v * gry, len: rand(gr.len[0], gr.len[1]) * (1 - 0.7 * r * r), lean: rand(-0.28, 0.28), ci: Math.floor(Math.random() * gr.cols.length), ph: rand(0, 6.3), front: v > 0.3, seed: false });
      }
      blades.sort((a, b) => a.y - b.y);
      for (let i = 0; i < (gr.seeds || 0); i++) { const b = pick(blades); b.seed = true; b.len *= 1.25; }
    };
    const drawBlades = (g, front, t, extra) => {
      const G = GROUNDS[look];
      if (!G || !G.grass) return;
      const gr = G.grass, sway = G.sway + extra;
      g.save();
      g.lineCap = 'round';
      g.lineWidth = gr.wd;
      const seeds = [];
      gr.cols.forEach((col, ci) => {
        g.strokeStyle = col;
        g.beginPath();
        blades.forEach((b) => {
          if (b.ci !== ci || b.front !== front) return;
          const bz = breeze(t, b.x), a = b.lean + (bz - 0.35) * 0.4 * sway + Math.sin(t * 2.3 + b.ph + b.x * 0.03) * 0.07 * sway;
          const tx = b.x + Math.sin(a) * b.len, ty = b.y - Math.cos(a) * b.len;
          g.moveTo(b.x, b.y);
          g.quadraticCurveTo(b.x + Math.sin(a * 0.3) * b.len * 0.4, b.y - b.len * 0.6, tx, ty);
          if (b.seed) seeds.push([tx, ty, a]);
        });
        g.stroke();
      });
      g.fillStyle = '#d6c48a';
      seeds.forEach(([x, y, a]) => {
        g.save(); g.translate(x, y); g.rotate(a);
        for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(j % 2 ? 1.3 : -1.3, -j * 2.2, 1, 2, j % 2 ? 0.4 : -0.4, 0, Math.PI * 2); g.fill(); }
        g.restore();
      });
      g.restore();
    };
    const drawGround = (g) => {
      if (!groundImg) return;
      // Snow at night goes blue-grey.
      if (GROUNDS[look].snow && night > 0.01) g.filter = `brightness(${1 - 0.4 * night})`;
      g.drawImage(groundImg.c, gx - groundImg.pw, gy - groundImg.ph, groundImg.pw * 2, groundImg.ph * 2);
      g.filter = 'none';
    };
    // Soft shadow on the ground under something standing on it.
    const footShadow = (g, x, y, rx, a) => {
      g.save();
      g.translate(x, y);
      g.scale(1, 0.28);
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      rg.addColorStop(0, `rgba(40,55,75,${a})`); rg.addColorStop(1, 'rgba(40,55,75,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
      g.restore();
    };
    const snowDrift = (g, x, y, wd, ht) => {
      footShadow(g, x, y + 2, wd * 0.6, 0.12);
      g.beginPath();
      g.moveTo(x - wd / 2, y + 2);
      g.bezierCurveTo(x - wd * 0.32, y - ht * 0.9, x - wd * 0.02, y - ht * 1.05, x + wd * 0.16, y - ht * 0.88);
      g.bezierCurveTo(x + wd * 0.34, y - ht * 0.72, x + wd * 0.42, y - ht * 0.2, x + wd / 2, y + 2);
      g.closePath();
      const lg = g.createLinearGradient(x - wd * 0.2, y - ht, x + wd * 0.25, y + 2);
      lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.55, '#f1f6fb'); lg.addColorStop(1, '#cddbea');
      g.fillStyle = lg;
      g.fill();
      g.strokeStyle = 'rgba(150,175,205,0.45)'; g.lineWidth = 0.8;
      g.stroke();
    };
    // Wind-sculpted drifts: ridges with a long gentle windward slope and a sharp crest over a steep lee,
    // rendered once as terrain (front to back per column), lit low from the left so the lee faces go blue.
    const buildDrift = (W, Z, ridges) => {
      const PY = 0.85, HM = 48, Hc = Math.ceil(Z * PY + HM + 6);
      const hf = new Float32Array(W * Z), env = new Float32Array(W * Z);
      for (let z = 0; z < Z; z++) for (let x = 0; x < W; x++) {
        const u = (x / W - 0.5) / 0.5, v = (z / Z - 0.5) / 0.5, e = smooth((1 - u * u - v * v) * 2.2);
        let hm = 0;
        for (const [a, b, H, w1, w2] of ridges) {
          const xc = a * W + b * (z - Z / 2) + 6 * Math.sin(z * 0.09 + a * 7), d = x - xc;
          const prof = d < 0 ? Math.exp(d / w1) : 1 - smooth(d / w2);
          hm = Math.max(hm, H * prof * (0.8 + 0.2 * Math.sin(z * 0.05 + a * 5)));
        }
        env[z * W + x] = e;
        hf[z * W + x] = (hm + 4 + 0.8 * vnoise(x / 7, z / 7)) * e;
      }
      const c = document.createElement('canvas');
      c.width = W; c.height = Hc;
      const g = c.getContext('2d'), img = g.createImageData(W, Hc), d = img.data;
      const L = [-0.78, -0.42, 0.46], lh = Math.hypot(L[0], L[1]), H = (x, z) => hf[Math.max(0, Math.min(Z - 1, z)) * W + Math.max(0, Math.min(W - 1, x))];
      for (let x = 0; x < W; x++) {
        let ymax = Hc;
        for (let z = Z - 1; z >= 0; z--) {
          const i = z * W + x, h = hf[i], y = Math.round(HM + 4 + z * PY - h);
          if (y >= ymax || env[i] <= 0) { ymax = Math.min(ymax, Math.max(y, 0)); continue; }
          const gxh = (H(x + 1, z) - H(x - 1, z)) / 2, gzh = (H(x, z + 1) - H(x, z - 1)) / 2;
          const nl = Math.hypot(gxh, gzh, 1);
          let lam = Math.max(0, (-gxh * L[0] - gzh * L[1] + L[2]) / nl / Math.hypot(...L));
          let sh = 0;
          for (let k = 2; k < 60; k += 2) {
            const sx = Math.round(x + (L[0] / lh) * k), sz = Math.round(z + (L[1] / lh) * k);
            if (sx < 0 || sz < 0) break;
            if (H(sx, sz) > h + k * (L[2] / lh)) { sh = 1; break; }
          }
          const l = clamp01(0.3 + 0.75 * lam * (1 - 0.8 * sh) + (Math.random() < 0.012 ? 0.25 : 0));
          const r = 146 + 108 * l, gg = 172 + 82 * l, b = 212 + 43 * l, a = 255 * smooth(env[i] * 3);
          for (let yy = Math.max(0, y); yy < ymax; yy++) { const o = (yy * W + x) * 4; d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = a; }
          ymax = Math.max(0, y);
        }
      }
      g.putImageData(img, 0, 0);
      return { c, W, base: HM + 4 + Z * PY * 0.5 };
    };
    const DRIFTS = {
      R: () => buildDrift(250, 70, [[0.24, -0.55, 11, 48, 12], [0.48, -0.65, 17, 56, 13], [0.72, -0.5, 13, 46, 11], [0.9, -0.6, 7, 34, 9]]),
      L: () => buildDrift(170, 54, [[0.32, -0.5, 9, 40, 10], [0.6, -0.6, 14, 46, 11], [0.84, -0.5, 8, 32, 9]]),
    };
    const putDrift = (g, key, x) => {
      // Built the first time it is needed.
      if (typeof DRIFTS[key] === 'function') DRIFTS[key] = DRIFTS[key]();
      const D = DRIFTS[key];
      g.drawImage(D.c, x - D.W / 2, groundAt(x, 0.15) - D.base);
    };
    const snowman = (g, x, y, t) => {
      footShadow(g, x + 4, y + 1, 34, 0.22);
      const ball = (cx, cy, r) => {
        const rg = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
        rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.6, '#eef3f9'); rg.addColorStop(1, '#bccbdd');
        g.fillStyle = rg;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(140,165,195,0.5)'; g.lineWidth = 0.7; g.stroke();
      };
      const r1 = 23, r2 = 16.5, r3 = 12;
      const y1 = y - r1 + 3, y2 = y1 - r1 - r2 + 7, y3 = y2 - r2 - r3 + 5;
      // Twig arms behind the middle.
      g.strokeStyle = '#5a3c22'; g.lineCap = 'round';
      [[-1, -0.5], [1, -0.75]].forEach(([side, up]) => {
        g.lineWidth = 2;
        const ax = x + side * r2 * 0.8, ay = y2 - 2, bx = ax + side * 24, by = ay + up * 22;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
        g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(ax + side * 15, ay + up * 14); g.lineTo(ax + side * 19, ay + up * 14 - 7); g.moveTo(bx, by); g.lineTo(bx + side * 5, by - 2); g.moveTo(bx, by); g.lineTo(bx + side * 2, by - 6); g.stroke();
      });
      ball(x, y1, r1); ball(x, y2, r2); ball(x, y3, r3);
      g.fillStyle = '#1e1e22';
      [[y2 - 6], [y2 + 1], [y2 + 8]].forEach(([by]) => { g.beginPath(); g.arc(x + 1, by, 1.7, 0, Math.PI * 2); g.fill(); });
      [[-4, -3], [4, -3]].forEach(([dx, dy]) => { g.beginPath(); g.arc(x + dx, y3 + dy, 1.5, 0, Math.PI * 2); g.fill(); });
      for (let i = 0; i < 5; i++) { const a = 0.45 + (i / 4) * 2.2; g.beginPath(); g.arc(x + Math.cos(a) * 6.5, y3 + 1 + Math.sin(a) * 4.5, 0.9, 0, Math.PI * 2); g.fill(); }
      // Carrot nose.
      const ng = g.createLinearGradient(x, y3 - 2, x, y3 + 2);
      ng.addColorStop(0, '#f39a3a'); ng.addColorStop(1, '#c4621c');
      g.fillStyle = ng;
      g.beginPath(); g.moveTo(x, y3 - 2); g.lineTo(x + 13, y3 + 1); g.lineTo(x, y3 + 2.2); g.closePath(); g.fill();
      // A knitted scarf, its end lifting in the breeze.
      const sw = Math.sin(t * 1.6) * 2;
      g.fillStyle = '#a8262c';
      g.beginPath(); g.ellipse(x, y3 + r3 - 1, r3 + 1.5, 4, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(x + 4, y3 + r3); g.lineTo(x + 10 + sw, y3 + r3 + 15); g.lineTo(x + 3 + sw, y3 + r3 + 16); g.lineTo(x - 1, y3 + r3 + 1); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,220,200,0.55)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x - r3, y3 + r3 - 1); g.lineTo(x + r3, y3 + r3 - 1); g.moveTo(x + 6 + sw * 0.5, y3 + r3 + 8); g.lineTo(x + 1.5 + sw * 0.5, y3 + r3 + 8.5); g.stroke();
    };
    const mix = (hex, to, k) => {
      const n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255, v = to ? 255 : 0;
      return `rgb(${Math.round(r + (v - r) * k)},${Math.round(gg + (v - gg) * k)},${Math.round(b + (v - b) * k)})`;
    };
    const present = (g, x, y, bw, bh, bd, col, rib, snow) => {
      footShadow(g, x + bd * 0.3, y + 1, bw * 0.8, 0.22);
      const dx = bd * 0.55, dy = -bd * 0.45, L = x - bw / 2, R = x + bw / 2, T = y - bh;
      const quad = (pts, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
      quad([L, y, R, y, R, T, L, T], col);
      quad([R, y, R + dx, y + dy, R + dx, T + dy, R, T], mix(col, false, 0.28));
      quad([L, T, R, T, R + dx, T + dy, L + dx, T + dy], mix(col, true, 0.22));
      const rw = Math.max(2, bw * 0.13);
      // Ribbon: down the front, across the side, and crossing on the lid.
      quad([x - rw / 2, y, x + rw / 2, y, x + rw / 2, T, x - rw / 2, T], rib);
      quad([R, T + bh * 0.5 - rw / 2, R + dx, T + dy + bh * 0.5 - rw / 2, R + dx, T + dy + bh * 0.5 + rw / 2, R, T + bh * 0.5 + rw / 2], mix(rib, false, 0.25));
      quad([x - rw / 2, T, x + rw / 2, T, x + rw / 2 + dx, T + dy, x - rw / 2 + dx, T + dy], mix(rib, true, 0.15));
      quad([L + dx / 2, T + dy / 2 - rw / 3, R + dx / 2, T + dy / 2 - rw / 3, R + dx / 2, T + dy / 2 + rw / 3, L + dx / 2, T + dy / 2 + rw / 3], mix(rib, true, 0.15));
      if (snow) {
        g.fillStyle = 'rgba(255,255,255,0.95)';
        g.beginPath(); g.ellipse(x + dx * 0.5 - bw * 0.15, T + dy * 0.5, bw * 0.3, Math.abs(dy) * 0.4 + 1, -0.1, 0, Math.PI * 2); g.fill();
      }
      // Bow.
      const cx = x + dx / 2, cy = T + dy / 2;
      g.fillStyle = rib; g.strokeStyle = mix(rib, false, 0.35); g.lineWidth = 0.7;
      [-1, 1].forEach((sd) => { g.beginPath(); g.ellipse(cx + sd * bw * 0.13, cy - bw * 0.07, bw * 0.14, bw * 0.08, sd * 0.5, 0, Math.PI * 2); g.fill(); g.stroke(); });
      g.beginPath(); g.arc(cx, cy - 1, Math.max(1.5, bw * 0.05), 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(30,20,10,0.25)'; g.lineWidth = 0.6;
      g.strokeRect(L, T, bw, bh);
    };
    const PRESENTS = [
      [60, 0.05, 34, 26, 14, '#b3202a', '#e7c25a'], [46, 0.05, 20, 14, 9, '#e9eef3', '#2f6fd0', 26], [116, 0.5, 26, 30, 12, '#1f6e43', '#d63a3a'], [150, -0.1, 22, 18, 10, '#d6a531', '#1f6e43'],
      [300, 0.3, 30, 22, 12, '#3a5fb0', '#f0f0f0'], [346, 0.62, 22, 26, 10, '#b3202a', '#e9eef3'],
    ];
    // The bonfire: logs in a cone ringed with stones, flames that lick and flicker, smoke behind the star.
    let smoke = [];
    const fireX = X(15), fireY = groundAt(X(15), 0.2);
    let flames = [];
    const STONES = Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * Math.PI * 2 + rand(-0.1, 0.1); return [Math.cos(a) * 38, Math.sin(a) * 9, rand(4, 6.5), rand(0, 0.25)]; });
    const LOGS = [[-0.4, 1], [0.35, 1], [2.2, 0], [2.9, 0], [3.7, 0], [-1.2, 0], [1.4, 1], [5.2, 0]].map(([a, front]) => ({ a, front }));
    // Sticks leaning in to a point, some crossing past it, rebuilt once.
    const STICKS = Array.from({ length: 26 }, (_, i) => {
      const a = (i / 26) * Math.PI * 2 + rand(-0.12, 0.12), r = rand(40, 52);
      return { bx: Math.cos(a) * r, by: Math.sin(a) * r * 0.26 + 3, tx: rand(-8, 8) - Math.cos(a) * rand(-4, 10), ty: -rand(100, 130), w: rand(1.2, 2.4), front: Math.sin(a) > 0 };
    });
    const drawSticks = (g, front, glow) => {
      g.lineCap = 'round';
      STICKS.forEach((k) => {
        if (k.front !== front) return;
        g.strokeStyle = front ? 'rgba(40,18,6,0.8)' : '#1b0f07'; g.lineWidth = k.w;
        g.beginPath(); g.moveTo(fireX + k.bx, fireY + k.by); g.lineTo(fireX + k.tx, fireY + k.ty); g.stroke();
        // The side facing the fire glows.
        g.strokeStyle = `rgba(255,${150 + 60 * glow | 0},70,${0.35 + 0.3 * glow})`; g.lineWidth = Math.max(0.7, k.w * 0.4);
        const f = 0.55;
        g.beginPath(); g.moveTo(fireX + k.bx * 0.96, fireY + k.by); g.lineTo(fireX + k.bx + (k.tx - k.bx) * f, fireY + k.by + (k.ty - k.by) * f); g.stroke();
      });
    };
    const drawFire = (g, t, dt) => {
      const glow = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3);
      // Light pooled on the ground round it.
      g.save();
      g.translate(fireX, fireY);
      g.scale(1, 0.3);
      const pg = g.createRadialGradient(0, 0, 4, 0, 0, 120);
      pg.addColorStop(0, `rgba(255,150,60,${0.55 * glow})`); pg.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = pg;
      g.beginPath(); g.arc(0, 0, 120, 0, Math.PI * 2); g.fill();
      g.restore();
      drawSticks(g, false, glow);
      drawSticks(g, true, glow);
      g.save();
      g.globalCompositeOperation = 'lighter';
      // The body of the fire: tongues that lick up through the sticks.
      for (let i = 0; i < 11; i++) {
        const off = i / 10 - 0.5, nz = 0.5 + 0.5 * Math.sin(t * 6.3 + i * 1.9) * Math.sin(t * 3.7 + i * 0.7);
        const H = (55 + 110 * (1 - Math.abs(off) * 1.7)) * (0.65 + 0.4 * nz), wd = 10 + 8 * (1 - Math.abs(off) * 1.5), bx = fireX + off * 74, base = fireY;
        const sw = Math.sin(t * 4.2 + i * 2.1) * 8 + Math.sin(t * 9.5 + i) * 3;
        const fg = g.createLinearGradient(0, base, 0, base - H);
        fg.addColorStop(0, 'rgba(255,250,215,0.85)'); fg.addColorStop(0.3, 'rgba(255,196,80,0.6)'); fg.addColorStop(0.7, 'rgba(240,110,25,0.32)'); fg.addColorStop(1, 'rgba(180,50,10,0)');
        g.fillStyle = fg;
        g.beginPath();
        g.moveTo(bx - wd, base);
        g.bezierCurveTo(bx - wd * 1.1, base - H * 0.35, bx + sw * 0.4 - wd * 0.4, base - H * 0.7, bx + sw, base - H);
        g.bezierCurveTo(bx + sw * 0.4 + wd * 0.4, base - H * 0.7, bx + wd * 1.1, base - H * 0.35, bx + wd, base);
        g.closePath();
        g.fill();
      }
      // Loose flames that break off the top and burn out as they rise.
      for (let i = 0; i < 70 * dt; i++) flames.push({ x: fireX + rand(-24, 24), y: fireY - rand(30, 110), vx: rand(-12, 12), vy: -rand(70, 130), r: rand(7, 13), age: 0, life: rand(0.45, 0.9) });
      flames.forEach((f) => {
        f.age += dt; f.x += (f.vx + Math.sin(t * 6 + f.r) * 15) * dt; f.y += f.vy * dt;
        const k = f.age / f.life, r = f.r * (1 - 0.6 * k);
        const fg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
        fg.addColorStop(0, `rgba(255,${200 - 120 * k | 0},${90 - 70 * k | 0},${0.5 * (1 - k)})`); fg.addColorStop(1, 'rgba(220,70,20,0)');
        g.fillStyle = fg;
        g.beginPath(); g.ellipse(f.x, f.y, r * 0.7, r * 1.3, 0, 0, Math.PI * 2); g.fill();
      });
      flames = flames.filter((f) => f.age < f.life);
      const cg = g.createRadialGradient(fireX, fireY - 30, 2, fireX, fireY - 30, 60);
      cg.addColorStop(0, `rgba(255,235,170,${0.45 * glow})`); cg.addColorStop(1, 'rgba(255,140,40,0)');
      g.fillStyle = cg;
      g.beginPath(); g.arc(fireX, fireY - 30, 60, 0, Math.PI * 2); g.fill();
      g.restore();
      // Logs lying across the front and a heap of glowing embers, over the foot of the flames.
      g.save();
      const heap = g.createLinearGradient(0, fireY - 10, 0, fireY + 8);
      heap.addColorStop(0, '#5a1e08'); heap.addColorStop(1, '#170a04');
      g.fillStyle = heap;
      g.beginPath();
      g.moveTo(fireX - 62, fireY + 6);
      for (let i = 0; i <= 14; i++) { const x = fireX - 62 + i * (124 / 14); g.lineTo(x, fireY - 3 - Math.sin(i * 1.7) * 3 - (1 - Math.abs(i - 7) / 7) * 7); }
      g.lineTo(fireX + 62, fireY + 6);
      g.quadraticCurveTo(fireX, fireY + 13, fireX - 62, fireY + 6);
      g.fill();
      [[-58, 6, -4, -10], [56, 8, 6, -6], [-26, 10, 34, 8], [-8, 4, 40, -9]].forEach(([x1, y1, x2, y2]) => {
        const lg = g.createLinearGradient(0, fireY + Math.min(y1, y2) - 4, 0, fireY + Math.max(y1, y2) + 4);
        lg.addColorStop(0, '#6a3214'); lg.addColorStop(1, '#1e0f07');
        g.strokeStyle = lg; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(fireX + x1, fireY + y1); g.lineTo(fireX + x2, fireY + y2); g.stroke();
        g.strokeStyle = `rgba(255,140,50,${0.5 + 0.3 * glow})`; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(fireX + x1, fireY + y1 - 3); g.lineTo(fireX + x2, fireY + y2 - 3); g.stroke();
      });
      g.restore();
      // Embers glowing in the bed.
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4, r = 6 + (i % 5) * 5, fl = 0.5 + 0.5 * Math.sin(t * 7 + i * 1.3);
        g.fillStyle = `rgba(255,${110 + 60 * fl | 0},40,${0.5 * fl})`;
        g.beginPath(); g.ellipse(fireX + Math.cos(a) * r, fireY + 2 + Math.sin(a) * r * 0.22, 3.5, 1.6, 0, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    };
    const groundStems = (lk) => {
      if (lk === 'summer') {
        const kinds = ['poppy', 'daisy', 'echinacea', 'rudbeckia', 'cornflower', 'daisy', 'poppy', 'echinacea', 'rudbeckia'];
        const xs = [];
        for (let tries = 0; xs.length < kinds.length && tries < 200; tries++) { const x = gx + grx * rand(-0.82, 0.82); if (!xs.some((o) => Math.abs(o - x) < 34)) xs.push(x); }
        xs.map((x, i) => ({ x, y: groundAt(x, rand(-0.5, 0.75)), kind: kinds[i] })).sort((p, q) => p.y - q.y).forEach(({ x, y, kind }, i) => {
          const [a, b] = SIZE[kind], back = (gy - y) / gry;
          stems.push({ ground: true, gx: x, gy: y, kind, born: 1 + i * 0.45 + rand(0, 0.3), len: rand(85, 185) * (1 + 0.15 * back), lean: rand(-0.12, 0.12), bend: rand(-1, 1), size: rand(a, b) * (1.05 - 0.12 * back), ph: rand(0, 6.3), spin: rand(0, 6.3), tip: null, open: 0 });
        });
      }
      if (lk === 'spring') {
        // A patch of daffodils on the left of the ground, where the presents and the snowman stand in other seasons.
        for (let i = 0; i < 8; i++) {
          const x = gx + grx * (-0.72 + i * 0.045 + rand(-0.015, 0.015)), [a, b] = SIZE.daffodil, white = Math.random() < 0.25;
          stems.push({ ground: true, gx: x, gy: groundAt(x, rand(-0.35, 0.25)), kind: 'daffodil', col: white ? '#fff6d8' : '#fbe46a', mid: white ? '#f6b21e' : pick(['#f39a1c', '#f7c43a']),
            born: 1 + i * 0.3 + rand(0, 0.3), len: rand(80, 125), lean: rand(-0.1, 0.1), bend: rand(-1, 1), size: rand(a, b), ph: rand(0, 6.3), spin: rand(0, 6.3), tip: null, open: 0 });
        }
        // Crocuses tucked in among them, some between the daffodils and a couple at the front edge of the clump.
        [[-0.75, 0.3], [-0.68, 0.05], [-0.61, 0.45], [-0.535, -0.1], [-0.47, 0.35], [-0.4, 0.1], [-0.36, 0.5]].forEach(([u, dep], i) => {
          const x = gx + grx * (u + rand(-0.01, 0.01)), [a, b] = SIZE.crocus;
          stems.push({ ground: true, gx: x, gy: groundAt(x, dep + rand(-0.05, 0.05)), kind: 'crocus', col: pick(['#8a5cc8', '#b490e6', '#f3eefa', '#8a5cc8']),
            born: 2 + i * 0.25, len: rand(30, 40), lean: rand(-0.08, 0.08), bend: 0, size: rand(a, b), ph: rand(0, 6.3), spin: rand(0, 6.3), tip: null, open: 0 });
        });
        stems.sort((p, q) => p.gy - q.gy);
      }
      if (lk === 'autumn') {
        const kinds = ['bronze', 'seedhead', 'aster', 'plume', 'bronze', 'aster', 'plume', 'seedhead', 'aster', 'plume'];
        const xs = [];
        for (let tries = 0; xs.length < kinds.length && tries < 200; tries++) { const x = gx + grx * rand(-0.82, 0.82); if (!xs.some((o) => Math.abs(o - x) < 30)) xs.push(x); }
        xs.map((x, i) => ({ x, y: groundAt(x, rand(-0.5, 0.7)), kind: kinds[i] })).sort((p, q) => p.y - q.y).forEach(({ x, y, kind }) => {
          const [a, b] = SIZE[kind];
          stems.push({ ground: true, gx: x, gy: y, kind, dry: true, droop: (Math.random() < 0.5 ? -1 : 1) * rand(0.06, 0.26), born: -10,
            len: kind === 'plume' ? rand(130, 180) : rand(75, 150), lean: rand(-0.1, 0.1), bend: rand(-1, 1), size: rand(a, b), ph: rand(0, 6.3), spin: rand(0, 6.3), tip: null, open: 0 });
        });
        // Two clumps still in flower.
        [[-0.5, 0.3], [0.48, 0.15]].forEach(([u, dep]) => {
          for (let j = 0; j < 3; j++) {
            const x = gx + grx * u + (j - 1) * 13, kind = j === 1 ? 'bronze' : 'aster', [a, b] = SIZE[kind];
            stems.push({ ground: true, gx: x, gy: groundAt(x, dep + j * 0.12), kind, dry: true, fresh: true, droop: rand(-0.12, 0.12), born: -10,
              len: rand(85, 125), lean: (j - 1) * 0.12, bend: rand(-1, 1), size: rand(a, b) * 1.1, ph: rand(0, 6.3), spin: rand(0, 6.3), tip: null, open: 0 });
          }
        });
      }
    };

    // ---- State for the current look.
    let look = null, since = 0, last = performance.now(), ev = null, nextEv = 0, evCount = 0, relStart = null, nextRel = 0, shed = false;
    let flakes = [], chunks = [], drops = [], beads = [], wake = [], leaves = [], bats = [], embers = [], trail = [], flowers = [];
    let stems = [], bees = [], flies = [], splashes = [], day = 0, paleSky = 0, shove = 0, shoveV = 0;
    let shakeAt = -99, shakeShed = true;
    // The star's own moves, now and then (the relief is only played when asked for, from the menu): a hop for now.
    // jolt is the landing, fading over a couple of seconds, for whatever is on the star to respond to.
    let tiltV = 0, tiltE = 0;
    const breathAxis = new T.Vector3(), breathQ = new T.Quaternion(), keyLow = new T.Vector3(), breathH = new T.Vector3();
    let flipOrder = null, runAt = 0, runNext = 0;
    let move = null, nextMove = 20, jolt = 0, shineAt = () => 0, ringAt = () => 0;
    const ripV = new T.Vector3();
    let acc = 0, drift = 0, nextRocket = 0, msgCount = 0, night = 0;
    // Presence of the scene (0 = the star alone, 1 = the scene in full), its phase and when the phase ends (ms).
    let compiling = false, pres = 0, phase = 'alone', phaseEnd = performance.now() + (this.startIn ? 0 : SEQ.FIRST * 1000), seqMode = null, tourAt = 0, pendingPlay = null, tintAt = -1, fadeMats = [];
    const TOUR = Object.keys(LOOKS);
    const sky = Array.from({ length: 70 }, () => ({ x: rand(0, w), y: rand(0, h * 0.85), r: rand(0.4, 1.3), ph: rand(0, 6.3) }));
    const flake = (anywhere, fromLeft) => ({
      x: fromLeft ? rand(-30, -5) : rand(-40, w + 40), y: anywhere || fromLeft ? rand(-10, h) : rand(-60, -5),
      r: rand(1.3, 3.4), vy: rand(22, 45), vx: rand(-5, 5), ph: rand(0, 6.3),
    });
    const leaf = (anywhere, fromLeft) => ({
      x: fromLeft ? rand(-40, -10) : rand(-20, w), y: fromLeft ? rand(0, h * 0.8) : anywhere ? rand(-10, h) : rand(-40, -10),
      vx: rand(-6, 15), vy: rand(22, 38), r: rand(7, 11), rot: rand(0, 6.3), spin: rand(-2, 2), ph: rand(0, 6.3),
      col: pick(LEAF), sticky: Math.random() < 0.85, rest: 0,
    });
    // Summer: stems grow up from the level top edges of the pieces, each with a flower at its tip.
    const KINDS = ['poppy', 'daisy', 'echinacea', 'rudbeckia', 'cornflower', 'rose', 'rose'];
    const SIZE = { poppy: [21, 26], daisy: [19, 23], cornflower: [16, 19], echinacea: [22, 26], rudbeckia: [20, 24], rose: [27, 31], bronze: [19, 22], seedhead: [17, 20], aster: [13, 16], plume: [20, 24], daffodil: [34, 40], crocus: [26, 30] };
    const plantStems = () => {
      const spots = [];
      // Level edges first, then gentler slopes if there is room for more.
      const runs = [...ledges].sort(() => Math.random() - 0.5).concat(caps.filter((c) => c.flat <= 0.6 && c.flat > 0.4));
      for (const c of runs) {
        if (spots.length >= 10) break;
        for (let tries = 0; tries < 5; tries++) {
          const f = rand(0.2, 0.8), sx = c.a[0] + (c.b[0] - c.a[0]) * f, sy = c.a[1] + (c.b[1] - c.a[1]) * f;
          if (!painted(sx, sy + 6) || spots.some((o) => Math.hypot(o.sx - sx, o.sy - sy) < 56)) continue;
          spots.push({ sx, sy: sy + 2, k: c.k });
          break;
        }
      }
      // Then a few growing straight out of the paint.
      for (let i = 0; i < 30 && spots.length < 14; i++) { const sp = randomPaint(56, spots); if (sp) spots.push(sp); }
      const kinds = [...KINDS].sort(() => Math.random() - 0.5);
      while (kinds.length < spots.length) kinds.push(pick(KINDS));
      spots.forEach((p, i) => {
        const kind = kinds[i], [a, b] = SIZE[kind];
        stems.push({ ...p, kind, born: 0.4 + i * 0.4 + rand(0, 0.3), len: rand(30, 56), lean: rand(-0.2, 0.2), bend: rand(-1, 1),
          size: rand(a, b), ph: rand(0, 6.3), spin: rand(0, 6.3), tip: null, open: 0 });
      });
      for (let i = 0; i < 4; i++) bees.push({ kind: 'bee', x: i % 2 ? w + 20 : -20, y: rand(h * 0.2, h * 0.6), vx: 0, vy: 0, enter: 5 + i * 3, state: 'wander', target: null, next: 0, ph: rand(0, 6.3) });
    };
    const bloom = (born) => {
      const spot = randomPaint(95, flowers.filter((f) => born < f.dies));
      if (spot) flowers.push({ ...spot, born, dies: born + rand(24, 32), size: rand(0.8, 1.2), fl: pick(SPRING_FLOWERS), spin: rand(0, 6) });
    };
    const bloomAt = (sx, sy, t) => {
      if (!painted(sx, sy) || (sy < topY + 120 && Math.abs(sx - 400) < 110)) return false;
      if (flowers.some((f) => t < f.dies && Math.hypot(f.sx - sx, f.sy - sy) < 100)) return false;
      flowers.push({ sx, sy, k: pieceAt(sx, sy), born: t + 0.15, dies: t + rand(24, 32), size: rand(0.8, 1.2), fl: pick(SPRING_FLOWERS), spin: rand(0, 6) });
      return true;
    };
    // A cumulus built from cPuffs: a flat-ish base row, a mound and a tower, with small cPuffs round the
    // upper rim. They melt into one another (a smooth union of spheres), are lit from the upper left with
    // self-shadowing, and go grey underneath. It forms base first, then billows up.
    const CW = 360, CH = 180;
    const hash = (x, y) => {
      let k = Math.imul(x, 374761393) + Math.imul(y, 668265263);
      k = Math.imul(k ^ (k >>> 13), 1274126177);
      return ((k ^ (k >>> 16)) >>> 0) / 4294967295;
    };
    const vnoise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    const fbm = (x, y) => { let s = 0, a = 0.5, f = 1; for (let o = 0; o < 4; o++) { s += a * vnoise(x * f + o * 31, y * f - o * 17); a *= 0.5; f *= 2.03; } return s; };
    // Puffs: [x, y, r, z, delay]. A flat-ish base row, a mound over it, a tower on top, then
    // little sub-cPuffs round the upper rim of each so the top goes cauliflower.
    const C_BASE = 142;
    const cPuffs = [];
    const addPuff = (x, y, r, z, dl) => cPuffs.push([x, y, r, z, dl]);
    for (let i = 0; i < 8; i++) { const x = 62 + i * 34 + rand(-5, 5); addPuff(x, C_BASE - 22 + rand(-3, 3), rand(25, 31), rand(0, 8), 0.05 + Math.abs(i - 3.5) * 0.04); }
    [[120, 104, 38], [176, 96, 44], [236, 104, 40], [286, 116, 30], [84, 118, 28]].forEach(([x, y, r], i) => addPuff(x + rand(-4, 4), y + rand(-4, 4), r, 14 + rand(0, 8), 0.2 + i * 0.03));
    [[152, 66, 32], [196, 58, 36], [232, 74, 28], [176, 38, 24]].forEach(([x, y, r], i) => addPuff(x + rand(-3, 3), y + rand(-3, 3), r, 26 + rand(0, 6), 0.38 + i * 0.05));
    const cCore = cPuffs.length;
    for (let i = 0; i < cCore; i++) {
      const [x, y, r, z, dl] = cPuffs[i];
      if (y > 118) continue;
      const n = 3;
      for (let j = 0; j < n; j++) {
        const a = -Math.PI / 2 + (j - (n - 1) / 2) * 0.85 + rand(-0.2, 0.2);
        const rr = r * rand(0.36, 0.48);
        addPuff(x + Math.cos(a) * (r - rr * 0.55), y + Math.sin(a) * (r - rr * 0.55), rr, z + r * 0.35, dl + 0.12 + j * 0.03);
      }
    }
    const cHeight = new Float32Array(CW * CH), cCov = new Float32Array(CW * CH);
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = CW; cloudCanvas.height = CH;
    const ccx = cloudCanvas.getContext('2d');
    const cloudImg = ccx.createImageData(CW, CH);
    const seedX = rand(0, 500), seedY = rand(0, 500);
    const cAcc = new Float32Array(CW * CH);
    const shapeCloud = (grow) => {
      cAcc.fill(0); cCov.fill(0);
      const K = 0.3;
      for (const [px, py, pr, pz, dl] of cPuffs) {
        const k = smooth((grow - dl) / 0.45);
        if (k <= 0) continue;
        const r = pr * (0.62 + 0.38 * k), r0 = r * 1.14;
        const x0 = Math.max(0, Math.floor(px - r0)), x1 = Math.min(CW - 1, Math.ceil(px + r0));
        const y0 = Math.max(0, Math.floor(py - r0)), y1 = Math.min(CH - 1, Math.ceil(py + r0));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const i = y * CW + x, dx = x - px, dy = y - py;
          const rr = r * (0.92 + 0.2 * fbm(x / 10 + seedX, y / 10 + seedY));
          const d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr) continue;
          // Smooth union of the cPuffs, so lobes melt into each other rather than meeting at a seam.
          const hz = d2 < r * r ? Math.sqrt(r * r - d2) : 0;
          cAcc[i] += Math.exp(K * (pz + hz));
          cCov[i] = Math.max(cCov[i], smooth((1 - Math.sqrt(d2) / rr) * rr / (4 + 14 * (1 - k))) * k * k);
        }
      }
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        const i = y * CW + x;
        cHeight[i] = cAcc[i] > 0 ? Math.log(cAcc[i]) / K + 2.2 * vnoise(x / 11 + seedY, y / 11 + seedX) : -50;
      }
      const d = cloudImg.data;
      const LIT = [-0.42, -0.7, 0.58];
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        const i = y * CW + x;
        if (cCov[i] <= 0) { d[i * 4 + 3] = 0; continue; }
        const hl = cHeight[y * CW + Math.max(0, x - 1)], hr = cHeight[y * CW + Math.min(CW - 1, x + 1)];
        const hu = cHeight[Math.max(0, y - 1) * CW + x], hd = cHeight[Math.min(CH - 1, y + 1) * CW + x];
        let gx = Math.max(-6, Math.min(6, (hr - hl) / 2)), gy = Math.max(-6, Math.min(6, (hd - hu) / 2));
        const ml = Math.hypot(gx, gy, 1);
        let lam = (-gx * LIT[0] - gy * LIT[1] + LIT[2]) / ml;
        lam = clamp01((lam + 0.3) / 1.3);
        let sh = 0;
        for (let s = 1; s <= 16; s++) {
          const qx = Math.round(x + s * 1.5 * LIT[0]), qy = Math.round(y + s * 1.5 * LIT[1]);
          if (qx < 0 || qy < 0 || qx >= CW) break;
          const hq = cHeight[qy * CW + qx], rise = cHeight[i] + s * 1.5 * LIT[2] * 1.4;
          if (hq > rise) sh = Math.max(sh, clamp01((hq - rise) / 14));
        }
        let l = lam * (1 - 0.5 * sh);
        const under = smooth((y - (C_BASE - 60)) / 70);
        l = clamp01(l * (1 - 0.5 * under) + 0.1);
        const baseCut = smooth((C_BASE + 8 * (vnoise(x / 26 + seedX, 3.1) - 0.5) - y) / 6);
        // Tops stay a touch off-white and the rim goes grey, so the cloud still reads on a white page.
        const rim = smooth((Math.hypot(gx, gy) - 1.2) / 3);
        l = l * (1 - 0.22 * rim);
        d[i * 4] = 88 + 150 * l; d[i * 4 + 1] = 96 + 146 * l; d[i * 4 + 2] = 118 + 131 * l;
        d[i * 4 + 3] = 255 * cCov[i] * baseCut * Math.min(1, grow * 2);
      }
      ccx.putImageData(cloudImg, 0, 0);
    };
    let cloudGrow = -1;
    const rainCloud = (g, x, y, grow, t) => {
      if (grow <= 0.01) return;
      if (Math.abs(grow - cloudGrow) > 0.025 || (grow >= 1 && cloudGrow < 1)) { shapeCloud(grow); cloudGrow = grow; }
      const sc = 0.86 + Math.sin(t * 0.6) * 0.008;
      g.drawImage(cloudCanvas, x - (CW / 2) * sc, y - 120 * sc, CW * sc, CH * sc);
    };
    const reset = (now) => {
      look = this.state.look;
      since = now;
      tintPieces(LOOKS[look].tint ? [LOOKS[look].tint[0], LOOKS[look].tint[1] * pres] : null, LOOKS[look].night ? pres : 0);
      paintStarArt();
      ev = null; nextEv = 3; evCount = 0; relStart = null; nextRel = 22; shed = false; shakeAt = -99; shakeShed = true; move = null; nextMove = 18; jolt = 0;
      chunks = []; drops = []; beads = []; wake = []; trail = []; rockets = []; sparks = []; flashes = []; glyphs = []; embers = []; flowers = [];
      flakes = []; leaves = []; bats = []; stems = []; bees = []; flies = []; splashes = [];
      buildGround(look); buildProps(look); smoke = []; flames = [];
      if (look === 'summer') plantStems();
      if (look === 'summer' || look === 'autumn' || look === 'spring') groundStems(look);
      acc = look === 'newyear' ? 0.3 : 0.35; drift = 0; nextRocket = 0.4; msgCount = 0;
      if (look === 'winter' || look === 'christmas' || look === 'newyear') for (let i = 0; i < 130; i++) flakes.push(flake(true));
      if (look === 'autumn') for (let i = 0; i < 12; i++) leaves.push(leaf(true));
      if (look === 'halloween') for (let i = 0; i < 3; i++) bats.push({ x: rand(-300, w), y: rand(30, H0 * 0.7), vx: rand(70, 120), vy: 0, r: i === 0 ? rand(10, 12) : rand(6.5, 8.5), ph: rand(0, 6.3), behind: i > 0 });
      if (look === 'spring') for (let i = 0; i < 7; i++) bloom(0.4 + i * 0.4);
      santa.visible = look === 'christmas' && !(this.lightStyle || XMAS_LIGHTS);
      witch.visible = false;
      // Everything of the scene in 3D fades with it: collect those materials once per scene.
      fadeMats = [];
      [propRoot, hatPivot].forEach((r) => r.traverse((o) => {
        if (!o.material) return;
        [].concat(o.material).forEach((m) => {
          if (m.userData.op === undefined) m.userData = { ...m.userData, op: m.opacity, tr: m.transparent };
          // Transparent from the start: switching it on and off for each fade recompiles the shader, a long stall on
          // weak GPUs at the start and end of every fade.
          if (!m.transparent) { m.transparent = true; m.needsUpdate = true; }
          if (!fadeMats.includes(m)) fadeMats.push(m);
        });
      }));
      // Compile the new scene's shaders in the background; the fade waits for them (compiling on the first frame of the
      // fade stalls it). Hidden things are skipped by compile, so show them for the call.
      compiling = false;
      if (renderer.compileAsync) {
        const pv = propRoot.visible, hv = hatPivot.visible;
        propRoot.visible = hatPivot.visible = true;
        compiling = true;
        Promise.all([renderer.compileAsync(propScene, camera), renderer.compileAsync(hatScene, camera)])
          .catch(() => {}).then(() => { compiling = false; });
        propRoot.visible = pv; hatPivot.visible = hv;
      }
      tintAt = -1;
      tip.set(0, 0, 0); tipV.set(0, 0, 0); lastP.copy(top.mesh.position); lastV.set(0, 0, 0); lastR.set(0, 0, 0);
    };
    const startEvent = (t) => {
      const list = LOOKS[look].events, name = list[evCount++ % list.length];
      ev = { name, start: t, dur: EVENTS[name][1] };
      if (name === 'message') {
        const d = new Date(), year = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear();
        // The digits sit on an arc round the star's centre, from over the left arm, over the top point, to over the right arm.
        // (A flat arch in star pixels: there is little sky above the top point.)
        const digits = String(year).split(''), size = Math.round(200 * s);
        digits.forEach((ch, i) => {
          const th = Math.PI * (0.8 - 0.6 * (i / (digits.length - 1))), dx = X(397 + Math.cos(th) * 460), dy = Y(262 - Math.sin(th) * 275);
          const rot = 0.55 * Math.atan2(275 * Math.cos(th), 460 * Math.sin(th));
          const delay = i * 0.5, dur = rand(0.95, 1.1);
          rockets.push({ x0: dx + rand(-25, 25), x1: dx, y1: dy, age: -delay, dur, then: (x, y) => {
            flashes.push({ x, y, age: 0 });
            for (let k = 0; k < 26; k++) {
              const a = (k / 26) * Math.PI * 2, v = rand(90, 150);
              sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: rand(0.5, 0.8), drag: 2.4, grav: 50, col: '255,214,120', size: 1.6, trail: 0.04, ph: rand(0, 6.3) });
            }
            spellDigit(ch, size, dx, dy, rot, x, y, t + delay + dur);
          } });
        });
      }
      if (name === 'butterfly') {
        const n = Math.random() < 0.6 ? 2 : 1, cols = [...FLY].sort(() => Math.random() - 0.5);
        for (let i = 0; i < n; i++) {
          const left = Math.random() < 0.5;
          flies.push({ kind: 'fly', x: left ? -30 : w + 30, y: rand(h * 0.15, h * 0.55), vx: 0, vy: 0, state: 'wander', delay: t + i * 1.6, rest: rand(3.5, 5.5), col: cols[i], ph: rand(0, 6.3), target: null, tilt: rand(-0.25, 0.25), out: left ? 1 : -1, since: t + i * 1.6 });
        }
      }
    };
    const endEvent = (t) => {
      // After a blizzard the star shudders, its pieces pull apart a little, and the snow falls off.
      if (ev.name === 'blizzard') { shakeAt = t + 0.8; shakeShed = false; }
      if (ev.name === 'shower' && (ev.blooms || 0) < 2) for (let i = 0; i < 2; i++) bloom(t + 0.3 + i * 0.5);
      ev = null;
      nextEv = t + rand(13, 20);
    };

    // What the mode asks for: which scene, and whether it comes and goes or stays.
    const want = () => {
      const m = this.state.mode || 'auto';
      if (m === 'auto') return { look: lookFor(new Date()), cycle: true };
      if (m === 'tour') return { look: TOUR[tourAt % TOUR.length], cycle: true, tour: true };
      if (m === 'star') return { look: null };
      if (m.startsWith('ev:')) { const [, lk, name] = m.split(':'); return { look: lk === 'star' ? null : lk, play: name }; }
      // A scene's events one after another, round and round; for the star, its moves and then its rise.
      if (m.startsWith('run:')) { const lk = m.slice(4); return { look: lk === 'star' ? null : lk, run: lk }; }
      return { look: m };
    };
    const sequence = (now) => {
      const W = want();
      if (this.state.mode !== seqMode) {
        // A new choice: fade out what's on show (quickly), then bring in what was asked for.
        const first = seqMode === null;
        seqMode = this.state.mode;
        runAt = 0; runNext = 0; evCount = 0;
        if (W.play === 'relief') { this.cmd.raise = true; }
        else if (W.play) pendingPlay = W.play;
        if (!first) {
          if (W.look && W.look === look && pres > 0) { phase = 'in'; }
          else if (pres > 0) { phase = 'out'; phaseEnd = now + 1200; }
          else { phase = 'alone'; phaseEnd = now; }
        }
      }
      const fadeTo = (p, secs) => { pres = Math.max(0, Math.min(1, pres + (p > pres ? 1 : -1) * (16.7 / 1000) / secs * Math.max(1, (now - (this.lastSeq || now)) / 16.7))); };
      this.lastSeq = now;
      if (phase === 'alone') {
        pres = 0;
        if (W.look && (now >= phaseEnd || !W.cycle) && (!W.cycle || (!move && relStart === null))) {
          if (W.look !== this.state.look) { this.state.look = W.look; this.setState({ look: W.look }); }
          phase = 'in';
        }
      } else if (phase === 'in') {
        if (!W.look) { phase = 'out'; }
        else if (look !== W.look) { phase = 'alone'; phaseEnd = now; }
        else {
          if (!compiling) fadeTo(1, SEQ.FADE);
          if (pres >= 1) { phase = 'hold'; phaseEnd = now + (W.tour ? SEQ.TOUR_HOLD : SEQ.HOLD) * 1000; nextEv = Math.min(nextEv, (now - since) / 1000 + 3); }
        }
      } else if (phase === 'hold') {
        pres = 1;
        if (!W.look || W.look !== look) { phase = 'out'; }
        // (Not while an event, a move or the rise is playing: it waits for them to finish.)
        else if (W.cycle && now >= phaseEnd && !ev && !move && relStart === null) { phase = 'out'; }
      } else if (phase === 'out') {
        fadeTo(0, this.state.mode === seqMode && W.cycle && W.look === look ? SEQ.FADE : 1.2);
        if (pres <= 0) {
          phase = 'alone';
          if (W.tour) tourAt++;
          phaseEnd = now + (W.cycle && W.look === look ? (W.tour ? SEQ.TOUR_ALONE : SEQ.ALONE) * 1000 : 0);
        }
      }
      // Show it: the 2D layers by their opacity, the 3D things by their materials, the star's tint by degrees.
      const op = String(Math.round(pres * 1000) / 1000);
      if (back.style.opacity !== op) { back.style.opacity = op; front.style.opacity = op; }
      fadeMats.forEach((m) => { m.opacity = m.userData.op * pres; });
      propRoot.visible = hatPivot.visible = pres > 0.001;
      // Re-tint only looks that tint the star or have night glass, in fewer steps below full quality: each re-tint
      // redraws and re-uploads every piece's textures.
      const tintStep = Q === 2 ? 0.08 : 0.24;
      if (look && (LOOKS[look].tint || LOOKS[look].night) && (tintAt < 0 || Math.abs(pres - tintAt) > tintStep || (pres !== tintAt && (pres === 0 || pres === 1)))) {
        const tn = LOOKS[look].tint;
        tintPieces(tn ? [tn[0], tn[1] * pres] : null, LOOKS[look].night ? pres : 0);
        tintAt = pres;
      }
    };

    let frame = 0, lastDraw = 0, idleDrawn = false, slow = [];
    const loop = (now) => {
      // Below full quality, 30 frames a second (on a 60 or 120 Hz screen, every second or fourth refresh).
      if (Q < 2 && now - lastDraw < 31) { this.raf = requestAnimationFrame(loop); return; }
      const gap = now - lastDraw;
      lastDraw = now;
      frame++;
      sequence(now);
      if (look !== this.state.look) reset(now);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - since) / 1000;

      // Events and the relief take turns.
      if (this.cmd.raise) { this.cmd.raise = false; if (relStart === null) { relStart = now; shed = false; } }
      if (this.cmd.play) { this.cmd.play = false; if (!ev) { if (phase === 'hold') startEvent(t); else if (want().look) { pendingPlay = pendingPlay || true; if (phase === 'alone') phaseEnd = now; } } }
      if (pendingPlay && phase === 'hold' && !ev) {
        // A chosen moment: start that event (or the next one of this scene).
        const list = LOOKS[look].events, want = pendingPlay === true ? null : list.indexOf(pendingPlay);
        if (want !== null && want >= 0) evCount = want;
        pendingPlay = null;
        startEvent(t);
      }
      if (ev && t > ev.start + ev.dur) endEvent(t);
      const RUN = want().run;
      if (RUN && !ev && !move && relStart === null && t >= runNext) {
        if (RUN !== 'star' && phase === 'hold') { startEvent(t); runNext = t + ev.dur + 3; }
        else if (RUN === 'star' && pres === 0) {
          const step = STAR_RUN[runAt++ % STAR_RUN.length];
          if (step === 'relief') { relStart = now; shed = false; runNext = t + LOOP / 1000 + 2; }
          else { move = { name: step, start: t, dur: MOVE_DUR[step] }; runNext = t + MOVE_DUR[step] + 4; }
        }
      }
      if (!RUN && !ev && !move && relStart === null && t >= nextEv && phase === 'hold') startEvent(t);
      if (this.cmd.move && !move) { move = { name: this.cmd.move, start: t, dur: MOVE_DUR[this.cmd.move] || 2 }; this.cmd.move = null; }
      // (Moves only while the scene is fully up or fully gone, never during a fade.)
      if (!RUN && !ev && !move && relStart === null && t >= nextMove && t > shakeAt + 2 && (phase === 'hold' || (phase === 'alone' && pres === 0))) {
        const MOVES = { flip: 3, ripple: 3, breathe: 2.8, tilt: 5 }, names = Object.keys(MOVES).filter((m) => m !== this.lastMove);
        const name = names[Math.floor(Math.random() * names.length)];
        this.lastMove = name;
        move = { name, start: t, dur: MOVES[name] };
      }
      if (move && t > move.start + move.dur + 2.5) { move = null; nextMove = t + rand(22, 34); nextEv = Math.max(nextEv, t + 3); }
      // The star alone and still: the scene's layers are hidden and the star doesn't move, so draw nothing.
      const idle = phase === 'alone' && pres === 0 && relStart === null && !move;
      if (idle && idleDrawn) { this.raf = requestAnimationFrame(loop); return; }
      idleDrawn = idle;
      // Too slow? Once a scene is up, if the median time between frames (of the last 60) is well over the target
      // (60 fps at quality 2, 30 below), drop a level, in place: no restart, nothing visible but a calmer frame rate.
      // The site is told (onSlow) so a later restart, for a new size, starts there.
      if (this.onSlow && Q > 0 && phase === 'hold' && t > 3) {
        slow.push(gap);
        if (slow.length > 60) slow.shift();
        const median = slow.length === 60 ? slow.slice().sort((a, b) => a - b)[30] : 0;
        if (median > (Q === 2 ? 22 : 45)) {
          Q--;
          slow = [];
          renderer.shadowMap.autoUpdate = false;
          this.onSlow(Q, median);
        }
      }
      const e = ev ? envelope((t - ev.start) / ev.dur, 0.2, 0.3) : 0;
      const on = (name) => (ev && ev.name === name ? e : 0);

      // The relief: 0 = the flat logo, 1 = full relief, as on the Relief board.
      let raised = 0, swell = 0, k = 0;
      if (relStart !== null) {
        const r = (now - relStart) / LOOP;
        if (r >= 1) { relStart = null; nextRel = t + 40; nextEv = Math.max(nextEv, t + 3); }
        else {
          if (r >= 0.08 && r < 0.2) raised = easeInOut((r - 0.08) / 0.12);
          else if (r >= 0.2 && r < 0.8) raised = 1;
          else if (r >= 0.8 && r < 0.93) raised = 1 - easeInOut((r - 0.8) / 0.13);
          swell = r > 0.22 && r < 0.38 ? Math.sin(easeInOut((r - 0.22) / 0.16) * Math.PI) : 0;
          // With a scene round it the star does not fly apart here: it rises, swells and leans.
        }
      }
      const ms = now - since;
      // Breathe: the relief rises, the star comes towards us and cups, its pieces hinged at the middle like petals, then
      // settles back. The ripple: a wave, and a smaller one behind it, running out through the paint from the middle.
      const breath = move && move.name === 'breathe' ? Math.pow(Math.sin(Math.PI * clamp01((t - move.start) / move.dur)), 2) : 0;
      const ripU = move && move.name === 'ripple' ? clamp01((t - move.start) / move.dur) : null;
      const ripEnv = ripU === null ? 0 : smooth(ripU / 0.1) * (1 - smooth((ripU - 0.75) / 0.25));
      raised = Math.max(raised, 0.8 * breath);
      // For both, the paint's own glow goes down and a low light from the side comes up, so each slope and face shades.
      // The flip: the arm pieces turn right over about their own length, one after another round the star.
      const flipU = move && move.name === 'flip' ? (t - move.start) / move.dur : null;
      const flipEnv = flipU === null ? 0 : envelope(flipU, 0.12, 0.2);
      // (The flip keeps the paint's own brightness: dimmed for it, the star just looked dark.)
      const mv = Math.max(breath, ripEnv);
            hemi.intensity = 0.35 * raised + 0.3 * ripEnv;
      key.intensity = 1.9 * raised + 3 * ripEnv;
      rim.intensity = 0.7 * raised;
      scene.environmentIntensity = 0.35 * raised + 0.1 * ripEnv;
      const shake = envelope((t - shakeAt) / 1.8, 0.2, 0.45);
      meshes.forEach((p, i) => {
        p.mats.forEach((m) => { m.emissiveIntensity = 1 - Math.max(0.55 * raised, 0.6 * mv); });
        p.walls.forEach((m) => { m.visible = raised > 0.01; m.opacity = smooth(raised * 4); });
        p.mesh.scale.z = Math.max(0.03, raised * (1 + swell * 2.5));
        const jx = Math.sin(t * 47 + i * 1.7) * 5 * shake, jy = Math.cos(t * 53 + i * 2.3) * 4 * shake, apart = k + 0.09 * shake;
        p.mesh.position.set(p.home.x + p.out.x * apart + jx, p.home.y + p.out.y * apart + jy, p.out.z * k);
        p.mesh.rotation.set(p.tumble.x * k, p.tumble.y * k, p.tumble.z * k + Math.sin(t * 41 + i) * 0.035 * shake);
        if (breath > 0 && i > 0) {
          // Each arm piece is hinged at the middle of the star like a petal: its outer end swings towards us, so the
          // star cups, and each arm, facing a different way, takes the light differently.
          breathAxis.set(-p.out.y, p.out.x, 0).normalize();
          breathQ.setFromAxisAngle(breathAxis, -0.3 * breath);
          p.mesh.quaternion.premultiply(breathQ);
          breathH.set(meshes[0].home.x - p.home.x, meshes[0].home.y - p.home.y, 0);
          p.mesh.position.add(breathH).sub(breathH.applyQuaternion(breathQ));
        } else if (breath > 0) p.mesh.position.z += 30 * breath;
        if (flipU !== null && i > 0) {
          if (!flipOrder) flipOrder = meshes.map((m, j) => j).filter((j) => j > 0).sort((a, b) => Math.atan2(meshes[b].out.y, meshes[b].out.x) - Math.atan2(meshes[a].out.y, meshes[a].out.x));
          const u = clamp01((flipU * move.dur - 0.25 - flipOrder.indexOf(i) * 0.3) / 1.0);
          if (u > 0 && u < 1) {
            breathAxis.set(p.out.x, p.out.y, 0).normalize();
            breathQ.setFromAxisAngle(breathAxis, 2 * Math.PI * easeInOut(u));
            p.mesh.quaternion.premultiply(breathQ);
            p.mesh.position.z += 60 * Math.sin(Math.PI * u);
          }
        }
      });
      root.rotation.y = raised * Math.sin(ms * 0.00045) * 0.38;
      root.rotation.x = raised * (Math.sin(ms * 0.0003) * 0.18 - 0.08);
      // Tilt: the relief's slow turn and lean, on its own: the star turns one way, through to the other, and settles.
      tiltV = 0; tiltE = 0;
      if (move && move.name === 'tilt') {
        const u = clamp01((t - move.start) / move.dur), env = envelope(u, 0.25, 0.3);
        tiltE = env;
        const ry = env * Math.sin(2 * Math.PI * u) * 0.34;
        tiltV = (ry - (this.lastRy || 0)) / Math.max(dt, 0.001);
        this.lastRy = ry;
        root.rotation.y += ry;
        root.rotation.x += env * (Math.sin(Math.PI * u) * 0.12 - 0.05);
      } else this.lastRy = 0;
      key.position.set(Math.sin(ms * 0.0005) * 1000, 420 + Math.cos(ms * 0.00035) * 160, 380);
      if (mv > 0) key.position.lerp(keyLow.set(-1000, 520, 300), smooth(mv * 1.5));
      // (The wave's slopes self-shadow in streaks at that low angle without a little more bias.)
      key.shadow.bias = -0.0004 - 0.0016 * ripEnv;
      key.shadow.normalBias = 1.5 + 2.5 * ripEnv;
      const gust = on('gust');
      U.uTime.value = t;
      U.uWind.value = 0;
      {
        const push = 70 * gust * (1 + 0.18 * Math.sin(t * 6.1) * Math.sin(t * 2.3)) - 8 * gust * Math.max(0, Math.sin(t * 3.7));
        shoveV += ((push - shove) * 26 - shoveV * 5.5) * Math.min(dt, 0.05);
        shove += shoveV * Math.min(dt, 0.05);
      }
      // The hop: a dip, a spring up (stretching a touch), a squashed landing and a wobble as it settles.
      let hopY = 0, sqY = 0, wob = 0;
      jolt = 0;
      if (move && move.name === 'hop') {
        const u = (t - move.start) / move.dur, land = 0.58;
        if (u < 0.18) { const v = smooth(u / 0.18); hopY = -9 * v; sqY = -0.035 * v; }
        else if (u < land) { const v = (u - 0.18) / (land - 0.18); hopY = 36 * Math.sin(Math.PI * v) - 9 * (1 - v) * (1 - v); sqY = 0.025 * Math.sin(Math.PI * v); }
        else {
          const a = (t - move.start - land * move.dur);
          sqY = -0.05 * Math.exp(-a * 9) * Math.cos(a * 22);
          hopY = -5 * Math.exp(-a * 8) * Math.abs(Math.sin(a * 14));
          wob = 0.035 * Math.exp(-a * 3.2) * Math.sin(a * 11);
          jolt = Math.exp(-a * 2.2);
        }
      }
      root.rotation.z = -0.012 * gust - 0.00025 * shoveV + wob;
      root.position.x = shove;
      root.position.y = hopY;
      // (Breathing in, the whole star also comes a little towards us.)
      root.position.z = 90 * breath;
      root.scale.set(1 - sqY * 0.6, 1 + sqY, 1);
      hatRoot.scale.copy(root.scale);
      root.updateMatrixWorld(true);
      U.uHaze.value = 0;
      // The ripple: a ring running out from the middle of the star to its tips, pushing the paint outward as it passes.
      // ringAt(x, y) is how much of it is on a point of the star (in star pixels) now.
      const ripR = ripU === null ? null : -40 + 720 * ripU;
      const ripA = ripEnv;
      ringAt = (x, y) => (ripR === null ? 0 : ripA * Math.exp(-(((Math.hypot(x - 397, y - 400) - ripR) / 70) ** 2)));
      {
        const m0 = meshes[0];
        ripV.set(397 - m0.cx, m0.cy - 400, 0).applyMatrix4(m0.mesh.matrixWorld);
        U.uRipC.value.set(ripV.x, ripV.y);
        U.uRip.value = ripR === null ? -999 : ripR;
        U.uRipA.value = ripA;
        U.uScaleZ.value = meshes[1].mesh.scale.z;
      }

      // Hats follow the top point, standing on its paint.
      hatRoot.rotation.copy(root.rotation);
      hatRoot.position.copy(root.position);
      hatPivot.position.copy(top.mesh.position);
      hatPivot.position.z += 26 * top.mesh.scale.z;
      hatPivot.rotation.copy(top.mesh.rotation);
      if (santa.visible) shapeSanta(t, dt);
      if (witch.visible) shapeWitch(t);

      // ---- Behind the star.
      bc.setTransform(dpr, 0, 0, dpr, 0, 0);
      bc.clearRect(0, 0, w, h);
      night += ((LOOKS[look].night ? 1 : 0) - night) * Math.min(1, dt * 3);
      if (night > 0.01) {
        bc.save();
        bc.globalAlpha = night;
        const gr = bc.createLinearGradient(0, 0, 0, h);
        if (look === 'halloween') {
          gr.addColorStop(0, '#16113a');
          gr.addColorStop(0.6, '#2a2150');
          gr.addColorStop(1, '#3d2e62');
        } else {
          gr.addColorStop(0, '#081028');
          gr.addColorStop(1, '#1c2b57');
        }
        bc.fillStyle = gr;
        bc.fillRect(0, 0, w, h);
        bc.fillStyle = '#fff';
        sky.forEach((p) => { bc.globalAlpha = night * (0.45 + 0.4 * Math.sin(t * 1.5 + p.ph)); bc.beginPath(); bc.arc(p.x, p.y, p.r, 0, Math.PI * 2); bc.fill(); });
        bc.restore();
      }
      if (look === 'halloween') {
        // A big moon with a glow, and wispy clouds drifting across it.
        const mx = w * 0.68, my = H0 * 0.25, mr = 100;
        const gl = bc.createRadialGradient(mx, my, mr * 0.9, mx, my, mr * 2.2);
        gl.addColorStop(0, 'rgba(255,238,200,0.35)');
        gl.addColorStop(1, 'rgba(255,238,200,0)');
        bc.fillStyle = gl;
        bc.fillRect(mx - mr * 2.2, my - mr * 2.2, mr * 4.4, mr * 4.4);
        bc.fillStyle = '#f5edd2';
        bc.beginPath(); bc.arc(mx, my, mr, 0, Math.PI * 2); bc.fill();
        bc.fillStyle = 'rgba(205,192,160,0.55)';
        [[-14, -10, 9], [12, 8, 12], [-6, 20, 6], [18, -16, 5], [-24, 8, 4], [-28, -22, 3], [26, 24, 5]].forEach(([dx, dy, r]) => { const k = mr / 46; bc.beginPath(); bc.arc(mx + dx * k, my + dy * k, r * k, 0, Math.PI * 2); bc.fill(); });
        // The smaller, further bats fly behind the star.
        bats.forEach((b) => {
          if (!b.behind) return;
          b.x += b.vx * 0.8 * dt;
          b.y += (b.vy + Math.sin(t * 2.5 + b.ph) * 30) * dt;
          if (b.x > w + 40) { b.x = rand(-300, -30); b.y = rand(H0 * 0.15, H0 * 0.6); }
          bat(bc, b.x, b.y, b.r, t, b.ph);
        });
        clouds.forEach((c) => {
          c.x += c.v * dt;
          if (c.x > w + 40) c.x = -c.img.width / dpr - 40;
          bc.globalAlpha = c.a;
          bc.drawImage(c.img, c.x, c.y, c.img.width / dpr, c.img.height / dpr);
        });
        bc.globalAlpha = 1;
      }
      // Daytime skies: spring a paler, softer blue than summer's; autumn a muted grey-blue, warming a little towards the
      // ground; winter (and Christmas) a cold, overcast blue-grey, lightening towards the snow. Each fades with its scene.
      const PALE = { spring: ['#9fc6e6', '#c4def0', '#e6eff0', '#eef0e2'], easter: ['#9fc6e6', '#c4def0', '#e6eff0', '#eef0e2'], autumn: ['#aebccb', '#cbd4dc', '#e3e2dc', '#ece4d4'],
        winter: ['#bccad8', '#d5dee7', '#e9eef3', '#f2f5f8'], christmas: ['#bccad8', '#d5dee7', '#e9eef3', '#f2f5f8'] };
      if (PALE[look]) this.paleStops = PALE[look];
      paleSky += ((PALE[look] ? 1 : 0) - paleSky) * Math.min(1, dt * 3);
      if (paleSky > 0.01 && this.paleStops) {
        bc.save();
        bc.globalAlpha = paleSky;
        const gr = bc.createLinearGradient(0, 0, 0, h), [c0, c1, c2, c3] = this.paleStops;
        gr.addColorStop(0, c0); gr.addColorStop(0.5, c1); gr.addColorStop(0.82, c2); gr.addColorStop(1, c3);
        bc.fillStyle = gr;
        bc.fillRect(0, 0, w, h);
        bc.restore();
      }
      day += ((look === 'summer' ? 1 : 0) - day) * Math.min(1, dt * 3);
      if (day > 0.01) {
        // A clear summer sky, deeper overhead and paling towards the ground.
        bc.save();
        bc.globalAlpha = day;
        const gr = bc.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, '#6fa9d8');
        gr.addColorStop(0.5, '#a9d0ec');
        gr.addColorStop(0.82, '#e4eef0');
        gr.addColorStop(1, '#f3ead2');
        bc.fillStyle = gr;
        bc.fillRect(0, 0, w, h);
        // The sun, top right and partly behind the star like the moon: no rays or face, just a white-hot disc, a soft bloom
        // and a wide warm haze around it, breathing very slightly.
        const mx = X(585), my = Y(128), R = 88 * s, br = 1 + 0.025 * Math.sin(t * 0.7);
        const haze = bc.createRadialGradient(mx, my, R * 0.6, mx, my, R * 7.5 * br);
        haze.addColorStop(0, 'rgba(255,248,225,0.62)');
        haze.addColorStop(0.18, 'rgba(255,236,190,0.3)');
        haze.addColorStop(0.5, 'rgba(255,226,170,0.09)');
        haze.addColorStop(1, 'rgba(255,226,170,0)');
        bc.fillStyle = haze;
        bc.fillRect(0, 0, w, h);
        const bloomG = bc.createRadialGradient(mx, my, R * 0.9, mx, my, R * 2.1 * br);
        bloomG.addColorStop(0, 'rgba(255,255,248,0.95)');
        bloomG.addColorStop(1, 'rgba(255,252,240,0)');
        bc.fillStyle = bloomG;
        bc.beginPath(); bc.arc(mx, my, R * 2.2 * br, 0, Math.PI * 2); bc.fill();
        const disc = bc.createRadialGradient(mx, my, 0, mx, my, R);
        disc.addColorStop(0, '#ffffff');
        disc.addColorStop(0.8, '#fffdf4');
        disc.addColorStop(0.96, 'rgba(255,248,226,0.95)');
        disc.addColorStop(1, 'rgba(255,248,226,0)');
        bc.fillStyle = disc;
        bc.beginPath(); bc.arc(mx, my, R, 0, Math.PI * 2); bc.fill();
        bc.restore();
      }
      if (look === 'bonfire') {
        const fl = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3);
        const gr = bc.createRadialGradient(fireX, fireY - 20, 10, fireX, fireY - 20, w * 0.62);
        gr.addColorStop(0, `rgba(255,140,40,${0.75 * fl})`);
        gr.addColorStop(0.5, `rgba(220,80,20,${0.3 * fl})`);
        gr.addColorStop(1, 'rgba(200,60,20,0)');
        bc.fillStyle = gr;
        bc.fillRect(0, 0, w, h);
      }
      // The ground, and the grass at the back of it.
      drawGround(bc);
      props.forEach((p) => { if (p.shadow) footShadow(bc, p.sx + p.shadow * 0.15, p.sy + 1, p.shadow, 0.26); });
      drawBlades(bc, false, t, look === 'autumn' ? gust * 1.2 : 0);
      if (look === 'bonfire') {
        // A faint smoke going up behind the star.
        if (Math.random() < dt * 5) smoke.push({ x: fireX + rand(-8, 8), y: fireY - 120, r: rand(8, 12), age: 0, life: rand(5, 8), vx: rand(4, 12) });
        bc.save();
        smoke.forEach((p) => {
          p.age += dt; p.x += (p.vx + Math.sin(t * 0.7 + p.r) * 6) * dt; p.y -= 26 * dt; p.r += 7 * dt;
          const a = 0.16 * Math.sin(Math.PI * clamp01(p.age / p.life));
          const rg = bc.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          rg.addColorStop(0, `rgba(150,140,140,${a})`); rg.addColorStop(1, 'rgba(150,140,140,0)');
          bc.fillStyle = rg;
          bc.beginPath(); bc.arc(p.x, p.y, p.r, 0, Math.PI * 2); bc.fill();
        });
        bc.restore();
        smoke = smoke.filter((p) => p.age < p.life);
      }
      if (FIRE[look]) {
        if (t >= nextRocket) {
          launch(FIRE[look], rand(w * 0.08, w * 0.92), rand(H0 * 0.08, H0 * 0.45));
          const fin = on('finale') > 0.2;
          nextRocket = t + (fin ? rand(0.08, 0.16) : look === 'bonfire' ? rand(0.3, 0.7) : rand(0.45, 0.9));
        }
        stepFireworks(bc, dt);
      }
      if (ev && ev.name === 'sleigh') {
        // An arc across the sky that dips behind the top point and the hat.
        const f = (t - ev.start) / ev.dur, sc = 0.9;
        const x = -220 + (w + 440) * f, y = H0 * 0.8 - H0 * 0.5 * Math.sin(Math.PI * f);
        const ang = Math.atan2(-H0 * 0.5 * Math.PI * Math.cos(Math.PI * f), w + 440) * 0.85;
        trail.push({ x: x - Math.cos(ang) * 46 * sc, y: y - Math.sin(ang) * 46 * sc, vx: rand(-12, 12), vy: rand(6, 24), age: 0, life: rand(0.8, 1.5), r: rand(1, 2.4) });
        sleigh(bc, x, y, ang, sc, t);
      }
      if (ev && ev.name === 'witch') {
        // Across the moon, then over the star and behind the hat, bobbing as she goes.
        const f = (t - ev.start) / ev.dur, sc = 1.1;
        const x = -170 + (w + 340) * f, y = H0 * 0.5 - H0 * 0.36 * Math.sin(Math.PI * f) + Math.sin(t * 3) * 6;
        const ang = Math.atan2(-H0 * 0.36 * Math.PI * Math.cos(Math.PI * f), w + 340) * 0.7 + Math.cos(t * 3) * 0.05;
        trail.push({ x: x - Math.cos(ang) * 90 * sc, y: y - Math.sin(ang) * 90 * sc + rand(-6, 8), vx: rand(-15, 5), vy: rand(-6, 14), age: 0, life: rand(0.7, 1.4), r: rand(1, 2.4), col: Math.random() < 0.5 ? '#9be15d' : '#c58bff' });
        witchFly(bc, x, y, ang, sc, t);
      }
      if (trail.length) {
        bc.save();
        trail.forEach((p) => {
          p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt;
          bc.globalAlpha = clamp01(1 - p.age / p.life) * (0.6 + 0.4 * Math.sin(p.age * 30));
          bc.fillStyle = p.col || '#e8b020';
          bc.beginPath(); bc.arc(p.x, p.y, p.r, 0, Math.PI * 2); bc.fill();
        });
        bc.restore();
        trail = trail.filter((p) => p.age < p.life);
      }

      if (breath > 0.01) {
        // A soft light behind the star, showing through the gaps as the pieces part.
        const [cx, cy] = proj(0, 397, 400, 0), R = 330 * s;
        const lg = bc.createRadialGradient(cx, cy, 0, cx, cy, R);
        lg.addColorStop(0, `rgba(255,250,235,${0.75 * breath})`);
        lg.addColorStop(0.6, `rgba(255,245,225,${0.35 * breath})`);
        lg.addColorStop(1, 'rgba(255,245,225,0)');
        bc.fillStyle = lg;
        bc.fillRect(cx - R, cy - R, R * 2, R * 2);
      }
      // ---- Frosted glass: blur what is behind the star, inside its pieces (fades out as the pieces lift away).
      // (Also out while the star turns: its flat outline can't follow the turn's perspective.)
      const frost = (1 - raised) * (1 - Math.min(1, k * 4)) * (1 - smooth(tiltE * 3)) * (1 - smooth(Math.max(mv, flipEnv) * 3));
      // (Not while the scene is faded out: the back layer is hidden then.)
      if (frost > 0.02 && pres > 0.01) {
        const blurNow = Q === 2 || frame % 3 === 0 || !this.frostCv;
        if (!this.frostCv) { this.frostCv = document.createElement('canvas'); this.starPath = new Path2D(); PIECES.forEach(([d]) => this.starPath.addPath(new Path2D(d))); }
        // Blurred at a quarter of the size (it is blurred anyway): a full-size blur every frame is the costliest thing here.
        const fcv = this.frostCv, FQ = 4, fw = Math.ceil(back.width / FQ), fh = Math.ceil(back.height / FQ);
        if (fcv.width !== fw || fcv.height !== fh) { fcv.width = fw; fcv.height = fh; fcv.dataset.fresh = ''; }
        const fg = fcv.getContext('2d');
        if (Q > 0 && (blurNow || fcv.dataset.fresh !== '1')) {
          fg.setTransform(1, 0, 0, 1, 0, 0);
          fg.clearRect(0, 0, fw, fh);
          fg.filter = `blur(${Math.max(1, Math.round((9 * dpr) / FQ))}px)`;
          fg.drawImage(back, 0, 0, fw, fh);
          fg.filter = 'none';
          fcv.dataset.fresh = '1';
        }
        bc.save();
        // The outline follows the star wherever it is (pushed by a gust, hopping, tilting): mapped through the centre piece.
        const [ox, oy] = proj(0, 0, 0, 0), [ax, ay] = proj(0, 100, 0, 0), [bx2, by2] = proj(0, 0, 100, 0);
        bc.setTransform(dpr * (ax - ox) / 100, dpr * (ay - oy) / 100, dpr * (bx2 - ox) / 100, dpr * (by2 - oy) / 100, dpr * ox, dpr * oy);
        bc.clip(this.starPath);
        bc.setTransform(1, 0, 0, 1, 0, 0);
        bc.globalAlpha = frost;
        bc.imageSmoothingQuality = 'high';
        if (Q > 0) bc.drawImage(fcv, 0, 0, back.width, back.height);
        if (LOOKS[look].night) {
          const sx0 = dpr * X(60), sy0 = dpr * Y(60), sx1 = dpr * X(740), sy1 = dpr * Y(740);
          const sheen = bc.createLinearGradient(sx0, sy0, sx1, sy1);
          sheen.addColorStop(0, 'rgba(255,255,255,0.2)');
          sheen.addColorStop(0.3, 'rgba(255,255,255,0.07)');
          sheen.addColorStop(0.42, 'rgba(255,255,255,0.13)');
          sheen.addColorStop(0.5, 'rgba(255,255,255,0.03)');
          sheen.addColorStop(1, 'rgba(255,255,255,0.06)');
          bc.fillStyle = sheen;
        } else bc.fillStyle = 'rgba(255,255,255,0.16)';
        bc.fillRect(0, 0, back.width, back.height);
        bc.restore();
      }

      // ---- The relief and hats.
      if (Q < 2 && (frame % (Q === 1 ? 3 : 6) === 0 || relStart !== null || move)) renderer.shadowMap.needsUpdate = true;
      renderer.clear();
      renderer.render(scene, camera);
      renderer.render(hatScene, camera);
      stepProps(t, on);
      renderer.render(propScene, camera);

      // ---- In front of the star.
      fc.setTransform(dpr, 0, 0, dpr, 0, 0);
      fc.clearRect(0, 0, w, h);
      // The shine: a soft band of light sweeping across the star's glass, top left to bottom right. shineAt(x, y) is how
      // much of it is on a point of the star (in star pixels) now, for what is on the star to catch it.
      const shineC = move && move.name === 'shine' ? -0.25 + 1.5 * easeInOut((t - move.start) / move.dur) : null;
      shineAt = (x, y) => (shineC === null ? 0 : Math.exp(-((((x + y) / (SW + SH) - shineC) / 0.07) ** 2)));
      if (shineC !== null && shineC < 1.3) {
        if (!this.starPath) { this.starPath = new Path2D(); PIECES.forEach(([d]) => this.starPath.addPath(new Path2D(d))); }
        const [ox, oy] = proj(0, 0, 0, 0), [ax, ay] = proj(0, 100, 0, 0), [bx2, by2] = proj(0, 0, 100, 0);
        fc.save();
        fc.transform((ax - ox) / 100, (ay - oy) / 100, (bx2 - ox) / 100, (by2 - oy) / 100, ox, oy);
        fc.clip(this.starPath);
        const c = shineC * (SW + SH), band = fc.createLinearGradient(c / 2 - 80, c / 2 - 80, c / 2 + 80, c / 2 + 80);
        band.addColorStop(0, 'rgba(255,255,255,0)');
        band.addColorStop(0.35, 'rgba(255,255,255,0.3)');
        band.addColorStop(0.5, 'rgba(255,255,255,0.75)');
        band.addColorStop(0.65, 'rgba(255,255,255,0.3)');
        band.addColorStop(1, 'rgba(255,255,255,0)');
        fc.globalCompositeOperation = 'lighter';
        fc.fillStyle = band;
        fc.fillRect(0, 0, SW, SH);
        fc.restore();
      }
      const snowy = look === 'winter' || look === 'christmas' || look === 'newyear';
      const blizzard = on('blizzard');

      if (snowy) {
        // Snow builds up, faster in a blizzard, which also drives it onto the slopes that face the wind.
        acc = Math.min(1, acc + dt * (0.018 + 0.11 * blizzard));
        drift = Math.min(1, drift + dt * 0.16 * blizzard);
        if (jolt > 0.95 && !this.hopShedDone) {
          // A hop's landing knocks some of the snow off.
          this.hopShedDone = true;
          caps.forEach((c) => c.pts.forEach((p, i) => {
            if (i % 3 || p.w < 0.25 || Math.random() < 0.4) return;
            const [x, y] = proj(c.k, p.x, p.y, 22);
            chunks.push({ x, y, vx: rand(-30, 30), vy: rand(-60, 0), r: rand(1.5, 3) * (0.6 + acc) });
          }));
          acc *= 0.6; drift *= 0.6;
        }
        if (jolt < 0.5) this.hopShedDone = false;
        if ((k > 0.05 && !shed) || (shake > 0.6 && !shakeShed)) {
          // The star throws its snow off as it flies apart, or shakes it off after a blizzard.
          if (k > 0.05) shed = true; else shakeShed = true;
          caps.forEach((c) => c.pts.forEach((p, i) => {
            if (i % 2 || p.w < 0.2) return;
            const [x, y] = proj(c.k, p.x, p.y, 22);
            chunks.push({ x, y, vx: rand(-40, 40), vy: rand(-80, 10), r: rand(1.5, 3.5) * (0.6 + acc) });
          }));
          acc *= 0.25; drift *= 0.2;
        }
        const hatOn = santa.visible;
        // Where the bobble is on the screen: no snow settles under it, so it stays in front.
        let bob = null;
        if (hatOn) { santaBobble.getWorldPosition(bobV).project(camera); bob = [(bobV.x + 1) / 2 * w, (1 - bobV.y) / 2 * h]; }
        fc.save();
        fc.lineJoin = 'round';
        caps.forEach((c) => {
          const tops = [], base = [];
          let any = false;
          c.pts.forEach((p) => {
            const pp = bob ? proj(c.k, p.x, p.y, 22) : null;
            const hidden = hatOn && (p.y < 175 && Math.abs(p.x - 404) < 125 || Math.hypot(pp[0] - bob[0], pp[1] - bob[1]) < 34 * s / 0.545);
            const th = hidden ? 0 : (26 * acc * Math.pow(c.flat, 1.1) + 22 * drift * Math.max(0, -c.nx)) * p.w;
            if (th > 0.8) any = true;
            // Snow lies over the top of the paint, so it shows against the paint and not white on white.
            base.push(proj(c.k, p.x - c.nx * th * 0.6, p.y - c.ny * th * 0.6 + 0.5, 22));
            tops.push([...proj(c.k, p.x, p.y - th * 0.4, 22), th]);
          });
          if (!any) return;
          fc.beginPath();
          base.forEach(([x, y], i) => (i ? fc.lineTo(x, y) : fc.moveTo(x, y)));
          for (let i = tops.length - 1; i >= 0; i--) fc.lineTo(tops[i][0], tops[i][1]);
          fc.closePath();
          fc.shadowColor = 'rgba(60,100,140,0.35)';
          fc.shadowBlur = 4;
          fc.shadowOffsetY = 1;
          fc.fillStyle = '#fff';
          fc.fill();
          fc.shadowColor = 'transparent';
          // Only the snow's top edge gets a line, and only where there is snow.
          fc.strokeStyle = 'rgba(130,160,195,0.7)';
          fc.lineWidth = 1;
          fc.beginPath();
          let pen = false;
          tops.forEach(([x, y, th]) => {
            if (th > 1.2) { if (pen) fc.lineTo(x, y); else { fc.moveTo(x, y); pen = true; } } else pen = false;
          });
          fc.stroke();
        });
        fc.restore();
      }

      const lightStyle = this.lightStyle || XMAS_LIGHTS;
      if (look === 'christmas' && lightStyle) {
        if (this.lights && this.lights.style !== lightStyle) this.lights = null;
        if (!this.lights) {
          // One string runs round the star's outline, just inside its edge, with the bulbs pointing outward so they frame
          // the logo rather than cover it. Bulbs sit along each edge, kept clear of the corners (more so in the notches
          // between the arms, where bulbs pointing out of both edges would meet).
          const OUT = [[345, 0], [449, 0], [520, 227], [762, 227], [794, 326], [611, 459], [675, 694], [590, 755], [397, 614], [204, 755], [120, 694], [184, 479], [0, 326], [32, 227], [272, 227]];
          const COLS = ['255,70,60', '70,215,120', '255,200,70', '80,150,255', '255,140,60', '250,245,255'];
          const N = OUT.length, IN = 6, GAP = 42;
          const edge = (i) => {
            const [ax, ay] = OUT[i], [bx, by] = OUT[(i + 1) % N], len = Math.hypot(bx - ax, by - ay);
            return { ax, ay, bx, by, len, dx: (bx - ax) / len, dy: (by - ay) / len };
          };
          // A corner is a notch when the outline turns left there (the outline runs clockwise on screen).
          const notch = (i) => {
            const e0 = edge((i + N - 1) % N), e1 = edge(i);
            return e0.dx * e1.dy - e0.dy * e1.dx < 0;
          };
          // A point on the face for the 3D lift: step inward until it lands on a piece.
          const onFace = (x, y, nx, ny) => {
            for (let r = 0; r <= 24; r += 3) { const k = pieceAt(x + nx * r, y + ny * r); if (k >= 0) return k; }
            return -1;
          };
          const pts = [], wires = [];
          let n = 0, run = 0;
          if (lightStyle === 'wrap') {
            // Each arm of the star (as seen: from its tip to the line across its base) gets its own string, wrapped round
            // it. Near the tip a band, across the solid middle a full turn, and at the base, where the inner star's tip
            // splits the arm into a V, a turn round each leg. Every turn crosses the face and goes round an edge at each
            // end, the outer edges or the inner star's edge at the V's apex (a curl showing just past it), and never
            // round the pieces' cut lines, which run through the arms. Laid out on the top arm (d is depth below its tip;
            // L and R its outer edges, IL and IR the inner star's edges below the apex) and turned by 72° for the others.
            const CX = 396.8, CY = 400.2, BULB_GAP = 50, CURL = 15;
            const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
            const L = (d) => [344.7 - 0.3249 * d, d], R = (d) => [448.9 + 0.3247 * d, d];
            const IL = (d) => [396.8 - 0.3203 * (d - 183.2), d], IR = (d) => [396.8 + 0.3176 * (d - 183.2), d];
            // The turns: a band near the tip, and one turn round each leg of the V: across the long leg (which runs down
            // past the shoulder beside the inner star), from its outer edge to the inner star's edge, and across the short
            // one, from beside the inner star's point up to the right outer edge. [start, end, sag].
            // Each end names the edge it goes round, and which way along that edge its curl turns: +1 towards the base, -1
            // towards the tip. The band's two curls turn the same way (both towards the base). On each leg's wire they
            // mirror each other: the upper end turns towards the tip and the lower end towards the base, following its
            // slant. [edge, depth, way] for each end, then sag.
            const EDGES = { L: [L, [-0.3249, 1]], R: [R, [0.3247, 1]], IL: [IL, [-0.3203, 1]], IR: [IR, [0.3176, 1]] };
            const TURNS = [[['L', 64, 1], ['R', 50, 1], 6], [['L', 206, -1], ['IL', 268, 1], 6], [['IR', 206, 1], ['R', 150, -1], 6]];
            for (let j = 0; j < 5; j++) {
              const ca = Math.cos((j * 2 * Math.PI) / 5), sa = Math.sin((j * 2 * Math.PI) / 5);
              const rot = ([x, y]) => [CX + (x - CX) * ca - (y - CY) * sa, CY + (x - CX) * sa + (y - CY) * ca];
              const k = pieceAt(...rot([397, 60]));
              // Every point of the string is lifted with this arm's piece, so it sits on the arm wherever it is.
              const wp = (p) => { const [x, y] = rot(p); return { x, y, k }; };
              const addBulb = (p, th, u) => {
                const [x, y] = rot(p);
                if (pts.some((o) => Math.hypot(o.x - x, o.y - y) < 30)) return;
                const a = th + (n % 2 ? Math.PI : 0) + rand(-0.45, 0.45);
                pts.push({ x, y, k, bulb: true, a, col: COLS[n % COLS.length], ph: rand(0, 6.3), f1: rand(-0.3, 0.3), n: n++, u });
              };
              const bez = (p0, c, p1, v) => [0, 1].map((q) => (1 - v) * (1 - v) * p0[q] + 2 * v * (1 - v) * c[q] + v * v * p1[q]);
              const off = (p, d, f) => [p[0] + d[0] * f, p[1] + d[1] * f];
              TURNS.forEach(([[ea, da, wa], [eb, db, wb], sag], r) => {
                const A = EDGES[ea][0](da), B = EDGES[eb][0](db), wire = [], u = unit(B[0] - A[0], B[1] - A[1]);
                // A curl: out across the edge (away from the run) and back to the edge a little along it, the given way.
                const curl = (E, edge, way, away) => {
                  const tg = unit(...EDGES[edge][1]);
                  let o = [-tg[1], tg[0]];
                  if (o[0] * away[0] + o[1] * away[1] < 0) o = [-o[0], -o[1]];
                  return [off(E, tg, way * 9), off(off(E, tg, way * 4), o, CURL)];
                };
                let t = [-u[1], u[0]];
                if (t[1] < 0) t = [-t[0], -t[1]];
                // Round the first edge, coming from behind.
                const [a0, ac] = curl(A, ea, wa, [-u[0], -u[1]]);
                for (let q = 0; q <= 5; q++) wire.push(wp(bez(a0, ac, A, q / 5)));
                // Across the face.
                const at = (v) => [A[0] + (B[0] - A[0]) * v + t[0] * sag * 4 * v * (1 - v), A[1] + (B[1] - A[1]) * v + t[1] * sag * 4 * v * (1 - v)];
                for (let q = 1; q < 24; q++) wire.push(wp(at(q / 24)));
                // Round the second edge, to behind.
                const [b1, bc] = curl(B, eb, wb, u);
                for (let q = 0; q <= 5; q++) wire.push(wp(bez(B, bc, b1, q / 5)));
                wires.push(wire);
                const len = Math.hypot(B[0] - A[0], B[1] - A[1]), nb = Math.max(1, Math.round(len / BULB_GAP));
                for (let q = 0; q < nb; q++) {
                  const v = (q + 0.5) / nb, p0 = rot(at(v - 0.02)), p1 = rot(at(v + 0.02));
                  addBulb(at(v), Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), (j + 1 - r / TURNS.length) / 5);
                }
              });
            }
          } else {
          const perim = OUT.reduce((sum, _, i) => sum + edge(i).len, 0);
          for (let i = 0; i < N; i++) {
            const e = edge(i), nx = -e.dy, ny = e.dx;
            // The corner itself: a bend in the wire, inset along the mean of the two inward normals.
            const ep = edge((i + N - 1) % N), mx = -ep.dy + nx, my = ep.dx + ny, ml = Math.hypot(mx, my) || 1;
            const cx = e.ax + (mx / ml) * IN * (notch(i) ? 1.6 : 1), cy = e.ay + (my / ml) * IN * (notch(i) ? 1.6 : 1);
            pts.push({ x: cx, y: cy, k: onFace(cx, cy, mx / ml, my / ml), bulb: false, ox: -mx / ml, oy: -my / ml });
            const m0 = notch(i) ? 30 : 16, m1 = notch((i + 1) % N) ? 30 : 16, room = e.len - m0 - m1;
            const m = Math.max(1, Math.round(room / GAP));
            for (let q = 0; q < m; q++) {
              const d = m0 + (m === 1 ? room / 2 : (room * q) / (m - 1));
              const x = e.ax + e.dx * d + nx * IN, y = e.ay + e.dy * d + ny * IN;
              // Pointing outward: the bulb's local +y turned onto the outward normal (e.dy, -e.dx).
              pts.push({ x, y, k: onFace(x, y, nx, ny), ox: -nx, oy: -ny, bulb: true, a: Math.atan2(-e.dy, -e.dx), col: COLS[n % COLS.length], ph: rand(0, 6.3), f1: rand(-0.3, 0.3), n: n++, u: (run + d) / perim });
            }
            run += e.len;
          }
          }
          this.lights = { style: lightStyle, pts, wires };
          // Sprites, drawn once: each colour's glow, and its lit bulb. Drawn at 8 sprite pixels a unit.
          const R = 8;
          this.bulbArt = COLS.map((col) => {
            const glow = document.createElement('canvas');
            glow.width = glow.height = 18 * R;
            const g1 = glow.getContext('2d'), gg = g1.createRadialGradient(9 * R, 9 * R, 0, 9 * R, 9 * R, 9 * R);
            gg.addColorStop(0, `rgba(${col},0.75)`);
            gg.addColorStop(1, `rgba(${col},0)`);
            g1.fillStyle = gg;
            g1.fillRect(0, 0, 18 * R, 18 * R);
            const bulb = document.createElement('canvas');
            bulb.width = 8 * R; bulb.height = 14 * R;
            const g2 = bulb.getContext('2d');
            g2.scale(R, R);
            g2.translate(4, 0);
            g2.fillStyle = '#2b3a30';
            g2.fillRect(-2, 0, 4, 3.4);
            const bg = g2.createRadialGradient(-0.9, 6.4, 0.4, 0, 7.6, 5.4);
            bg.addColorStop(0, 'rgba(255,255,245,1)');
            bg.addColorStop(0.35, `rgba(${col},1)`);
            bg.addColorStop(1, `rgba(${col},0.85)`);
            g2.fillStyle = bg;
            g2.beginPath();
            g2.ellipse(0, 8, 3.3, 5, 0, 0, Math.PI * 2);
            g2.fill();
            return { glow, bulb };
          });
        }
        // Patterns, in turn: a slow twinkle, a wave running round the star, then a chase stepping along the string in
        // threes. Each blends into the next over a second.
        const PATS = [[0, 11], [1, 8], [2, 7]], CYCLE = PATS.reduce((sum, [, d]) => sum + d, 0);
        const pat = (i, p) => {
          if (i === 0) {
            const u = ((((t + p.n * 0.09 + p.f1) / 3 - (p.n % 3)) % 3) + 3) % 3;
            return 1 - 0.55 * (u < 1 ? smooth(u / 0.3) * smooth((1 - u) / 0.3) : 0);
          }
          if (i === 1) return 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (p.u * 3 - t * 0.3)));
          const f = t * 2.2, on = (((p.n - Math.floor(f)) % 3) + 3) % 3 === 0, e = f % 1;
          return on ? 1 - 0.6 * smooth((e - 0.75) / 0.25) : 0.4 + 0.6 * (((p.n - Math.floor(f) - 1) % 3 + 3) % 3 === 0 ? smooth((e - 0.75) / 0.25) : 0);
        };
        let tc = t % CYCLE, cur = 0;
        while (tc >= PATS[cur][1]) tc -= PATS[cur][1], cur++;
        const nxt = (cur + 1) % PATS.length, mix = smooth((tc - (PATS[cur][1] - 1)) / 1);
        const at = (p) => (p.k >= 0 ? proj(p.k, p.x, p.y, 30) : [X(p.x), Y(p.y)]);
        const { pts, wires } = this.lights, sp = pts.map(at);
        fc.save();
        fc.lineCap = fc.lineJoin = 'round';
        if (lightStyle === 'wrap') {
          fc.strokeStyle = 'rgba(28,48,34,0.85)';
          fc.lineWidth = 1.5;
          fc.beginPath();
          wires.forEach((wire) => {
            const ws = wire.map(at);
            ws.forEach(([x, y], i) => { if (i) fc.lineTo(x, y); else fc.moveTo(x, y); });
          });
          fc.stroke();
        } else {
        // The wire, all the way round: thin and soft, swagging out a little between points (and down, by its weight), so
        // it reads as a hanging string and not as an outline.
        fc.strokeStyle = 'rgba(40,62,46,0.55)';
        fc.lineWidth = 1.1;
        fc.beginPath();
        const SW8 = 5;
        sp.forEach(([x, y], i) => {
          if (!i) { fc.moveTo(x, y); return; }
          const [px0, py0] = sp[i - 1], a0 = pts[i - 1], a1 = pts[i];
          fc.quadraticCurveTo((px0 + x) / 2 + (a0.ox + a1.ox) * SW8 * 0.5, (py0 + y) / 2 + (a0.oy + a1.oy) * SW8 * 0.5 + SW8 * 0.4, x, y);
        });
        { const [px0, py0] = sp[sp.length - 1], [x, y] = sp[0], a0 = pts[pts.length - 1], a1 = pts[0];
          fc.quadraticCurveTo((px0 + x) / 2 + (a0.ox + a1.ox) * SW8 * 0.5, (py0 + y) / 2 + (a0.oy + a1.oy) * SW8 * 0.5 + SW8 * 0.4, x, y); }
        fc.stroke();
        }
        pts.forEach((p, i) => {
          if (!p.bulb) return;
          const [x, y] = sp[i];
          const b = Math.min(1.35, (mix > 0 ? pat(cur, p) * (1 - mix) + pat(nxt, p) * mix : pat(cur, p)) + 0.6 * shineAt(p.x, p.y) + 0.7 * ringAt(p.x, p.y));
          const art = this.bulbArt[p.n % this.bulbArt.length];
          fc.save();
          fc.translate(x, y);
          fc.rotate(p.a + Math.sin(t * 1.3 + p.ph) * 0.08 + jolt * 0.55 * Math.sin(t * 9 + p.ph) + ringAt(p.x, p.y) * 0.5 * Math.sin(t * 10 + p.ph) - tiltV * 0.5);
          fc.scale(1.15, 1.15);
          fc.globalCompositeOperation = 'lighter';
          fc.globalAlpha = Math.min(1, 1.15 * b * b);
          { const gs = 1 + 0.8 * Math.max(0, b - 1); fc.drawImage(art.glow, -20 * gs, -11 * gs, 40 * gs, 40 * gs); }
          fc.globalCompositeOperation = 'source-over';
          fc.globalAlpha = 1;
          fc.drawImage(art.bulb, -4, 0, 8, 14);
          // Dimmed: the glass goes dark, still showing its colour.
          if (b < 0.98) {
            fc.fillStyle = `rgba(20,26,40,${0.55 * (1 - b)})`;
            fc.beginPath();
            fc.ellipse(0, 8, 3.3, 5, 0, 0, Math.PI * 2);
            fc.fill();
          }
          fc.restore();
        });
        fc.restore();
      }

      if (look === 'spring') {
        stems.forEach((st) => drawStem(st, t));
        const rain = on('shower');
        flowers.forEach((f) => drawFlower(f, t, rain));
        flowers = flowers.filter((f) => t < f.dies + 1.4);
        if (!ev && !flowers.some((f) => t < f.dies)) bloom(t + 0.3);
        if (ev && ev.name === 'shower') {
          // A cloud gathers over the star, rains gently for a while, then thins away.
          const f = (t - ev.start) / ev.dur;
          const grow = f < 0.25 ? smooth(f / 0.25) : f > 0.78 ? smooth((1 - f) / 0.22) : 1;
          const cx = X(397) + Math.sin(t * 0.4) * 8, cy = Y(-48);
          if (f > 0.27 && f < 0.76 && Math.random() < 14 * dt) {
            // Each drop lands on a random bit of paint below it, if there is any.
            const x = cx + rand(-120, 120), sx = (x - w / 2) / s + 397, rows = [];
            for (let sy = 0; sy < SH; sy += 3) if (painted(sx, sy)) rows.push(sy);
            const sy = rows.length && Math.random() < 0.9 ? pick(rows) : null;
            drops.push({ x, y: cy + 10, ty: sy === null ? groundAt(x, rand(-0.4, 0.6)) : Y(sy), sx, sy });
          }
          fc.strokeStyle = 'rgba(110,155,215,0.7)';
          fc.lineWidth = 1.3;
          fc.lineCap = 'round';
          fc.beginPath();
          drops.forEach((d) => {
            d.y += 380 * dt;
            if (d.y >= d.ty) {
              d.dead = true;
              if (d.sy === null) { splashes.push({ x: d.x, y: d.ty, age: 0 }); return; }
              beads.push({ x: d.x, y: d.ty, sx: d.sx, r: rand(3.5, 6.5), age: 0, ph: rand(0, 6.3), dist: 0, next: rand(6, 14), trail: [] });
              ev.hits = (ev.hits || 0) + 1;
              if (ev.hits % 4 === 0 && (ev.blooms || 0) < 5 && bloomAt(d.sx, (d.ty - H0 / 2 - drop) / s + 378, t)) ev.blooms = (ev.blooms || 0) + 1;
              return;
            }
            fc.moveTo(d.x, d.y - 9); fc.lineTo(d.x, d.y);
          });
          fc.stroke();
          drops = drops.filter((d) => !d.dead);
          rainCloud(fc, cx, cy, grow, t);
        } else drops = [];
        if (splashes.length) {
          // A drop hitting the grass: a quick ring and a couple of flicked droplets.
          fc.save();
          splashes.forEach((p) => {
            p.age += dt;
            const k = p.age / 0.45, r = (p.big ? 3 : 2) + (p.big ? 11 : 7) * easeOut(k);
            fc.strokeStyle = `rgba(190,220,250,${0.85 * (1 - k)})`; fc.lineWidth = 1;
            fc.beginPath(); fc.ellipse(p.x, p.y, r, r * 0.3, 0, 0, Math.PI * 2); fc.stroke();
            fc.fillStyle = `rgba(210,232,255,${0.9 * (1 - k)})`;
            [-1, 1].forEach((sd) => { fc.beginPath(); fc.arc(p.x + sd * r * 0.7, p.y - Math.sin(Math.PI * Math.min(1, k * 1.3)) * (p.big ? 8 : 5), 1.1, 0, Math.PI * 2); fc.fill(); });
          });
          fc.restore();
          splashes = splashes.filter((p) => p.age < 0.45);
        }
        if (beads.length || wake.length) {
          // Raindrops on the paint: they run down in fits and starts, shed little droplets behind them,
          // now and then split, shrink as they go, and drip off the bottom of the paint.
          const lens = (x, y, r, a) => {
            const ry = r * 1.15, sy = (y - H0 / 2 - drop) / s + 378, sx = (x - w / 2) / s + 397;
            fc.fillStyle = `rgba(0,30,70,${0.2 * a})`;
            fc.beginPath(); fc.ellipse(x + 0.6, y + r * 0.35, r, ry, 0, 0, Math.PI * 2); fc.fill();
            fc.save();
            fc.globalAlpha = a;
            fc.beginPath(); fc.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); fc.clip();
            fc.fillStyle = '#eaf4ff';
            fc.fill();
            const sr = (r * 2.4) / s;
            fc.translate(x, y);
            fc.scale(-1, -1);
            fc.drawImage(starArt, sx - sr, sy - sr, sr * 2, sr * 2, -r, -ry, r * 2, ry * 2);
            fc.setTransform(dpr, 0, 0, dpr, 0, 0);
            const rim = fc.createRadialGradient(x, y, r * 0.35, x, y, ry);
            rim.addColorStop(0, 'rgba(255,255,255,0.1)');
            rim.addColorStop(0.7, 'rgba(0,25,60,0.05)');
            rim.addColorStop(1, 'rgba(0,25,60,0.45)');
            fc.fillStyle = rim;
            fc.fillRect(x - r, y - ry, r * 2, ry * 2);
            fc.fillStyle = 'rgba(255,255,255,0.95)';
            fc.beginPath(); fc.ellipse(x - r * 0.38, y - ry * 0.42, Math.max(0.6, r * 0.28), Math.max(0.4, r * 0.2), -0.6, 0, Math.PI * 2); fc.fill();
            if (r > 3) { fc.fillStyle = 'rgba(255,255,255,0.45)'; fc.beginPath(); fc.arc(x + r * 0.35, y + ry * 0.5, r * 0.12, 0, Math.PI * 2); fc.fill(); }
            fc.restore();
          };
          const born = [];
          beads.forEach((b) => {
            b.age += dt;
            const sy = (b.y - H0 / 2 - drop) / s + 378;
            if (b.falling) {
              b.vy += 700 * dt; b.y += b.vy * dt;
              // Drips land in the grass below.
              if (b.land === undefined) b.land = rand(-0.3, 0.6);
              const gyy = groundAt(b.x, b.land);
              if (b.y >= gyy && Math.abs(b.x - gx) < grx * 0.95) { b.dead = true; splashes.push({ x: b.x, y: gyy, age: 0, big: true }); return; }
              if (b.y > h + 10) b.dead = true;
              fc.fillStyle = 'rgba(200,225,255,0.8)';
              fc.beginPath(); fc.ellipse(b.x, b.y, b.r * 0.7, b.r * 1.3, 0, 0, Math.PI * 2); fc.fill();
              return;
            }
            if (!painted(b.sx, sy + b.r / s + 1)) {
              // Off the bottom of the paint: it drips off.
              if (b.r > 2.5) { b.falling = true; b.vy = 40; } else b.dead = true;
              return;
            }
            const v = (8 + b.r * 7) * (0.2 + 0.8 * Math.max(0, Math.sin(b.age * 2.8 + b.ph)));
            b.y += v * dt;
            b.x += Math.sin(b.age * 1.7 + b.ph) * 4 * dt;
            b.dist += v * dt;
            b.trail.push([b.x, b.y]);
            if (b.trail.length > 70) b.trail.shift();
            if (b.dist > b.next) {
              wake.push({ x: b.x + rand(-1, 1), y: b.y - b.r * 0.9, r: b.r * rand(0.25, 0.45), age: 0, life: rand(2.5, 4.5) });
              b.r *= 0.965;
              b.dist = 0;
              b.next = rand(6, 14);
            }
            if (b.r > 4.2 && Math.random() < 0.35 * dt) {
              born.push({ x: b.x + rand(-3, 3), y: b.y + 2, sx: b.sx, r: b.r * 0.6, age: 0, ph: rand(0, 6.3), dist: 0, next: rand(6, 14), trail: [] });
              b.r *= 0.85;
            }
            if (b.r < 1.8) { wake.push({ x: b.x, y: b.y, r: b.r, age: 0, life: rand(2, 3.5) }); b.dead = true; }
          });
          beads = beads.filter((b) => !b.dead).concat(born);
          fc.lineCap = 'round';
          beads.forEach((b) => {
            if (b.trail.length > 2) {
              fc.strokeStyle = 'rgba(0,35,80,0.12)';
              fc.lineWidth = b.r * 0.8;
              fc.beginPath();
              b.trail.forEach(([x, y], i) => (i ? fc.lineTo(x, y) : fc.moveTo(x, y)));
              fc.stroke();
              fc.strokeStyle = 'rgba(255,255,255,0.28)';
              fc.lineWidth = 0.8;
              fc.beginPath();
              b.trail.forEach(([x, y], i) => (i ? fc.lineTo(x - b.r * 0.25, y) : fc.moveTo(x - b.r * 0.25, y)));
              fc.stroke();
            }
          });
          wake.forEach((d) => {
            d.age += dt;
            const a = clamp01(d.age / 0.1) * clamp01((d.life - d.age) / 0.8);
            if (a <= 0) { d.dead = true; return; }
            lens(d.x, d.y, d.r, a);
          });
          wake = wake.filter((d) => !d.dead);
          if (wake.length > 260) wake.splice(0, wake.length - 260);
          beads.forEach((b) => { if (!b.falling) lens(b.x, b.y, b.r * clamp01(b.age / 0.12 + 0.4), clamp01(b.age / 0.1)); });
        }
      }

      if (look === 'summer') {
        stems.forEach((st) => drawStem(st, t));
        const open = stems.filter((st) => st.tip && st.open > 0.85);
        const all = bees.concat(flies);
        // Each flower takes one visitor at a time: whoever has it, from choosing it until they leave it.
        const claim = (a) => {
          const free = open.filter((st) => st !== a.last && !all.some((o) => o !== a && o.target === st));
          if (!free.length) return false;
          free.sort((p, q) => Math.hypot(p.tip[0] - a.x, p.tip[1] - a.y) - Math.hypot(q.tip[0] - a.x, q.tip[1] - a.y));
          a.target = free[Math.random() < 0.6 ? 0 : Math.min(free.length - 1, 1)];
          return true;
        };
        // Steer towards a point; the closer it is, the slower, so nothing snaps into place.
        const steer = (a, tx, ty, maxSp, gain, resp, wob) => {
          const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(maxSp, d * gain);
          a.vx += ((dx / d) * sp + wob[0] - a.vx) * Math.min(1, dt * resp);
          a.vy += ((dy / d) * sp + wob[1] - a.vy) * Math.min(1, dt * resp);
          a.x += a.vx * dt; a.y += a.vy * dt;
          return d;
        };
        const headOf = (st) => [st.tip[0], st.tip[1] - 2];
        const settle = (a, px, py, k) => {
          // Riding a swaying flower: follow it smoothly rather than being pinned to it.
          const nx = a.x + (px - a.x) * Math.min(1, dt * k), ny = a.y + (py - a.y) * Math.min(1, dt * k);
          a.vx = (nx - a.x) / Math.max(dt, 1e-3) * 0.2 + (a.face || 1) * 2; a.vy = 0;
          a.x = nx; a.y = ny;
        };

        // Butterflies: flutter in, circle the flower, drift down onto it, rest with the wings opening and closing, then go.
        flies.forEach((f) => {
          if (t < f.delay) return;
          if (f.target && !open.includes(f.target)) { f.target = null; f.state = 'wander'; }
          const calm = (d) => Math.min(1, d / 40);
          if (f.state === 'wander') {
            const d = steer(f, w / 2 + Math.sin(t * 0.5 + f.ph) * w * 0.25, h * 0.3, 70, 1.2, 2.5, [Math.sin(t * 2.1 + f.ph) * 30, Math.sin(t * 7.5 + f.ph) * 55]);
            if (claim(f)) { f.state = 'approach'; f.ox = (f.x < f.target.tip[0] ? -1 : 1) * rand(24, 38); f.oy = -rand(24, 34); }
            else if (t - f.since > 9) f.state = 'leave';
          } else if (f.state === 'approach') {
            const [hx, hy] = headOf(f.target), tx = hx + f.ox, ty = hy + f.oy;
            const d = Math.hypot(tx - f.x, ty - f.y);
            steer(f, tx, ty, 80, 1.5, 2.5, [Math.sin(t * 2.1 + f.ph) * 30 * calm(d), Math.sin(t * 7.5 + f.ph) * 55 * calm(d)]);
            if (d < 8) { f.state = 'circle'; f.timer = rand(1.4, 2.4); }
          } else if (f.state === 'circle') {
            const [hx, hy] = headOf(f.target);
            steer(f, hx + Math.cos(t * 1.8 + f.ph) * 20, hy - 24 + Math.sin(t * 3.6 + f.ph) * 6, 60, 2.2, 3, [0, Math.sin(t * 9 + f.ph) * 18]);
            if ((f.timer -= dt) <= 0) f.state = 'land';
          } else if (f.state === 'land') {
            const [hx, hy] = headOf(f.target);
            const d = steer(f, hx, hy - 6, 22, 1.6, 3, [0, Math.sin(t * 9 + f.ph) * 10 * calm(d0(f, hx, hy - 6))]);
            if (d < 1.5) { f.state = 'sit'; f.timer = f.rest; }
          } else if (f.state === 'sit') {
            const [hx, hy] = headOf(f.target);
            settle(f, hx, hy - 6, 10);
            f.vx = 0;
            if ((f.timer -= dt) <= 0) { f.last = f.target; f.target = null; f.state = 'leave'; f.vy = -40; }
          } else {
            steer(f, f.out > 0 ? w + 70 : -70, h * 0.05, 85, 1.5, 2, [Math.sin(t * 2.1 + f.ph) * 25, Math.sin(t * 7.5 + f.ph) * 50]);
            if (f.x < -50 || f.x > w + 50 || f.y < -50) f.dead = true;
          }
          drawFly(f, t);
        });
        flies = flies.filter((f) => !f.dead);

        // Bees: zigzag over, hang in the air near the flower making a few tries at it, touch down,
        // crawl about on it a little, then lift off and go looking for the next.
        bees.forEach((b) => {
          if (t < b.enter) return;
          if (b.target && !open.includes(b.target)) { b.target = null; b.state = 'wander'; }
          const zig = (k) => [Math.sin(t * 5.3 + b.ph) * 40 * k, Math.cos(t * 6.1 + b.ph) * 35 * k];
          if (b.state === 'away') {
            steer(b, b.ax, b.ay, 95, 2, 3.5, zig(1));
            if (t > b.back) b.state = 'wander';
          } else if (b.state === 'wander') {
            steer(b, w / 2 + Math.sin(t * 0.3 + b.ph) * w * 0.3, h * 0.35 + Math.cos(t * 0.4 + b.ph) * h * 0.12, 90, 2, 3.5, zig(1));
            if (t >= b.next && claim(b)) { b.state = 'approach'; b.ox = (b.x < b.target.tip[0] ? -1 : 1) * rand(12, 20); b.oy = -rand(10, 16); }
          } else if (b.state === 'approach') {
            const [hx, hy] = headOf(b.target), tx = hx + b.ox, ty = hy + b.oy, d = Math.hypot(tx - b.x, ty - b.y);
            steer(b, tx, ty, 95, 2.2, 3.5, zig(Math.min(1, d / 50)));
            if (d < 5) { b.state = 'hover'; b.timer = rand(1.2, 2.6); }
          } else if (b.state === 'hover') {
            // Hanging in the air beside it, edging in and backing off.
            const [hx, hy] = headOf(b.target), dip = 0.7 * smooth(Math.sin(t * 2.3 + b.ph) * 1.4);
            const tx = hx + b.ox * (1 - dip) + Math.sin(t * 3.1 + b.ph) * 3, ty = hy + b.oy * (1 - dip) + Math.cos(t * 2.7 + b.ph) * 2.5;
            steer(b, tx, ty, 50, 4, 5, [0, 0]);
            b.vx = b.vx * 0.9 + (hx - b.x) * 0.1;
            if ((b.timer -= dt) <= 0) b.state = 'land';
          } else if (b.state === 'land') {
            const [hx, hy] = headOf(b.target), d = steer(b, hx, hy - 1, 18, 2.5, 5, [0, 0]);
            if (d < 1.2) { b.state = 'sit'; b.timer = rand(2, 4.5); b.face = b.vx >= 0 ? 1 : -1; }
          } else if (b.state === 'sit') {
            const [hx, hy] = headOf(b.target);
            settle(b, hx + Math.sin(t * 0.9 + b.ph) * 2.4, hy - 1 + Math.cos(t * 1.3 + b.ph) * 1.4, 8);
            b.vx = b.face * 4;
            if ((b.timer -= dt) <= 0) { b.state = 'lift'; b.lx = b.x + rand(-20, 20); b.ly = b.y - rand(24, 34); }
          } else if (b.state === 'lift') {
            const d = steer(b, b.lx, b.ly, 60, 3, 4, [0, 0]);
            if (d < 5) {
              b.last = b.target; b.target = null; b.next = t + rand(0.4, 1.4);
              if (Math.random() < 0.25) { b.state = 'away'; b.back = t + rand(3, 5); b.ax = Math.random() < 0.5 ? -40 : w + 40; b.ay = rand(h * 0.1, h * 0.5); }
              else b.state = 'wander';
            }
          }
          drawBee(b, t);
        });
      }

      if (GROUNDS[look] && GROUNDS[look].snow && look !== 'newyear') {
      }
      if (look === 'bonfire') drawFire(fc, t, dt);
      if (look === 'autumn') stems.forEach((st) => drawStem(st, t));
      if (look === 'halloween') {
        // Pumpkins and squashes on the ground, the carved ones flickering.
        const pop = (d) => easeOutBack(clamp01((t - d) / 0.7));
        [[30, 852, 1.1, 'plump', 'surprised', 0.3], [130, 880, 1.5, 'round', 'classic', 0.5], [222, 858, 0.95, 'yellow', 'scary', 0.6], [585, 856, 1.15, 'butternut', 'sleepy', 0.7],
          [672, 882, 1.35, 'tall', 'scary', 0.9], [770, 858, 1.0, 'gold', 'happy', 1.1]]
          .sort((a, b) => a[1] - b[1])
          .forEach(([x, y, size, kind, look2, d], i) => gourd(fc, X(x), Y(y), s * size * pop(d), t, i * 1.7, kind, look2));
      }
      if (look === 'easter') {
        // Ears on the top point, wherever it goes; eggs on the ground.
        const wig = on('wiggle');
        const [bx, by] = proj(1, 397, topY + 22, 26), [ux, uy] = proj(1, 397, topY - 80, 26);
        fc.save();
        fc.translate(bx, by);
        fc.rotate(Math.atan2(ux - bx, by - uy));
        fc.scale(s, s);
        [[-32, -1], [31, 1]].forEach(([x, side]) => {
          fc.save();
          fc.translate(x, 0);
          fc.rotate(side * (0.18 + Math.max(0, Math.sin(t * 3 + side)) * 0.12 + wig * 0.35 * Math.sin(t * 16 + side)));
          shape(fc, '#fff', '#b9cde0', 3, () => fc.ellipse(0, -70, 26, 74, 0, 0, Math.PI * 2));
          shape(fc, '#ffc2d6', null, 0, () => fc.ellipse(0, -66, 13, 56, 0, 0, Math.PI * 2));
          fc.restore();
        });
        fc.restore();
        const pop = (d) => easeOutBack(clamp01((t - d) / 0.7));
      }
      // Grass at the front of the patch goes over whatever stands in it.
      drawBlades(fc, true, t, look === 'autumn' ? gust * 1.2 : 0);

      // ---- Particles.
      if (!this.flakeSp) {
        const c = document.createElement('canvas'), R = 32;
        c.width = c.height = R * 2;
        const g = c.getContext('2d'), gr = g.createRadialGradient(R, R, 0, R, R, R);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.42, 'rgba(255,255,255,0.95)');
        gr.addColorStop(0.62, 'rgba(236,242,250,0.6)');
        gr.addColorStop(0.8, 'rgba(150,170,200,0.16)');
        gr.addColorStop(1, 'rgba(150,170,200,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, R * 2, R * 2);
        this.flakeSp = c;
      }
      const flakeSp = this.flakeSp, softFlake = (x, y, r, a = 1) => {
        fc.globalAlpha = a;
        fc.drawImage(flakeSp, x - r * 1.7, y - r * 1.7, r * 3.4, r * 3.4);
        fc.globalAlpha = 1;
      };
      if (snowy) {
        const calm = look === 'newyear' ? 55 : 130, target = calm + 430 * blizzard, wind = 300 * blizzard;
        fc.save();
        fc.lineCap = 'round';
        flakes.forEach((p) => {
          if (p.landed !== undefined) {
            // Settled on the ground: it fades into the snow already there.
            const a = 1 - (t - p.landed) / (p.far ? 0.7 : 1.4);
            if (a <= 0) { p.dead = true; return; }
            softFlake(p.x, p.y, p.r * 0.9, a);
            return;
          }
          const vx = p.vx + wind + Math.sin(t * 1.2 + p.ph) * 8, vy = p.vy * (p.extra ? 1 + blizzard * 0.9 : 1);
          p.x += vx * dt; p.y += vy * dt;
          if (p.land === undefined) p.land = rand(-0.85, 0.9);
          if (Math.abs(p.x - gx) < grx * 0.9 && p.y >= groundAt(p.x, p.land)) { p.y = groundAt(p.x, p.land); p.landed = t; return; }
          if (Math.abs(p.x - gx) >= grx * 0.9 && p.y >= gy + p.land * gry * 0.3) { p.landed = t; p.far = true; return; }
          if (p.y > h + 10) p.dead = true;
          // The blizzard's extra flakes melt away as it dies down, so the calm snow stays even.
          if (p.extra && blizzard < 0.15 && Math.random() < dt * 1.5) p.dead = true;
          if (p.x > w + 30) p.x -= w + 60;
          if (blizzard > 0.25) {
            // Driven snow: a soft streak, a faint cool shadow under a white core.
            fc.strokeStyle = 'rgba(150,172,200,0.28)';
            fc.lineWidth = p.r * 1.9;
            fc.beginPath(); fc.moveTo(p.x - vx * 0.035, p.y - vy * 0.035); fc.lineTo(p.x, p.y); fc.stroke();
            fc.strokeStyle = 'rgba(255,255,255,0.92)';
            fc.lineWidth = p.r * 1.1;
            fc.stroke();
          } else softFlake(p.x, p.y, p.r);
        });
        fc.restore();
        flakes = flakes.filter((p) => !p.dead);
        // Calm flakes are always replaced from the top; the blizzard adds its own extras on top of them.
        let base = flakes.reduce((n, p) => n + (p.extra ? 0 : 1), 0);
        for (; base < calm; base++) flakes.push(flake(false, false));
        while (flakes.length < target) flakes.push({ ...flake(false, Math.random() < 0.6), extra: true });
        if (blizzard > 0) {
          fc.fillStyle = `rgba(236,243,250,${0.3 * blizzard})`;
          fc.fillRect(0, 0, w, h);
        }
      }
      if (chunks.length) {
        // Snow shaken off the star: soft clumps that fall, spread and fade away as they go.
        chunks.forEach((c) => {
          if (c.y0 === undefined) { c.y0 = c.y; c.fall = rand(110, 190); }
          c.vy += 420 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
          const f = clamp01((c.y - c.y0) / c.fall), a = 1 - f * f;
          if (a <= 0.02) { c.dead = true; return; }
          softFlake(c.x, c.y, c.r * (1 + 0.5 * f), a);
        });
        chunks = chunks.filter((c) => !c.dead && c.y < h + 10);
      }
      if (look === 'autumn') {
        // Leaves fall and catch on the ledges; a gust tears them off and blows more through.
        const target = 12 + 26 * gust, wind = 10 + 540 * gust;
        while (leaves.length < target) leaves.push(leaf(false, gust > 0.2 && Math.random() < 0.7));
        const segs = gust < 0.1 ? caps.filter((c) => c.flat > 0.35).map((c) => [...proj(c.k, c.a[0], c.a[1], 22), ...proj(c.k, c.b[0], c.b[1], 22)]) : [];
        if (jolt > 0.95 && !this.hopLeaves) {
          this.hopLeaves = true;
          leaves.forEach((p) => { if (p.rest > 0 && !p.ground && Math.random() < 0.7) { p.rest = 0; p.sticky = false; p.vx = rand(-30, 40); p.vy = -rand(20, 60); } });
        }
        if (jolt < 0.5) this.hopLeaves = false;
        leaves.forEach((p) => {
          if (p.rest > 0) {
            if (gust < 0.1) p.held = undefined;
            if (gust > 0.15 && p.ground && p.held === undefined) p.held = Math.random() < 0.65;
            if (gust > 0.15 && !p.held) { p.rest = 0; p.ground = false; p.vx = wind * rand(0.5, 0.9); p.vy = -rand(30, 90); }
            else {
              p.rest -= dt;
              if (p.rest <= 0) { if (p.ground) p.dead = true; p.vx = rand(30, 60); p.vy = 10; p.sticky = false; }
            }
          } else {
            p.vy = Math.min(p.vy + 14 * dt, 42) + Math.sin(t * 6 + p.ph) * 70 * gust * dt;
            p.vx += (wind - p.vx) * Math.min(1, dt * (gust > 0.05 ? 2.5 : 0.4));
            p.x += (p.vx + Math.sin(t * 1.5 + p.ph) * 18) * dt;
            p.y += p.vy * dt;
            p.rot += (p.spin + gust * 8) * dt;
            p.ph += dt * (2.2 + gust * 6);
            if (p.sticky && gust < 0.1) {
              for (const [ax, ay, bx2, by2] of segs) {
                const lo = Math.min(ax, bx2), hi = Math.max(ax, bx2);
                if (p.x < lo || p.x > hi) continue;
                const ey = ay + ((p.x - ax) / (bx2 - ax || 1)) * (by2 - ay);
                if (p.y > ey - 5 && p.y < ey + 2) { p.y = ey - p.r * 0.45; p.rest = rand(14, 26); p.rot = rand(-0.5, 0.5) + Math.PI / 2; p.ph = 0; break; }
              }
            }
            if (gust < 0.1 && Math.abs(p.x - gx) < grx * 0.85) {
              if (p.land === undefined) p.land = rand(-0.5, 0.8);
              if (p.y >= groundAt(p.x, p.land)) { p.y = groundAt(p.x, p.land); p.rest = rand(25, 45); p.ground = true; p.rot = rand(-0.6, 0.6) + Math.PI / 2; p.ph = 0; }
            }
            if (p.y > h + 30 || p.x > w + 40) p.dead = true;
          }
          if (p.ground && p.rest > 0 && p.rest < 1.5) fc.globalAlpha = p.rest / 1.5;
          leafAt(p);
          fc.globalAlpha = 1;
        });
        leaves = leaves.filter((p) => !p.dead);
      }
      if (look === 'halloween') {
        bats.forEach((b) => {
          if (b.behind) return;
          b.x += b.vx * dt;
          b.y += (b.vy + Math.sin(t * 2.5 + b.ph) * 40) * dt;
          if (b.x > w + 40) { b.x = rand(-300, -30); b.y = rand(30, H0 * 0.7); }
          bat(fc, b.x, b.y, b.r, t, b.ph);
        });
      }
      if (look === 'bonfire') {
        for (let i = 0; i < 70 * dt && embers.length < 170; i++) embers.push({ x: fireX + rand(-20, 20), y: fireY - rand(40, 120), vx: rand(-25, 25), vy: -rand(80, 210), age: 0, life: rand(1.2, 3.2), r: rand(0.6, 1.5), ph: rand(0, 6.3) });
        fc.save();
        fc.globalCompositeOperation = 'lighter';
        fc.lineCap = 'round';
        embers.forEach((p) => {
          p.age += dt;
          p.vy *= 1 - 0.35 * dt;
          const vx = p.vx + Math.sin(t * 2 + p.ph) * 18;
          p.x += vx * dt; p.y += p.vy * dt;
          const a = clamp01(1 - p.age / p.life) * (0.55 + 0.45 * Math.sin(t * 13 + p.ph * 5));
          fc.strokeStyle = `rgba(255,${(170 + 60 * Math.sin(p.ph)) | 0},70,${a})`;
          fc.lineWidth = p.r;
          fc.beginPath(); fc.moveTo(p.x, p.y); fc.lineTo(p.x - vx * 0.03, p.y - p.vy * 0.03); fc.stroke();
        });
        fc.restore();
        embers = embers.filter((p) => p.age < p.life);
      }
      if (glyphs.length) {
        // The message: sparks fly into place, hold and twinkle, then drop away.
        const fallAt = ev && ev.name === 'message' ? ev.start + ev.dur - 1.6 : t;
        fc.save();
        fc.globalCompositeOperation = 'lighter';
        glyphs.forEach((g) => {
          const age = t - g.born;
          if (age < 0) return;
          const f = easeOut(age / 1.0);
          const x = g.bx + (g.tx - g.bx) * f;
          let y = g.by + (g.ty - g.by) * f + Math.sin(Math.PI * clamp01(age / 1.0)) * g.arc;
          let a = 0.75 + 0.25 * Math.sin(t * 22 + g.ph);
          if (t > fallAt) {
            if (g.fallFrom === undefined) g.fallFrom = t;
            g.vy += 140 * dt; g.fall += g.vy * dt; y += g.fall; a *= clamp01(1 - (t - g.fallFrom) / 1.5);
          }
          if (a <= 0) { g.dead = true; return; }
          fc.fillStyle = `rgba(255,190,80,${0.22 * a})`;
          fc.beginPath(); fc.arc(x, y, 4.2, 0, Math.PI * 2); fc.fill();
          fc.fillStyle = `rgba(255,244,200,${a})`;
          fc.beginPath(); fc.arc(x, y, 1.6, 0, Math.PI * 2); fc.fill();
        });
        fc.restore();
        glyphs = glyphs.filter((g) => !g.dead);
      }

      if (!this.ready) { this.ready = true; if (this.onReady) this.onReady(); }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
}

export { LOOKS, EVENTS, YEAR_ORDER, lookFor, runLabel };
