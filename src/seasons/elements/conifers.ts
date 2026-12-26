// Pines, in 3D: like the big tree on the /john card (see lib/john.ts), tiers of drooping boughs round a dark middle, each
// clothed in sprays of needles.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh } from 'three';
import type { Texture } from 'three';
import { clamp01, lerp, rand } from '../../lib/util.ts';
import { canvasTex, std } from '../props.ts';

/** A spray of needles: a twig with pairs of them along it, angled forward, shorter towards the tip. (White: each spray's own
 * green is on its corners.) It grows from the left. */
const paintSpray = (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.lineCap = 'round';
    const from = W * 0.04,
        long = W * 0.84;
    g.strokeStyle = '#9a8f7c';
    g.lineWidth = H * 0.05;
    g.beginPath();
    g.moveTo(from, H / 2);
    g.lineTo(from + long, H / 2);
    g.stroke();
    for (let i = 0; i < 17; i++) {
        const f = i / 16,
            x = from + long * f,
            needle = H * 0.52 * (1 - 0.5 * f);
        [-1, 1].forEach((side) => {
            const a = side * (0.8 + 0.14 * Math.sin(i * 2.3 + side)),
                v = Math.round(205 + 50 * Math.sin(i * 1.7 + side) ** 2);
            g.strokeStyle = `rgb(${v},${v},${v})`;
            g.lineWidth = H * 0.062;
            g.beginPath();
            g.moveTo(x, H / 2);
            g.lineTo(x + Math.cos(a) * needle, H / 2 + Math.sin(a) * needle);
            g.stroke();
        });
    }
};
let spray: Texture | undefined;

// The needles' greens, from the deepest in to those in the light (the card's).
const GREENS = ['#12382a', '#1b4c33', '#28643d', '#377d49', '#4c9755', '#68b066', '#8cc87e'].map((c) => new Color(c));
const green = (tone: number) => {
    const at = clamp01(tone) * (GREENS.length - 1),
        i = Math.min(GREENS.length - 2, Math.floor(at));
    return GREENS[i].clone().lerp(GREENS[i + 1], at - i);
};

type V3 = readonly [number, number, number];

/** Collects corners and triangles. */
const collect = () => {
    const pos: number[] = [],
        nor: number[] = [],
        uv: number[] = [],
        col: number[] = [],
        index: number[] = [];
    return {
        corner(p: V3, n: V3, u: number, v: number, c: Color) {
            pos.push(...p);
            nor.push(...n);
            uv.push(u, v);
            col.push(c.r, c.g, c.b);
            return pos.length / 3 - 1;
        },
        quad: (a: number, b: number, c: number, d: number) => void index.push(a, b, c, c, b, d),
        done() {
            const geo = new BufferGeometry();
            (
                [
                    ['position', pos, 3],
                    ['normal', nor, 3],
                    ['uv', uv, 2],
                    ['color', col, 3],
                ] as const
            ).forEach(([name, from, n]) => geo.setAttribute(name, new BufferAttribute(new Float32Array(from), n)));
            geo.setIndex(index);
            return geo;
        },
    };
};

/** One spray: which way out of the tree it is (ox, oz), which way it points (dx, dz), how far out and up it starts, its size,
 * how far down it hangs, its roll and how light it is. */
interface Spray {
    ox: number;
    oz: number;
    dx: number;
    dz: number;
    r: number;
    y: number;
    long: number;
    wide: number;
    droop: number;
    roll: number;
    tone: number;
}

const TIERS = 9;

/** A pine's shape, its foot at 0, 0, 0: so tall, and its boughs reaching so far at the bottom. (Its sprays go back to front, as
 * seen from in front.) bushy: how much thicker its boughs are than a wild one's. */
export const makeConifer = (tall: number, reach: number, bushy = 1) => {
    const hem = tall * 0.1,
        // How far the boughs reach at a height, and each tier's top and bottom.
        coneAt = (y: number) => reach * clamp01((tall - y) / (tall - hem)) ** 0.9,
        level = (i: number) => tall - (tall - hem) * (i / TIERS) ** 0.88,
        tiers = Array.from({ length: TIERS }, (_, i) => {
            const top = level(Math.max(0, i - 0.45)),
                foot = level(i + 1);
            return { top, foot, inner: coneAt(top) * 0.4 + reach * 0.02, outer: coneAt(foot) * rand(0.92, 1.08) };
        });
    // The trunk, and the dark middle of each tier, a little short of its sprays.
    const wood = collect(),
        BARK = new Color('#4a3322'),
        DEEP = new Color('#0b2015'),
        ring = (y0: number, r0: number, y1: number, r1: number, c: Color) => {
            const N = 10;
            for (let i = 0; i <= N; i++) {
                const a = (i / N) * Math.PI * 2,
                    [x, z] = [Math.sin(a), Math.cos(a)];
                const p = wood.corner([x * r0, y0, z * r0], [x, 0.3, z], 0, 0, c);
                const q = wood.corner([x * r1, y1, z * r1], [x, 0.3, z], 0, 0, c);
                if (i < N) wood.quad(p, q, p + 2, q + 2);
            }
        };
    ring(hem * 1.6, reach * 0.07, -2, reach * 0.09, BARK);
    // (A bushy one's top few have only its stem: its boughs grow from that there; see the crown below.)
    const CROWN = bushy > 1 ? 4 : 0;
    tiers.forEach(({ top, foot, inner, outer }, i) => {
        if (i >= CROWN) ring(top, inner * 0.5, lerp(top, foot, 0.86), outer * 0.7, DEEP);
    });
    if (CROWN) ring(tall * 0.97, reach * 0.008, tiers[CROWN - 1].foot, reach * 0.045, BARK);

    // The sprays.
    const cards: { z: number; put: () => void }[] = [],
        needles = collect();
    const grow = ({ ox, oz, dx, dz, r, y, long, wide, droop, roll, tone }: Spray) => {
        // Three ribs across it, so it bows down and lifts a little at its tip.
        const c = [green(tone - 0.2), green(tone), green(tone + 0.16)];
        let was = -1;
        [0, 0.5, 1].forEach((f, j) => {
            const out = long * f * Math.cos(droop),
                down = long * (Math.sin(droop) * f + 0.1 * Math.sin(Math.PI * f)),
                mx = ox * r + dx * out,
                mz = oz * r + dz * out,
                my = y - down,
                // Across it: level, tipped by its roll; and facing us somewhat, or it would be seen edge on.
                [sx, sy, sz] = [dz * Math.cos(roll), Math.sin(roll) + 0.55 * ox, -dx * Math.cos(roll)],
                sl = (wide / 2) * (1 - 0.15 * f) * (1 / Math.hypot(sx, sy, sz));
            // (Lit as the round of the tree, not each on its own.)
            const nl = Math.hypot(ox, 0.75, oz),
                normal = [ox / nl, 0.75 / nl, oz / nl] as const,
                p = needles.corner([mx - sx * sl, my - sy * sl, mz - sz * sl], normal, f, 0, c[j]);
            needles.corner([mx + sx * sl, my + sy * sl, mz + sz * sl], normal, f, 1, c[j]);
            if (was >= 0) needles.quad(was, was + 1, p, p + 1);
            was = p;
        });
    };
    tiers.slice(CROWN).forEach(({ top, foot, inner, outer }) => {
        const n = Math.round((14 + 46 * (outer / reach)) * bushy ** 2);
        for (let i = 0; i < n; i++) {
            const v = 1 - rand(0, 1) ** 1.35,
                // (Evenly round it, a little out of step.)
                a = ((i + rand(-0.4, 0.4)) / n) * Math.PI * 2 * 3,
                [ox, oz] = [Math.sin(a), Math.cos(a)];
            // (Those round the back are never seen.)
            if (oz < -0.45) continue;
            const r = lerp(inner, outer, v ** 0.75) * rand(0.7, 0.84),
                y = lerp(top, foot, v),
                long = reach * (0.2 + 0.2 * (outer / reach)) * rand(0.8, 1.2),
                wide = long * 0.62 * bushy ** 0.5,
                // Out and down; those coming towards us splay to either side.
                splay = rand(-0.75, 0.75) * oz,
                droop = 0.38 + 0.28 * v + rand(-0.12, 0.12),
                [dx, dz] = [ox * Math.cos(splay) + oz * Math.sin(splay), oz * Math.cos(splay) - ox * Math.sin(splay)],
                roll = rand(-0.5, 0.5),
                tone =
                    0.12 +
                    0.36 * ((oz + 1) / 2) +
                    0.14 * (0.5 - 0.5 * ox) +
                    0.26 * v +
                    0.1 * (y / tall) +
                    rand(-0.1, 0.1);
            cards.push({ z: oz * r, put: () => grow({ ox, oz, dx, dz, r, y, long, wide, droop, roll, tone }) });
        }
    });
    // The crown: boughs growing out of the stem itself, all the way up it, each whorl hanging over the one below, shorter and
    // lifting more towards the tip.
    if (CROWN) {
        const from = tiers[CROWN - 1].foot,
            ROWS = 15;
        for (let row = 0; row < ROWS; row++) {
            const f = row / (ROWS - 1),
                y = lerp(from + tall * 0.03, tall * 0.965, f),
                n = Math.round(lerp(19, 9, f));
            for (let i = 0; i < n; i++) {
                const a = ((i + (row % 2) / 2 + rand(-0.2, 0.2)) / n) * Math.PI * 2,
                    [ox, oz] = [Math.sin(a), Math.cos(a)];
                if (oz < -0.45) continue;
                const long = (coneAt(y) * 1.2 + reach * 0.09) * rand(0.88, 1.1);
                cards.push({
                    // (Those higher up over those below.)
                    z: oz * long * 0.5 + f,
                    put: () =>
                        grow({
                            ox,
                            oz,
                            dx: ox,
                            dz: oz,
                            r: 0,
                            y,
                            long,
                            wide: long * 0.6,
                            // (Those towards us hang more, or we would see them end on.)
                            droop: lerp(0.5, 0.3, f) + 0.45 * Math.max(0, oz) ** 2 + rand(-0.08, 0.08),
                            roll: rand(-0.3, 0.3),
                            tone: 0.42 + 0.2 * oz - 0.07 * ox + 0.12 * f + rand(-0.1, 0.1),
                        }),
                });
            }
        }
    }
    // Its tip: a few straight up.
    [-0.16, 0.16, 0].forEach((lean, i) =>
        cards.push({
            z: reach + i,
            put() {
                const long = tall * 0.075,
                    [sx, sy] = [Math.cos(lean), -Math.sin(lean)],
                    corners = [0, 1].map((f) => {
                        const x = Math.sin(lean) * long * f,
                            y = tall * 0.94 + Math.cos(lean) * long * f,
                            half = long * 0.17 * (1 - 0.75 * f);
                        const p = needles.corner([x - sx * half, y - sy * half, 1], [0, 0.6, 0.8], f, 0, green(0.6));
                        needles.corner([x + sx * half, y + sy * half, 1], [0, 0.6, 0.8], f, 1, green(0.75));
                        return p;
                    });
                needles.quad(corners[0], corners[0] + 1, corners[1], corners[1] + 1);
            },
        }),
    );
    cards.sort((p, q) => p.z - q.z).forEach(({ put }) => put());
    return { wood: wood.done(), needles: needles.done() };
};
export type Conifer = ReturnType<typeof makeConifer>;

/** What they are made of, in a haze (its colour, and how thick: 0 to 1), and so opaque. */
export const coniferStuff = (haze: string, thick: number, opacity = 1) => {
    spray ??= canvasTex(256, 128, paintSpray);
    const o = {
        vertexColors: true,
        roughness: 1,
        envMapIntensity: 0.8,
        side: DoubleSide,
        opacity,
        transparent: true,
        emissive: new Color(haze).multiplyScalar(thick),
    } as const;
    return {
        wood: std(new Color(1, 1, 1).multiplyScalar(1 - thick), o),
        needles: std(new Color(1, 1, 1).multiplyScalar(1 - thick), { ...o, map: spray, alphaTest: 0.12 * opacity }),
    };
};

/** One, of that shape and stuff. */
export const conifer = (shape: Conifer, stuff: ReturnType<typeof coniferStuff>) => {
    const tree = new Group();
    tree.add(new Mesh(shape.wood, stuff.wood), new Mesh(shape.needles, stuff.needles));
    return tree;
};
