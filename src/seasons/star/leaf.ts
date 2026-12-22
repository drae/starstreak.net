// The star as a maple leaf (as on the flag of Canada): a mesh that bends from the star's outline to the leaf's, its picture
// giving way as it goes to the leaf's own: whole, red and veined, with nothing of the star left in it.
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { Texture } from 'three';
import { fillMaple } from '../elements/maple.ts';
import { FROST } from '../shaders.ts';
import { starCanvas } from './guise.ts';
import { SH, SW } from './pieces.ts';
import type { StarUniforms } from './uniforms.ts';

type Point = readonly [x: number, y: number];

// The left half of each outline, from the top down to the bottom, in stretches that go to each other: [the star's (star pixels),
// the leaf's (its own units, from its middle)]. The right half is the same the other way round.
const STRETCHES: readonly (readonly [star: readonly Point[], leaf: readonly Point[]])[] = [
    // Down the top point, and the leaf's top lobe.
    [
        [
            [397, 0],
            [344.7, 0],
            [269, 227.3],
        ],
        [
            [0, -2000],
            [-332, -1348],
            [-423, -1321],
            [-750, -1510],
            [-546, -458],
            [-657, -401],
        ],
    ],
    // Along the top of the arm, and the upper points of the side lobe.
    [
        [
            [269, 227.3],
            [32.2, 227.3],
        ],
        [
            [-657, -401],
            [-1080, -855],
            [-1185, -608],
            [-1258, -570],
            [-1800, -685],
        ],
    ],
    // The arm's end.
    [
        [
            [32.2, 227.3],
            [0, 326.4],
        ],
        [
            [-1800, -685],
            [-1614, -113],
            [-1648, -34],
            [-1860, 65],
        ],
    ],
    // Back under it, to the leg.
    [
        [
            [0, 326.4],
            [187, 468],
        ],
        [
            [-1860, 65],
            [-919, 827],
        ],
    ],
    // Down the leg.
    [
        [
            [187, 468],
            [119.7, 693.9],
        ],
        [
            [-919, 827],
            [-899, 900],
            [-1015, 1220],
        ],
    ],
    // Its end, and in along the bottom to the leaf's stalk.
    [
        [
            [119.7, 693.9],
            [204, 755.2],
            [378, 628],
        ],
        [
            [-1015, 1220],
            [-156, 1069],
            [-45, 1167],
        ],
    ],
    // The stalk, out of the notch between the legs.
    [
        [
            [378, 628],
            [397, 614],
        ],
        [
            [-45, 1167],
            [-90, 2030],
            [0, 2030],
        ],
    ],
];
// The leaf's size on the star (star pixels a unit), its middle, and the middle both grow from.
const K = 0.174,
    LEAF_AT: Point = [397, 374],
    MIDDLE: Point = [397, 408];
// How many rows of the mesh there are from that middle to the edge.
const ROWS = 18;

/** How far along each of a line's corners is (0 to 1), and the point so far along it. */
const measure = (line: readonly Point[]) => {
    const at = [0];
    for (let i = 1; i < line.length; i++)
        at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const long = at[at.length - 1],
        corners = at.map((d) => d / long);
    return {
        corners,
        point: (f: number): Point => {
            let i = 1;
            while (i < corners.length - 1 && corners[i] < f) i++;
            const k = Math.min(1, Math.max(0, (f - corners[i - 1]) / (corners[i] - corners[i - 1])));
            return [
                line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k,
                line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k,
            ];
        },
    };
};

const makeGeometry = () => {
    // Both outlines at the same places, every corner of either among them.
    const left = STRETCHES.flatMap(([starLine, leafLine]) => {
        const a = measure(starLine),
            b = measure(leafLine),
            fs = [...a.corners, ...b.corners, ...Array.from({ length: 24 }, (_, i) => i / 24)]
                .sort((p, q) => p - q)
                .filter((f, i, all) => i === 0 || f - all[i - 1] > 1e-4);
        return fs.map((f) => {
            const [x, y] = b.point(f);
            return { star: a.point(f), leaf: [LEAF_AT[0] + x * K, LEAF_AT[1] + y * K] as Point };
        });
    });
    const over = ([x, y]: Point): Point => [SW - x, y],
        edge = [...left, ...left.map(({ star, leaf }) => ({ star: over(star), leaf: over(leaf) })).reverse()];
    const star: number[] = [],
        leaf: number[] = [],
        out: number[] = [],
        index: number[] = [],
        n = edge.length,
        put = (to: number[], [x, y]: Point, r: number) =>
            to.push(MIDDLE[0] + (x - MIDDLE[0]) * r - SW / 2, SH / 2 - (MIDDLE[1] + (y - MIDDLE[1]) * r), 0);
    for (let row = 0; row <= ROWS; row++)
        edge.forEach((p, i) => {
            const r = row / ROWS;
            // (The star's edge a hair wide of it, so its smooth edges aren't cut off.)
            put(star, p.star, r * 1.004);
            // (The leaf's too: its own picture has the true edge.)
            put(leaf, p.leaf, r * 1.012);
            out.push(r);
            if (row === ROWS || i === n - 1) return;
            const a = row * n + i;
            index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
        });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(star), 3));
    geo.setAttribute('aLeaf', new BufferAttribute(new Float32Array(leaf), 3));
    geo.setAttribute('aOut', new BufferAttribute(new Float32Array(out), 1));
    geo.setIndex(index);
    return geo;
};

const VERT = `
attribute vec3 aLeaf;
attribute float aOut;
uniform float uBend, uTime;
varying vec2 vAt, vLeaf;
varying float vOut, vBent, vLit;
void main() {
  vLeaf = vec2(aLeaf.x / ${SW}.0 + 0.5, aLeaf.y / ${SH}.0 + 0.5);
  vAt = vec2(position.x / ${SW}.0 + 0.5, position.y / ${SH}.0 + 0.5);
  vOut = aOut;
  // (The middle goes first, the tips after it.)
  float k = smoothstep(0.0, 1.0, clamp(uBend * 1.35 - 0.35 * aOut, 0.0, 1.0));
  vec3 p = mix(position, aLeaf, k);
  vBent = k;
  // It cups a little on the way, and once a leaf its lobes curl back, and stir; the light on them follows.
  // (By where on the leaf it is, not on the mesh, which folds over itself in the leaf's notches.)
  float stir = sin(uTime * 1.5 + p.x * 0.011 + p.y * 0.007), far = length(aLeaf.xy) / 380.0;
  p.z += 90.0 * aOut * aOut * sin(3.14159 * k) + k * far * far * (22.0 * stir - 60.0);
  vLit = 1.0 + k * far * (0.1 * stir - 0.00022 * p.x + 0.00022 * p.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const FRAG = `${FROST}
uniform sampler2D uStar, uLeaf;
uniform float uRed;
varying vec2 vAt, vLeaf;
varying float vOut, vBent, vLit;
void main() {
  vec4 c = texture2D(uStar, vAt);
  // Reds as deep or as light as the paint was; the clear glass a red one. (They spread from the middle.)
  float on = smoothstep(0.0, 1.0, clamp(uRed * 1.6 - 0.6 * vOut, 0.0, 1.0));
  float tone = sqrt(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)));
  vec3 red = mix(vec3(0.15, 0.002, 0.008), vec3(0.62, 0.012, 0.02), smoothstep(0.1, 0.62, tone));
  red = mix(red, vec3(0.93, 0.09, 0.06), smoothstep(0.55, 0.92, tone));
  float clear = 1.0 - smoothstep(0.25, 0.9, c.a);
  red = mix(red, vec3(0.74, 0.03, 0.035), clear);
  gl_FragColor = vec4(mix(c.rgb, red, on), mix(c.a, max(c.a, 0.8 * smoothstep(0.02, 0.18, c.a)), on));
  // Then the leaf itself, where it has bent far enough.
  vec4 leaf = texture2D(uLeaf, vLeaf);
  float whole = smoothstep(0.3, 0.85, vBent), a = mix(gl_FragColor.a, leaf.a, whole);
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(gl_FragColor.rgb * gl_FragColor.a, leaf.rgb * leaf.a * vLit, whole) / a, a);
  #include <colorspace_fragment>
  gl_FragColor = frosted(gl_FragColor, vAt, vec2(0.0), 1.0 - whole);
}`;

// Its veins, down the left half (the leaf's units; the right half's are the same): where each ends and how wide it starts. The
// first three go from the head of the stalk; the others grow out of one of those (which, and how far along it: 0 to 1).
const HEART: Point = [0, 1050],
    VEINS: readonly { to: Point; wide: number; off?: readonly [vein: number, along: number] }[] = [
        { to: [0, -1880], wide: 54 },
        { to: [-1690, -600], wide: 46 },
        { to: [-930, 1150], wide: 30 },
        { off: [0, 0.2], to: [-470, -330], wide: 20 },
        { off: [0, 0.34], to: [-650, -1330], wide: 28 },
        { off: [0, 0.58], to: [-330, -1250], wide: 18 },
        { off: [1, 0.24], to: [-880, 700], wide: 18 },
        { off: [1, 0.38], to: [-1130, -480], wide: 24 },
        { off: [1, 0.48], to: [-1690, 60], wide: 22 },
        { off: [1, 0.7], to: [-1440, -480], wide: 14 },
    ];
/** Each vein's curve: where it starts, what it bows towards, and its end. */
const curves: (readonly [Point, Point, Point])[] = [];
VEINS.forEach(({ to, off }) => {
    let from = HEART;
    if (off) {
        const [a, b, c] = curves[off[0]],
            f = off[1],
            on = (i: 0 | 1) => a[i] * (1 - f) ** 2 + 2 * b[i] * f * (1 - f) + c[i] * f * f;
        from = [on(0), on(1)];
    }
    // (A slight bow to each, but for the middle one.)
    const bow = to[0] === 0 ? 0 : 0.03;
    curves.push([
        from,
        [(from[0] + to[0]) / 2 - (to[1] - from[1]) * bow, (from[1] + to[1]) / 2 + (to[0] - from[0]) * bow],
        to,
    ]);
});

/** The leaf's picture, the size of the star's. */
const paintLeaf = () => {
    const { g, tex } = starCanvas();
    g.translate(...LEAF_AT);
    fillMaple(g, 4060 * K, '#d3202a');
    g.globalCompositeOperation = 'source-atop';
    g.scale(K, K);
    // Lighter towards the top left, deeper at the foot of it.
    const light = g.createLinearGradient(-1200, -1800, 900, 1500);
    light.addColorStop(0, 'rgba(255,96,72,0.5)');
    light.addColorStop(0.5, 'rgba(255,60,50,0)');
    light.addColorStop(1, 'rgba(110,0,18,0.5)');
    g.fillStyle = light;
    g.fillRect(-2300, -2200, 4600, 4400);
    // All of them at once, so they run into each other: a groove in shade, wide and soft, then the veins themselves.
    const draw = (col: string, times: number, down: number) => {
        g.fillStyle = col;
        g.beginPath();
        [1, -1].forEach((side) =>
            curves.forEach(([[x0, y0], [mx, my], [x1, y1]], i) => {
                const wide = VEINS[i].wide * times,
                    // (Each wound the same way, or where they overlap they'd cancel out.)
                    w = wide * side,
                    long = Math.hypot(x1 - x0, y1 - y0),
                    nx = (-(y1 - y0) / long) * w,
                    ny = ((x1 - x0) / long) * w,
                    at = (x: number, y: number) => [x * side + down, y + down] as const;
                g.moveTo(...at(x0 + nx, y0 + ny));
                g.quadraticCurveTo(...at(mx + nx * 0.6, my + ny * 0.6), ...at(x1, y1));
                g.quadraticCurveTo(...at(mx - nx * 0.6, my - ny * 0.6), ...at(x0 - nx, y0 - ny));
                // (Rounded where it starts.)
                g.closePath();
                g.moveTo(x0 * side + down + wide, y0 + down);
                g.arc(x0 * side + down, y0 + down, wide, 0, Math.PI * 2, true);
            }),
        );
        g.fill();
    };
    draw('rgba(105,0,16,0.2)', 1.9, 14);
    draw('rgba(105,0,16,0.3)', 1, 14);
    draw('#e8705c', 0.52, 0);
    tex.needsUpdate = true;
    return tex;
};

/** The mesh, showing the star's picture, and what it is given: how far it is bent into the leaf and how red it is (each 0 to 1),
 * and the time. */
export const makeLeaf = (star: Texture, U: StarUniforms) => {
    const u = {
            uStar: { value: star },
            uLeaf: { value: paintLeaf() },
            uBend: { value: 0 },
            uRed: { value: 0 },
            uTime: { value: 0 },
            uFrost: U.uFrost,
            uFrostAt: U.uFrostAt,
            uFrosted: U.uFrosted,
            uShape: U.uShape,
        },
        mesh = new Mesh(
            makeGeometry(),
            new ShaderMaterial({
                uniforms: u,
                vertexShader: VERT,
                fragmentShader: FRAG,
                transparent: true,
                depthWrite: false,
                side: DoubleSide,
                forceSinglePass: true,
            }),
        );
    mesh.frustumCulled = false;
    return { mesh, u };
};
