// Christmas presents in the snow: wrapped and tied; and as they are on Christmas Day, opened, the paper torn off them and lying about.
import {
    BackSide,
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    DoubleSide,
    Group,
    Mesh,
    PlaneGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import type { Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { smooth } from '../../lib/util.ts';
import { bake, canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import { snowShadow } from './snowprops.ts';

type Motif = 'stripes' | 'dots' | 'stars';
/** A present: its width, height and depth, its paper (colour, pattern, the pattern's colour), and its ribbon's colour. */
type Present = readonly [w: number, h: number, d: number, paper: string, motif: Motif, mark: string, ribbon: string];

// Wrapping paper.
const paperTex = (base: string, motif: Motif, col2: string) =>
    canvasTex(128, 128, (g, cw, ch) => {
        g.fillStyle = base;
        g.fillRect(0, 0, cw, ch);
        g.fillStyle = g.strokeStyle = col2;
        if (motif === 'stripes') {
            g.lineWidth = 9;
            for (let i = -cw; i < cw * 2; i += 30) {
                g.beginPath();
                g.moveTo(i, 0);
                g.lineTo(i + ch, ch);
                g.stroke();
            }
        }
        if (motif === 'dots')
            for (let y = 8; y < ch; y += 21)
                for (let x = (y / 21) % 2 ? 18 : 8; x < cw; x += 21) {
                    g.beginPath();
                    g.arc(x, y, 4.5, 0, Math.PI * 2);
                    g.fill();
                }
        if (motif === 'stars')
            for (let y = 16; y < ch; y += 32)
                for (let x = (y / 32) % 2 ? 32 : 16; x < cw; x += 32) {
                    g.beginPath();
                    for (let k = 0; k < 10; k++) {
                        const r = k % 2 ? 3.2 : 8,
                            a = (k / 10) * Math.PI * 2 - Math.PI / 2;
                        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
                    }
                    g.fill();
                }
    });

// A box with its edges rounded, darker towards its foot, where less light gets to it.
const softBox = (w: number, h: number, d: number, r: number) => {
    const geo = mergeVertices(new RoundedBoxGeometry(w, h, d, 2, r)),
        { position } = geo.attributes,
        shade = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
        const k = 0.5 + 0.5 * smooth(position.getY(i) / h + 0.5);
        // (Its shadows are blue, from the snow and the sky.)
        shade.set([k * 0.94, k * 0.97, Math.min(1, k * 1.06)], i * 3);
    }
    geo.setAttribute('color', new BufferAttribute(shade, 3));
    return geo;
};
// A little snow the wind has pushed up against something, highest along the middle and thinning away to nothing all round.
const nudge = (across: number, along: number, high: number) => {
    const geo = new PlaneGeometry(across, along, 18, 24).rotateX(-Math.PI / 2),
        { position } = geo.attributes,
        fade = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
        const u = (position.getX(i) / across) * 2,
            v = (position.getZ(i) / along) * 2,
            k = smooth(1 - Math.hypot(u, v * (1 + 0.12 * Math.sin(u * 5 + along))));
        position.setY(i, high * k);
        fade.set([1, 1, 1, Math.min(1, k * 4)], i * 4);
    }
    geo.setAttribute('color', new BufferAttribute(fade, 4));
    geo.computeVertexNormals();
    return geo;
};

// A box in its paper, tied both ways round with a ribbon, a bow with tails on top.
const makeTied = ([bw, bh, bd, base, motif, mark, ribbon]: Present) => {
    const grp = new Group();
    const tex = paperTex(base, motif, mark);
    tex.repeat.set(bw / 70, bh / 70);
    const body = new Mesh(softBox(bw, bh, bd, 2.2), std(0xffffff, { map: tex, roughness: 0.42, vertexColors: true }));
    body.position.y = bh / 2;
    const rw = Math.max(5, bw * 0.13),
        satin = { roughness: 0.28, metalness: 0.12 },
        ribMat = std(ribbon, { ...satin, side: DoubleSide }),
        bandMat = std(ribbon, { ...satin, vertexColors: true });
    const band1 = new Mesh(softBox(bw + 1.6, bh + 1.6, rw, 0.8), bandMat);
    const band2 = new Mesh(softBox(rw, bh + 1.6, bd + 1.6, 0.8), bandMat);
    band1.position.y = band2.position.y = bh / 2;
    // (Its loops are broad bands, not cords.)
    const bowR = rw * 1.5;
    const loopGeo = new TorusGeometry(bowR, rw * 0.15, 8, 28);
    [-1, 1].forEach((sd) => {
        const loop = new Mesh(loopGeo, ribMat);
        loop.scale.set(1.08, 0.72, 3.4);
        loop.position.set(sd * bowR * 1, bh + bowR * 0.66, 0);
        loop.rotation.set(0, sd * 0.4, sd * 0.42);
        const tail = new Mesh(new BoxGeometry(rw * 0.85, 0.9, bowR * 1.7), ribMat);
        tail.position.set(sd * rw * 0.6, bh + 1.6, bowR * 0.75 * sd);
        tail.rotation.y = sd * 0.5;
        grp.add(loop, tail);
    });
    const knot = new Mesh(new SphereGeometry(rw * 0.66, 16, 12), ribMat);
    knot.scale.z = 1.2;
    knot.position.y = bh + rw * 0.5;
    grp.add(body, band1, band2, knot);
    return grp;
};

// It stood in the snow: its shadow, and a little snow blown up against it.
const settle = (grp: Object3D, [bw, bh, bd]: Present) => {
    // (The wind, and the snow with it, is from the left.)
    const drift = new Mesh(
        nudge(bw * 0.3 + 16, bd * 1.35, 5 + bh * 0.09),
        std(0xe3eaf5, { roughness: 1, emissive: 0x20262f, vertexColors: true, transparent: true, depthWrite: false }),
    );
    drift.position.x = -bw / 2;
    const shadow = snowShadow(bw * 2.3, bd * 1.9);
    const whole = new Group();
    whole.add(bake(grp), shadow, drift);
    return { whole, shadow };
};

const TAU = Math.PI * 2;
/** A sheet from its places at (u, v), each 0 to 1. */
const sheet = (nu: number, nv: number, at: (u: number, v: number) => readonly [x: number, y: number, z: number]) => {
    const pos: number[] = [],
        uv: number[] = [],
        index: number[] = [];
    for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
            pos.push(...at(i / nu, j / nv));
            uv.push(i / nu, j / nv);
            if (i === nu || j === nv) continue;
            const q = j * (nu + 1) + i;
            index.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2);
        }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
};
/** A torn edge: how far in it is at a place along it (0 to 1), each tear its own (own). */
const torn = (at: number, own: number) => {
    const teeth = Math.abs(((at * 7.3 + own) % 1) - 0.5) * 2;
    return 0.45 * teeth + 0.3 * (0.5 + 0.5 * Math.sin(at * 11 + own * 5)) + 0.25 * Math.abs(Math.sin(at * 37 + own));
};

// One that has been opened. Either its lid is off, bow and all, and leaning on it (lid: which side), or its paper was torn off a plain
// brown box, what is left still round its foot, the flaps up. White tissue spills out of both.
const makeOpened = (present: Present, own: number, lid: -1 | 0 | 1) => {
    const [bw, bh, bd, base, motif, mark, ribbon] = present,
        grp = new Group(),
        T = 1.8,
        tex = paperTex(base, motif, mark),
        paper = { map: tex, roughness: 0.42 },
        card = std('#b98f62', { roughness: 0.95, side: DoubleSide }),
        put = (geo: BufferGeometry, x: number, y: number, z: number) => geo.translate(x, y, z);
    tex.repeat.set(bw / 70, bh / 70);
    const walls = mergeGeometries(
        [-1, 1].flatMap((sd) => [
            put(softBox(bw, bh, T, 0.7), 0, bh / 2, sd * (bd / 2 - T / 2)),
            put(softBox(T, bh, bd, 0.7), sd * (bw / 2 - T / 2), bh / 2, 0),
        ]),
    );
    grp.add(
        new Mesh(
            walls,
            std(lid ? 0xffffff : '#c39a6c', { ...(lid ? paper : { roughness: 0.95 }), vertexColors: true }),
        ),
    );
    // (Its inside, in shadow.)
    const inside = new Mesh(
        new BoxGeometry(bw - 2 * T, bh - 1, bd - 2 * T),
        std(lid ? '#a9a49c' : '#8a6844', { roughness: 1, side: BackSide }),
    );
    inside.position.y = bh / 2 - 0.4;
    grp.add(inside);
    // Tissue: standing up out of it in crumpled points.
    const tissue = new Mesh(
        sheet(40, 5, (u, v) => {
            const a = u * TAU,
                far = 0.2 + 0.8 * v,
                // (Out to the walls of a square box, not round.)
                sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)), 0.78),
                up = 0.5 + 0.5 * Math.sin(a * 5 + own) * Math.sin(a * 3 + own * 2.3);
            return [
                Math.cos(a) * far * sq * bw * 0.4,
                bh - 7 + v * (6 + 13 * up) + 1.6 * Math.sin(a * 13 + v * 5),
                Math.sin(a) * far * sq * bd * 0.4,
            ];
        }),
        std('#f7f8fb', { roughness: 0.9, side: DoubleSide, flatShading: true, emissive: 0x15181d }),
    );
    grp.add(tissue);
    if (lid) {
        const top = makeTied([bw + 4, 11, bd + 4, base, motif, mark, ribbon]),
            lean = new Group();
        // (Stood on its edge in the snow, against the box.)
        top.rotation.z = lid * -1.12;
        lean.add(top);
        lean.position.set(lid * (bw / 2 + bw * 0.27 + 7), bw * 0.42, 5);
        grp.add(lean);
    } else {
        [0, 1, 2, 3].forEach((i) => {
            const across = i % 2 ? bd : bw,
                off = i % 2 ? bw : bd,
                flap = new Mesh(new BoxGeometry(across - 3, off * 0.42, 1), card),
                hinge = new Group(),
                round = new Group();
            flap.position.y = off * 0.21;
            hinge.add(flap);
            hinge.position.set(0, bh - 0.5, off / 2 - 0.8);
            hinge.rotation.x = 0.75 + 0.55 * Math.abs(Math.sin(own + i * 1.9));
            round.rotation.y = (i * Math.PI) / 2;
            round.add(hinge);
            grp.add(round);
        });
        const left = new Mesh(
            sheet(64, 1, (u, v) => {
                // (Round the four sides, a little out from them.)
                const side = Math.floor(u * 4) % 4,
                    k = (u * 4) % 1,
                    [X, Z] = [bw / 2 + 1.1, bd / 2 + 1.1],
                    from = [
                        [-X, Z],
                        [X, Z],
                        [X, -Z],
                        [-X, -Z],
                    ],
                    [p, q] = [from[side], from[(side + 1) % 4]],
                    high = bh * (0.28 + 0.5 * torn(u, own)),
                    out = 1 + 0.05 * v * torn(u * 2, own + 3);
                return [(p[0] + (q[0] - p[0]) * k) * out, v * high, (p[1] + (q[1] - p[1]) * k) * out];
            }),
            std(0xffffff, { map: paperTex(base, motif, mark), roughness: 0.5, side: DoubleSide }),
        );
        // (The pattern goes on as printed, however high the tear.)
        const { position, uv } = left.geometry.attributes;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 2 * (bw + bd)) / 70, position.getY(i) / 70);
        grp.add(left);
    }
    return settle(grp, present);
};

// A ball of screwed-up wrapping paper.
const makeScrunched = ([, , , base, motif, mark]: Present, r: number, own: number) => {
    const geo = new SphereGeometry(r, 16, 12),
        { position } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
        const [x, y, z] = [position.getX(i) / r, position.getY(i) / r, position.getZ(i) / r],
            k =
                1 +
                0.17 * Math.sin(x * 5.1 + own) * Math.sin(y * 6.3 + own * 2) +
                0.15 * Math.sin(z * 7.7 + own * 3 + y * 3) +
                0.1 * Math.sin(x * 13 + z * 11 + own);
        position.setXYZ(i, x * r * k, y * r * k * 0.86, z * r * k);
    }
    const tex = paperTex(base, motif, mark);
    tex.repeat.set(2, 1);
    const ball = new Mesh(geo, std(0xffffff, { map: tex, roughness: 0.55, flatShading: true }));
    ball.position.y = r * 0.72;
    return ball;
};
// A torn-off piece, lying creased, one end curling up to show its white back.
const makeScrap = ([, , , base, motif, mark]: Present, long: number, own: number) => {
    const geo = sheet(20, 12, (u, v) => {
            const x = (u - 0.5) * long * (1 - 0.34 * torn(v, own) * Math.abs(u * 2 - 1)),
                z = (v - 0.5) * long * 0.62 * (1 - 0.4 * torn(u, own + 2) * Math.abs(v * 2 - 1)),
                curl = Math.max(0, u - 0.55) / 0.45,
                crease = 1.5 * Math.abs(Math.sin(u * 7 + v * 4 + own)) + 1.2 * Math.abs(Math.sin(v * 9 - u * 3 + own));
            return [x - curl ** 2 * long * 0.3, 1.2 + crease * (long / 60) + curl ** 1.5 * long * 0.34, z];
        }),
        tex = paperTex(base, motif, mark),
        both = new Group();
    tex.repeat.set(long / 70, long / 110);
    both.add(
        new Mesh(geo, std(0xffffff, { map: tex, roughness: 0.5, flatShading: true })),
        new Mesh(geo, std('#eef0f4', { roughness: 0.8, flatShading: true, side: BackSide })),
    );
    return both;
};
// A ribbon, off its box: lying in loose curls.
const makeCurl = (col: string, long: number) =>
    new Mesh(
        sheet(70, 1, (u, v) => {
            const a = u * TAU * 3.2,
                r = 6.5 - 3 * u;
            return [
                (u - 0.5) * long + (v - 0.5) * 5.5,
                r * (1 - Math.cos(a)) + 0.6,
                r * Math.sin(a) + 9 * Math.sin(u * 4),
            ];
        }),
        std(col, { roughness: 0.28, metalness: 0.12, side: DoubleSide }),
    );

// Which of those come open by their lids, and which side each lid leans (0: torn open).
const LIDS: readonly (-1 | 0 | 1)[] = [0, 1, 0, 1, 0, 1, 0];
// The paper and ribbon left lying among them and off to the right: which present's, and how big.
const LITTER: readonly [
    kind: 'ball' | 'scrap' | 'ribbon',
    x: number,
    depth: number,
    of: number,
    size: number,
    turn: number,
][] = [
    ['ball', 372, 0.75, 0, 21, 0.4],
    ['ball', 418, 0.35, 2, 17, 1.7],
    ['ball', 130, 1.12, 4, 16, 2.6],
    ['ball', 455, 0.92, 6, 13, 0.9],
    ['scrap', 330, 1.1, 0, 92, -0.3],
    ['scrap', 440, 0.62, 4, 80, 0.5],
    ['scrap', 205, 1.15, 2, 74, 2.7],
    ['ribbon', 390, 1.08, 0, 66, 0.25],
    ['ribbon', 262, 1.18, 4, 54, -0.4],
];

// Grouped on the left: a back row, a front row and one off to the side; one stacked on another.
const PRESENT_SET: [x: number, depth: number, present: Present, turn: number][] = [
    [20, 0.1, [58, 42, 50, '#b3202a', 'stripes', '#d94a4a', '#f2d06b'], 0.45],
    [105, 0.1, [50, 62, 50, '#1f6e43', 'stars', '#f2d06b', '#d63a3a'], -0.35],
    [185, 0.1, [44, 34, 44, '#d6a531', 'stripes', '#f5e0a0', '#1f6e43'], 0.2],
    [55, 0.8, [58, 40, 50, '#3a5fb0', 'dots', '#e9eef3', '#f0f0f0'], 0.6],
    [140, 0.8, [36, 48, 36, '#b3202a', 'stars', '#f6e7b0', '#e9eef3'], -0.15],
    [220, 0.8, [40, 30, 40, '#6b3fa0', 'dots', '#f2d06b', '#f2d06b'], 0.35],
    [268, 0.45, [30, 26, 30, '#c9ced6', 'stripes', '#eef1f5', '#b3202a'], -0.5],
];

/** Stands them there. s: how big a star pixel is on the page. */
export const standPresents = (stand: Stand, s: number, opened: boolean) => {
    const place = (
        whole: Object3D,
        shadow: Object3D,
        x: number,
        depth: number,
        turn: number,
        wide: number,
        under = wide,
    ) => {
        whole.rotation.y = turn;
        // (Its shadow always to the right of it and a little back, however it is turned.)
        const out = wide * 0.34;
        shadow.rotation.y = -turn;
        shadow.position.set(out * Math.cos(turn), 0, out * Math.sin(turn));
        stand(whole, x, { depth, shadow: under * s * 1.38, zk: 120 });
    };
    PRESENT_SET.forEach(([x, depth, present, turn], i) => {
        const { whole, shadow } = opened ? makeOpened(present, i * 1.7, LIDS[i]) : settle(makeTied(present), present);
        whole.scale.setScalar(1.8);
        place(whole, shadow, 150 + (x - 150) * 1.38, depth, turn, present[0]);
    });
    if (!opened) return;
    LITTER.forEach(([kind, x, depth, of, size, turn], i) => {
        const present = PRESENT_SET[of][2],
            thing =
                kind === 'ball'
                    ? makeScrunched(present, size, i * 2.1)
                    : kind === 'scrap'
                      ? makeScrap(present, size, i * 1.3)
                      : makeCurl(present[6], size),
            wide = kind === 'ball' ? size * 2 : size * 0.8,
            shadow = snowShadow(wide * 1.7, wide * (kind === 'ball' ? 1.1 : 0.8)),
            whole = new Group();
        whole.add(thing, shadow);
        place(whole, shadow, x, depth, turn, kind === 'ball' ? wide * 0.8 : 4, 0);
    });
};
