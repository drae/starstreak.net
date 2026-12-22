// A scorch on the tip of the star's top point, from the dragon's fire (see dragon.ts): it blackens outwards from where the flame
// catches it, smoulders, its edge and cracks glowing and smoke curling off it, and at last draws in again and is gone. It lies on
// the glass as a thing before the star, so whatever flies over it hides it.
import { CanvasTexture, Mesh, NoColorSpace, PlaneGeometry, ShaderMaterial } from 'three';
import { clamp01, lerp, rand, smooth } from '../../lib/util.ts';
import { PIECES } from '../star/pieces.ts';
import type { World } from '../world.ts';

// Where it is (star pixels): the piece, the ends of its top edge, the part of it the picture covers, and where the flame catches it.
const TOP = 1,
    LEFT = [344.7, 0] as const,
    RIGHT = [448.9, 0] as const,
    AREA = { x: 290, y: -10, w: 210, h: 190 },
    CAUGHT = [424, 18] as const,
    // How far out from there it can reach.
    REACH = 118;

// (Random numbers, looked up: working them out for every point would hold up the scene's start.)
const RANDOM = Float32Array.from({ length: 4096 }, (_, i) => {
        const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
        return v - Math.floor(v);
    }),
    hash = (x: number, y: number) => RANDOM[(x * 73 + y * 1031) & 4095],
    // (Turned, so its grid doesn't line up with the star's edge.)
    noise = (x0: number, y0: number) => {
        const x = x0 * 0.8 - y0 * 0.6,
            y = x0 * 0.6 + y0 * 0.8,
            i = Math.floor(x),
            j = Math.floor(y),
            u = smooth(x - i),
            v = smooth(y - j);
        return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
    };

/** Red: how late each point burns (0 first); green: its cracks; blue: whether it is on the piece. */
const paintMap = () => {
    const c = document.createElement('canvas'),
        { x: x0, y: y0, w, h } = AREA;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#00f';
    g.translate(-x0, -y0);
    g.fill(new Path2D(PIECES[TOP][0]));
    const pic = g.getImageData(0, 0, w, h);
    for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
            const x = i + x0,
                y = j + y0,
                rough = noise(x / 23, y / 23) * 0.55 + noise(x / 9, y / 9) * 0.3 + noise(x / 3.5, y / 3.5) * 0.15,
                // (Further down than across: the paint below it licks away in tongues.)
                far = Math.hypot(x - CAUGHT[0], (y - CAUGHT[1]) * 0.92) / REACH,
                vein =
                    1 -
                    Math.abs(
                        noise(x / 15 + 40 + noise(x / 7, y / 7), y / 15 + noise(x / 7 + 5, y / 7)) * 1.4 +
                            noise(x / 6, y / 6 + 9) * 0.6 -
                            1,
                    ) *
                        2.6,
                at = (j * w + i) * 4;
            pic.data[at] = 255 * clamp01(far + (rough - 0.5) * 0.75);
            pic.data[at + 1] = 255 * clamp01(vein);
        }
    g.putImageData(pic, 0, 0);
    const map = new CanvasTexture(c);
    map.colorSpace = NoColorSpace;
    return map;
};

const FRAG = `
uniform sampler2D map;
uniform float uBurn, uHeat, uTime, uShown;
varying vec2 vAt;
void main() {
  vec3 m = texture2D(map, vAt).rgb;
  float d = uBurn - m.r;
  float black = smoothstep(0.0, 0.2, d), soot = smoothstep(-0.12, 0.1, d) * 0.4;
  // Its edge, and its cracks, glow: brighter and dimmer in patches, drifting.
  float pulse = 0.55 + 0.45 * sin(uTime * 2.1 + m.r * 17.0 + vAt.x * 21.0) * sin(uTime * 1.3 - vAt.y * 15.0 + m.g * 5.0);
  float edge = exp(-pow((d - 0.045) / 0.035, 2.0));
  float crack = smoothstep(0.72, 0.97, m.g) * smoothstep(0.03, 0.12, d);
  float glow = clamp((edge * 1.1 + crack * 1.15) * pulse * uHeat, 0.0, 1.0);
  vec3 col = mix(vec3(0.085, 0.06, 0.055) + vec3(0.1, 0.09, 0.085) * m.g * m.g, mix(vec3(0.93, 0.2, 0.03), vec3(1.0, 0.74, 0.28), glow), smoothstep(0.05, 0.45, glow));
  float a = max(max(black * (0.8 + 0.12 * m.g), soot), glow) * m.b * uShown * smoothstep(0.0, 0.08, uBurn);
  gl_FragColor = vec4(col, a);
}`;

interface Wisp {
    x: number;
    y: number;
    vx: number;
    age: number;
    life: number;
    r: number;
    ph: number;
}
let wispPic: HTMLCanvasElement | null = null;
const wisp = () => {
    if (wispPic) return wispPic;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!,
        gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(84,80,82,0.5)');
    gr.addColorStop(0.5, 'rgba(104,100,104,0.22)');
    gr.addColorStop(1, 'rgba(120,116,120,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return (wispPic = c);
};

export const makeScorch = () => {
    const uniforms = {
            map: { value: paintMap() },
            uBurn: { value: 0 },
            uHeat: { value: 0 },
            uTime: { value: 0 },
            uShown: { value: 0 },
        },
        // (Its own middle is the middle of the top edge.)
        plane = new PlaneGeometry(AREA.w, AREA.h).translate(
            AREA.x + AREA.w / 2 - (LEFT[0] + RIGHT[0]) / 2,
            -(AREA.y + AREA.h / 2),
            0,
        ),
        mesh = new Mesh(
            plane,
            new ShaderMaterial({
                uniforms,
                vertexShader:
                    'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
                fragmentShader: FRAG,
                transparent: true,
                depthWrite: false,
            }),
        );
    let wisps: Wisp[] = [],
        due = 0;
    return {
        mesh,
        /** Lays it on the star as it is now. burn: how far it has spread; heat: how much it glows (each 0 to 1). Returns how far the
         * tip has gone from where it is at rest (star pixels). */
        lay(world: World, burn: number, heat: number) {
            const { proj, starX, starY, t, dt, pres } = world,
                [a, b] = [LEFT, RIGHT].map(([x, y]) => {
                    const [px, py] = proj(TOP, x, y, 0);
                    return [starX(px), starY(py)] as const;
                });
            mesh.visible = burn > 0.001;
            mesh.position.set((a[0] + b[0]) / 2 - 397, 378 - (a[1] + b[1]) / 2, 5);
            mesh.rotation.z = -Math.atan2(b[1] - a[1], b[0] - a[0]);
            uniforms.uBurn.value = burn * 0.74;
            uniforms.uHeat.value = heat;
            uniforms.uTime.value = t;
            uniforms.uShown.value = pres;
            // Smoke, off the burnt part of the edge and a little below it.
            for (due += dt * 13 * burn * heat; due > 0; due--) {
                const [x, y] = proj(TOP, rand(368, 446), Math.random() < 0.6 ? 2 : rand(4, 40), 0);
                wisps.push({
                    x,
                    y,
                    vx: rand(-9, 3),
                    age: 0,
                    life: rand(1.6, 3),
                    r: rand(0.7, 1.25),
                    ph: rand(0, 6.3),
                });
            }
            return Math.max(Math.hypot(a[0] - LEFT[0], a[1] - LEFT[1]), Math.hypot(b[0] - RIGHT[0], b[1] - RIGHT[1]));
        },
        /** Its smoke, rising and thinning. (It goes on a little after it is out.) */
        smoke(c: CanvasRenderingContext2D, { dt, s, t }: World) {
            if (!wisps.length) return;
            const pic = wisp();
            c.save();
            wisps.forEach((p) => {
                p.age += dt;
                const k = clamp01(p.age / p.life),
                    r = (7 + 30 * k) * p.r * s;
                p.y -= (62 - 22 * k) * s * dt;
                p.x += (p.vx + 16 * Math.sin(t * 1.7 + p.ph + k * 4)) * s * dt;
                c.globalAlpha = Math.min(1, k * 4) * (1 - k) * 0.85;
                c.drawImage(pic, p.x - r, p.y - r * 1.25, r * 2, r * 2.5);
            });
            c.restore();
            wisps = wisps.filter((p) => p.age < p.life);
        },
        /** Where it is hottest (star pixels). */
        at: CAUGHT,
    };
};
