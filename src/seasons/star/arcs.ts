// Electric arcs: jagged lines of light over the star, white in a soft blue glow, with a hot spot where each
// strikes. All in one mesh, laid out afresh each frame.
import { DynamicDrawUsage, Mesh } from 'three';
import type { BufferAttribute } from 'three';
import { rand } from '../../lib/util.ts';
import { glowGeo, glowMat } from './glow.ts';
import type { StarUniforms } from './uniforms.ts';

export type Point = readonly [x: number, y: number];
/** A way across the star: the point f of the way along it (0 to 1), in star pixels. */
export type Way = (f: number) => Point;
/** How an arc looks: how far it strays from its way (star pixels), how bright it is (0 to 1) and how wide its glow. */
interface Look {
    jag: number;
    bright: number;
    wide: number;
}

// The most arcs at once, and the steps in each (a power of two, for the halving below).
const ARCS = 16,
    STEPS = 32,
    ROW = (STEPS + 1) * 2,
    /** Each arc's glow, its line over that, and a square for the hot spot at each end. */
    VERTS = ROW * 2 + 8,
    /** How wide the line's ribbon is, of its glow's. */
    LINE = 0.2,
    /** Over the glass and its relief. */
    Z = 40;

/** A jagged line, as how far each step strays (about -1 to 1, 0 at the ends): halved again and again, straying less each time. */
const jagged = (out: Float32Array) => {
    out[0] = out[STEPS] = 0;
    for (let span = STEPS, by = 1; span > 1; span /= 2, by *= 0.66)
        for (let i = 0; i < STEPS; i += span) out[i + span / 2] = (out[i] + out[i + span]) / 2 + rand(-0.5, 0.5) * by;
};

export const makeArcs = (U: StarUniforms) => {
    const idx: number[] = [];
    for (let k = 0; k < ARCS; k++) {
        const b = k * VERTS;
        const quad = (v: number) => idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
        for (const row of [b, b + ROW]) for (let i = 0; i < STEPS; i++) quad(row + i * 2);
        quad(b + ROW * 2);
        quad(b + ROW * 2 + 4);
    }
    const none = (size: number) => new Array<number>(ARCS * VERTS * size).fill(0),
        geo = glowGeo(none(3), none(2), none(1), idx),
        pos = geo.attributes.position as BufferAttribute,
        ag = geo.attributes.aG as BufferAttribute,
        ai = geo.attributes.aI as BufferAttribute;
    [pos, ag, ai].forEach((a) => a.setUsage(DynamicDrawUsage));
    // vG: x is 0 in the glow and 1 in the line, with y across it; in a hot spot, x (about 4) and y are out from its middle.
    // vI: how bright.
    // (The glow is blue enough to show over pale glass and a pale page, where light alone wouldn't.)
    const mesh = new Mesh(
        geo,
        glowMat(
            'arcs',
            { uTime: U.uTime },
            '',
            `float d = vG.x > 1.5 ? length(vec2(vG.x - 4.0, vG.y)) : abs(vG.y);
float edge = clamp(1.0 - d, 0.0, 1.0);
vec3 glow = vec3(0.3, 0.6, 1.0), blue = vec3(0.13, 0.52, 1.0), white = vec3(0.92, 0.98, 1.0);
if (vG.x < 0.5) gl_FragColor = vec4(mix(glow, blue, edge * edge), vI * 0.62 * edge * edge);
else {
  float core = vG.x > 1.5 ? exp(-d * d * 40.0) : 1.0 - smoothstep(0.3, 0.65, d);
  gl_FragColor = vec4(mix(blue, white, core), vI * max(core, edge * (vG.x > 1.5 ? edge : 1.0)));
}`,
        ),
    );
    mesh.material.depthTest = false;
    mesh.renderOrder = 73;
    mesh.frustumCulled = false;
    mesh.visible = false;

    // How each arc strays, as last rolled.
    const strays = Array.from({ length: ARCS }, () => new Float32Array(STEPS + 1));
    strays.forEach(jagged);
    let used = 0;
    const put = (v: number, x: number, y: number, gx: number, gy: number, bright: number) => {
        pos.setXYZ(v, x - 397, 378 - y, Z);
        ag.setXY(v, gx, gy);
        ai.setX(v, bright);
    };
    return {
        mesh,
        /** Makes every arc jump to a new line. */
        jump() {
            strays.forEach(jagged);
        },
        /** Starts a frame's arcs. */
        clear() {
            used = 0;
        },
        /** Adds an arc along a way (unless there are too many). */
        add(way: Way, { jag, bright, wide }: Look) {
            if (used >= ARCS || bright < 0.01) return;
            const stray = strays[used],
                b = used++ * VERTS,
                along = Array.from({ length: STEPS + 1 }, (_, i) => way(i / STEPS)),
                // Each point pushed off the way, square to it.
                pts = along.map(([x, y], i): Point => {
                    const [x0, y0] = along[Math.max(0, i - 1)],
                        [x1, y1] = along[Math.min(STEPS, i + 1)],
                        ln = Math.hypot(x1 - x0, y1 - y0) || 1,
                        by = stray[i] * jag;
                    return [x - ((y1 - y0) / ln) * by, y + ((x1 - x0) / ln) * by];
                });
            // The glow follows it more smoothly than it goes, and lies square to the way, or it would spike at each corner. The
            // line is thin enough for its steps, or on a short arc they would run together.
            const soft = pts.map((_, i): Point => {
                    const near = pts.slice(Math.max(0, i - 3), i + 4);
                    return [
                        near.reduce((sum, [x]) => sum + x, 0) / near.length,
                        near.reduce((sum, [, y]) => sum + y, 0) / near.length,
                    ];
                }),
                step =
                    along.reduce(
                        (sum, [x, y], i) => sum + (i ? Math.hypot(x - along[i - 1][0], y - along[i - 1][1]) : 0),
                        0,
                    ) / STEPS;
            (
                [
                    [soft, along, b, 0, wide],
                    [pts, pts, b + ROW, 1, Math.min(wide * LINE, step * 1.3)],
                ] as const
            ).forEach(([line, dir, row, kind, half]) => {
                line.forEach(([x, y], i) => {
                    const [x0, y0] = dir[Math.max(0, i - 1)],
                        [x1, y1] = dir[Math.min(STEPS, i + 1)],
                        ln = Math.hypot(x1 - x0, y1 - y0) || 1,
                        nx = (-(y1 - y0) / ln) * half,
                        ny = ((x1 - x0) / ln) * half;
                    put(row + i * 2, x + nx, y + ny, kind, 1, bright);
                    put(row + i * 2 + 1, x - nx, y - ny, kind, -1, bright);
                });
            });
            [pts[0], pts[STEPS]].forEach(([x, y], e) => {
                const r = wide * 0.45;
                [-1, 1].forEach((v, j) =>
                    [-1, 1].forEach((u, i) => {
                        put(b + ROW * 2 + e * 4 + j * 2 + i, x + u * r, y + v * r, 4 + u, v, bright);
                    }),
                );
            });
        },
        /** Ends it: only those added show. */
        done() {
            geo.setDrawRange(0, used * (STEPS + 1) * 12);
            pos.needsUpdate = ag.needsUpdate = ai.needsUpdate = true;
        },
    };
};
