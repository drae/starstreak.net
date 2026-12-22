// A lamp behind the star, in the dark: its light comes through the star and out over the page, in white shafts from the cuts
// between the pieces, in the paint's own colours from the painted glass, and split as by a prism from the clear. It is worked out in a small picture round the lamp (one
// way across, so far out down), then laid over everything, the star lit from behind included.
import {
    DataTexture,
    HalfFloatType,
    LinearFilter,
    LinearMipmapLinearFilter,
    Mesh,
    PlaneGeometry,
    RGBAFormat,
    RepeatWrapping,
    ShaderMaterial,
    Vector2,
    WebGLRenderTarget,
} from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { clamp01 } from '../../lib/util.ts';
import { SH, SW } from './pieces.ts';
import type { Picture } from './picture.ts';

// The picture round the lamp: how many ways out, how many steps along each, and how far they go (star pixels: past the star's
// tips, wherever the lamp is); and how often the light is added up on the way to each.
const WAYS = 768,
    OUT = 64,
    REACH = 680,
    ADDED = 112;
// The map of what the star lets through: one of its pixels is so many star pixels, and how far across a cut may be.
const CELL = 2,
    CUT = 20;

/** What each spot of the star lets through: its paint's colour (none for clear glass: see CLEAR); and (alpha) the cuts, wide open. */
const lets = ({ px, cover }: Picture) => {
    const w = SW / CELL,
        h = SH / CELL,
        out = new Uint8Array(w * h * 4),
        on = (x: number, y: number) =>
            x >= 0 && y >= 0 && x < SW && y < SH && cover[Math.round(y) * SW + Math.round(x)] > 127,
        ways = Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]);
    // (A cut: glass on both sides, close by.)
    const cut = (x: number, y: number) =>
        ways.some(([a, b]) => {
            let from = 1,
                to = 1;
            while (from < CUT && !on(x - a * from, y - b * from)) from++;
            while (to < CUT && !on(x + a * to, y + b * to)) to++;
            return from + to <= CUT;
        });
    for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
            const x = i * CELL,
                y = j * CELL,
                from = (y * SW + x) * 4,
                o = (j * w + i) * 4;
            if (on(x, y)) {
                const lum = (0.2126 * px[from] + 0.7152 * px[from + 1] + 0.0722 * px[from + 2]) / 255,
                    clear = 1 - clamp01((0.93 - lum) / 0.08);
                for (let c = 0; c < 3; c++) out[o + c] = 255 * ((px[from + c] / 255) ** 2.2 * (1 - clear));
            } else if (cut(x, y)) out[o + 3] = 255;
        }
    // (Softened a little, so that no step along a way out misses a cut.)
    const soft = new Uint8Array(out.length);
    for (let j = 1; j < h - 1; j++)
        for (let i = 1; i < w - 1; i++)
            for (let c = 0; c < 4; c++) {
                let sum = 0;
                for (let b = -1; b < 2; b++)
                    for (let a = -1; a < 2; a++)
                        sum += out[((j + b) * w + i + a) * 4 + c] * (2 - Math.abs(a)) * (2 - Math.abs(b));
                soft[(j * w + i) * 4 + c] = sum / 16;
            }
    return new DataTexture(soft, w, h, RGBAFormat);
};
/** The star's own picture, and (alpha) where it is. */
const itself = ({ px, cover }: Picture) => {
    const out = new Uint8Array(px);
    for (let i = 0; i < SW * SH; i++) out[i * 4 + 3] = cover[i];
    return new DataTexture(out, SW, SH, RGBAFormat);
};

const ON_STAR = `vec2 onStar(vec2 p) { return vec2(p.x + 397.0, 378.0 - p.y) / vec2(${SW}.0, ${SH}.0); }`;

// How clear the glass is there: white in the star's picture.
const CLEAR = `float clearAt(vec4 star) { return star.a * smoothstep(0.85, 0.93, dot(star.rgb, vec3(0.2126, 0.7152, 0.0722))); }`;

// The light added up on its way out: in colour through the paint and the cuts; and (alpha) through clear glass.
const ROUND_FRAG = `
uniform sampler2D uLets, uStar;
uniform vec2 uLamp;
varying vec2 vUv;
${ON_STAR}
${CLEAR}
void main() {
  float an = vUv.x * 6.2831853, far = vUv.y * ${REACH}.0, step_ = ${REACH}.0 / ${ADDED}.0;
  vec2 way = vec2(cos(an), sin(an));
  vec4 sum = vec4(0.0);
  for (int i = 0; i < ${ADDED}; i++) {
    float d = (float(i) + 0.5) * step_;
    // (The same steps however far it goes, the last a part of one: or they would beat against the cuts.)
    float part = clamp((far - d) / step_ + 0.5, 0.0, 1.0);
    if (part <= 0.0) break;
    vec2 at = onStar(uLamp + way * d);
    if (at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0) continue;
    vec4 m = textureLod(uLets, at, 0.0);
    // (Dimmer further from the lamp.)
    sum += part * vec4(m.rgb + vec3(3.0, 2.8, 2.5) * m.a, clearAt(textureLod(uStar, at, 1.5))) / (1.0 + d * d / 60000.0);
  }
  gl_FragColor = sum * step_ / 150.0;
}`;
// Then spread sideways: a little, all of it, for the lamp has some size; and what came through clear glass by its colour, red
// one way and violet the other, so that its beams are white in the middle with a rainbow down each side.
const FAN_FRAG = `
uniform sampler2D uRound;
varying vec2 vUv;
const float HUES = 21.0;
// (The colours of the rainbow, from 0 to 1: they add up to white.)
vec3 hue(float h) { return max(vec3(0.0), 1.0 - abs(h - vec3(0.17, 0.5, 0.83)) / vec3(0.26)); }
void main() {
  vec3 shafts = vec3(0.0);
  for (int i = -3; i < 4; i++) shafts += texture2D(uRound, vUv + vec2(float(i) * 0.0022, 0.0)).rgb * (4.0 - abs(float(i))) / 16.0;
  // (Richer, and the dark between them deeper.)
  float bright = dot(shafts, vec3(0.3, 0.5, 0.2));
  shafts = max(vec3(0.0), mix(vec3(bright), shafts, 1.7)) * min(1.6, 0.12 + bright);
  // (It fans out as it goes.)
  float wide = 0.085 * smoothstep(0.1, 1.0, vUv.y);
  vec3 split = vec3(0.0), all = vec3(0.0);
  for (float i = 0.0; i < HUES; i++) {
    float h = (i + 0.5) / HUES;
    vec3 c = hue(h);
    split += c * texture2D(uRound, vUv + vec2((h - 0.5) * wide, 0.0)).a;
    all += c;
  }
  // (Purer colours, and less of a grey haze where there is only a little light.)
  split /= all;
  float pale = dot(split, vec3(0.3, 0.5, 0.2));
  split = max(vec3(0.0), mix(vec3(pale), split, 2.2)) * min(1.5, 0.2 + 1.3 * pale);
  gl_FragColor = vec4(shafts + 1.1 * split, 1.0);
}`;

const OVER_FRAG = `
uniform sampler2D uFan, uLets, uStar;
uniform vec2 uLamp;
uniform float uDark, uBright, uDawn;
varying vec2 vP;
${ON_STAR}
${CLEAR}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 off = vP - uLamp;
  float r = length(off);
  // The dawn at the end: the light spreads out from the lamp until all is as it was.
  float dawn = smoothstep(0.0, 1.0, (uDawn * 2600.0 - r) / 900.0), a = uDark * (1.0 - dawn);
  if (a <= 0.0) discard;
  vec3 warm = vec3(1.0, 0.93, 0.80);
  vec3 shafts = texture2D(uFan, vec2(atan(off.y, off.x) / 6.2831853, min(r / ${REACH}.0, 0.99))).rgb;
    // The haze about the star: dark but for the shafts, and a glow at the lamp.
  vec3 light = shafts * 0.9 / (1.0 + pow(r / 480.0, 1.8)) + warm * (0.55 * exp(-r / 70.0) + 0.10 * exp(-r / 260.0));
  vec2 at = onStar(vP);
  vec4 star = vec4(0.0);
  float open = 0.0, glow = 0.0;
  if (at.x > 0.0 && at.y > 0.0 && at.x < 1.0 && at.y < 1.0) {
    star = texture2D(uStar, at);
    open = texture2D(uLets, at).a * (1.0 - star.a);
    // (The light spilling from the cuts, over the glass beside them.)
    glow = 0.5 * textureLod(uLets, at, 2.0).a + 0.8 * textureLod(uLets, at, 3.0).a + textureLod(uLets, at, 4.2).a;
  }
  // The star's glass, lit from behind: it glows in its own colours, most by the lamp.
  float grey = dot(star.rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 dyed = max(vec3(0.0), mix(vec3(grey), star.rgb, 1.25));
  vec3 glass = dyed * dyed * mix(vec3(0.42, 0.58, 0.95), vec3(1.0, 0.97, 0.9), exp(-r / 210.0)) * (2.2 / (1.0 + r * r / 36000.0) + 0.08) + warm * 0.35 * exp(-r / 45.0);
  // (Clear glass is only a little frosted: the light behind shows through it.)
  glass = mix(glass, 0.55 * glass + 0.85 * light, clearAt(star));
  light = mix(light, glass, star.a);
  // The cuts, wide open: blazing by the lamp, and further off a clear blue.
  vec3 blaze = mix(vec3(0.16, 0.52, 1.0), warm, exp(-r / 230.0)) * (0.35 + 3.6 / (1.0 + r * r / 26000.0));
  light = (light + blaze * (1.6 * open + 0.42 * glow)) * uBright;
  vec3 dark = mix(vec3(0.022, 0.034, 0.075), 0.07 * star.rgb + vec3(0.02, 0.03, 0.06), star.a);
  // (Bright light rolls off softly.)
  vec3 col = dark + (1.0 - dark) * (1.0 - exp(-1.25 * light));
  gl_FragColor = vec4(col + (hash(gl_FragCoord.xy) - 0.5) / 160.0, a);
}`;

/** The lamp's light and the dark round it, as one sheet over the whole page (in the star's scene, not moving with the star). */
export const makeLantern = (picture: Picture) => {
    const [round, fan] = [0, 1].map(() => {
        const target = new WebGLRenderTarget(WAYS, OUT, { type: HalfFloatType, depthBuffer: false });
        target.texture.wrapS = RepeatWrapping;
        return target;
    });
    const u = {
        // Where the lamp is (star pixels from the star's middle, y up), and how bright (1: as it burns).
        uLamp: { value: new Vector2() },
        uBright: { value: 0 },
        // How dark the page is, and how far the dawn has spread (0 to 1).
        uDark: { value: 0 },
        uDawn: { value: 0 },
        uLets: { value: null as DataTexture | null },
        uStar: { value: null as DataTexture | null },
    };
    const passes = [
        { target: round, uniforms: u, fragmentShader: ROUND_FRAG },
        { target: fan, uniforms: { uRound: { value: round.texture } }, fragmentShader: FAN_FRAG },
    ].map(({ target, uniforms, fragmentShader }) => ({
        target,
        quad: new FullScreenQuad(
            new ShaderMaterial({
                uniforms,
                vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
                fragmentShader,
                depthTest: false,
                depthWrite: false,
            }),
        ),
    }));
    const mesh = new Mesh(
        new PlaneGeometry(12000, 12000),
        new ShaderMaterial({
            uniforms: { ...u, uFan: { value: fan.texture } },
            vertexShader:
                'varying vec2 vP;\nvoid main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: OVER_FRAG,
            transparent: true,
            depthTest: false,
            depthWrite: false,
        }),
    );
    mesh.renderOrder = 90;
    mesh.frustumCulled = false;
    mesh.onBeforeRender = (renderer) => {
        const was = renderer.getRenderTarget();
        passes.forEach(({ target, quad }) => {
            renderer.setRenderTarget(target);
            quad.render(renderer);
        });
        renderer.setRenderTarget(was);
    };
    return {
        mesh,
        u,
        /** Makes its pictures of the star, if it hasn't. */
        make() {
            if (u.uStar.value) return;
            const through = lets(picture),
                star = itself(picture);
            through.magFilter = star.magFilter = LinearFilter;
            through.minFilter = star.minFilter = LinearMipmapLinearFilter;
            through.generateMipmaps = star.generateMipmaps = true;
            star.anisotropy = 4;
            through.needsUpdate = star.needsUpdate = true;
            u.uLets.value = through;
            u.uStar.value = star;
        },
    };
};
