// Flowers on stems, growing on the ground: a stem grows up, its leaves unfurl, a bud swells at its tip and
// the flower opens out of it, all swaying in the breeze.
import { easeOut, rand, smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';
import { drawHead } from './flowerheads.ts';
import type { FlowerKind, Head } from './flowerheads.ts';

/** How a stem grows: where, when (seconds into the scene), how long and which way. */
interface Planted extends Omit<Head, 'spin' | 'ph'> {
    /** Its foot, on the ground (on the screen). */
    at: readonly [x: number, y: number];
    born: number;
    /** Its height, in star pixels, its lean (radians), and how it bends (-1 to 1). */
    len: number;
    lean: number;
    bend: number;
    /** How big its head is. */
    size: number;
    /** Dry and brown, its head drooping (radians). */
    dry?: boolean;
    droop?: number;
    /** Set if it is lit (by a sun up on the right), and how squarely its head faces us (0: side on, to 1). */
    faces?: number;
}
export interface Stem extends Planted {
    ph: number;
    spin: number;
    /** Where its tip is now (null before it comes up), and how far its flower is open (0 to 1). */
    tip: [number, number] | null;
    open: number;
}

// A lit flower's head, painted with its light and shade: afresh as it opens, then kept.
const painted = new WeakMap<Stem, { c: HTMLCanvasElement; o: number }>();
/** How far a lit head's picture reaches from the stem's tip. */
const reachOf = (st: Stem, sz: number) => sz * (st.kind === 'thistle' ? 1.6 : 1.15);
const litHead = (st: Stem, o: number, sz: number, dpr: number) => {
    let kept = painted.get(st);
    if (kept?.o === o) return kept.c;
    const c = kept?.c ?? document.createElement('canvas'),
        half = reachOf(st, sz);
    c.width = c.height = Math.ceil(half * 2 * dpr);
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    g.translate(half, half);
    g.save();
    g.scale(1, 0.5 + 0.46 * st.faces!);
    drawHead(g, st, o, sz);
    g.restore();
    g.globalCompositeOperation = 'source-atop';
    const light = g.createLinearGradient(sz * 0.55, -sz * 0.6, -sz * 0.5, sz * 0.6);
    light.addColorStop(0, 'rgba(255,240,190,0.4)');
    light.addColorStop(0.42, 'rgba(255,236,180,0)');
    light.addColorStop(0.56, 'rgba(40,10,60,0)');
    light.addColorStop(1, 'rgba(40,10,60,0.36)');
    g.fillStyle = light;
    g.fillRect(-half, -half, half * 2, half * 2);
    painted.set(st, (kept = { c, o }));
    return kept.c;
};

// For each engine running it: its stems.
const state = new WeakMap<World, Stem[]>();
/** The stems growing now. */
export const stemsOf = (world: World): readonly Stem[] => state.get(world) ?? [];
/** None growing: as a scene begins. */
export const clearStems = (world: World) => void state.set(world, []);

export const addStem = (world: World, stem: Planted) => {
    state.get(world)!.push({ ...stem, ph: rand(0, 6.3), spin: rand(0, 6.3), tip: null, open: 0 });
};
/** Puts the ones further back first, so nearer ones are drawn over them. */
export const sortStems = (world: World) => state.get(world)!.sort((p, q) => p.at[1] - q.at[1]);

/** A plant's leaves: how far up its stem each grows (0 to 1), how long they are (for the stem's length) and how wide (for their
 * own), how far out they reach (radians from the stem), and whether they are cut into lobes. */
interface Leafy {
    at: readonly number[];
    long: number;
    wide: number;
    out: number;
    lobes?: boolean;
}
const LEAFY: Leafy = { at: [0.2, 0.36, 0.53], long: 0.25, wide: 0.3, out: 0.85 },
    LEAVES: Partial<Record<FlowerKind, Leafy>> = {
        // (Mostly low down; the daisy's small, the cornflower's like grass.)
        poppy: { at: [0.08, 0.17, 0.32], long: 0.27, wide: 0.34, out: 0.95, lobes: true },
        daisy: { at: [0.05, 0.14, 0.34], long: 0.16, wide: 0.28, out: 0.9, lobes: true },
        cornflower: { at: [0.14, 0.3, 0.48], long: 0.27, wide: 0.1, out: 0.45 },
        rose: { at: [0.26, 0.42, 0.58], long: 0.2, wide: 0.5, out: 1 },
        thistle: { at: [0.12, 0.28, 0.46], long: 0.25, wide: 0.36, out: 0.85, lobes: true },
        // (The dandelion's are all at its foot.)
        clock: { at: [0, 0.01, 0.02, 0.03], long: 0.3, wide: 0.24, out: 1.05, lobes: true },
        plume: { at: [], long: 0, wide: 0, out: 0 },
        crocus: { at: [], long: 0, wide: 0, out: 0 },
        daffodil: { at: [], long: 0, wide: 0, out: 0 },
        // (Broad and upright, wrapped round its foot.)
        tulip: { at: [0.02, 0.05, 0.12], long: 0.62, wide: 0.19, out: 0.34 },
    };
/** A leaf, from its foot at 0, 0 out along x, its tip drooping a little. */
const drawLeaf = (g: CanvasRenderingContext2D, len: number, half: number, lobes: boolean) => {
    const droop = len * 0.12,
        N = lobes ? 9 : 10;
    // (Along one edge and back along the other: widest a third of the way, in and out if it is lobed.)
    const edge = (side: number, i: number) => {
        const u = i / N,
            w = Math.sin(Math.PI * u ** 0.75) * (lobes && i % 2 ? 0.5 : 1);
        g.lineTo(len * (u + (lobes && !(i % 2) && i < N - 1 ? 0.05 : 0)), side * half * w + droop * u * u);
    };
    g.beginPath();
    g.moveTo(0, 0);
    for (let i = 1; i <= N; i++) edge(-1, i);
    for (let i = N - 1; i > 0; i--) edge(1, i);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.5, 0, len * 0.88, droop * 0.77);
    g.stroke();
};

const drawStem = ({ fc: g, t, s, dpr }: World, st: Stem, wind: number) => {
    const age = t - st.born;
    if (age <= 0) {
        st.tip = null;
        return;
    }
    const grow = easeOut(age / 2.6),
        o = smooth((age - 2.3) / 1.8);
    st.open = o;
    const [bx, by] = st.at;
    const L = st.len * s * grow;
    // A breeze from the left that comes and goes, reaching the stems on the left a moment sooner.
    const bz = breeze(t, bx) * (st.dry ? 0.7 : 1),
        dr = st.droop || 0;
    const ang =
        st.lean +
        dr +
        bz * 0.22 -
        0.08 +
        Math.sin(t * 1.7 + st.ph) * 0.045 * (0.4 + bz) +
        Math.sin(t * 4.3 + st.ph * 3) * 0.018 * bz +
        wind * (0.3 + 0.08 * Math.sin(t * 7 + st.ph));

    const tx = bx + Math.sin(ang) * L,
        ty = by - Math.cos(ang) * L;
    const cx = bx + Math.sin((ang - dr) * 0.4 + dr * 0.25) * L * 0.5 + st.bend * L * 0.12,
        cy = by - L * 0.52;
    const Q = (u: number) => [
        (1 - u) * (1 - u) * bx + 2 * u * (1 - u) * cx + u * u * tx,
        (1 - u) * (1 - u) * by + 2 * u * (1 - u) * cy + u * u * ty,
    ];
    st.tip = [tx, ty];
    g.save();
    // The stem, narrowing towards the flower, and lit down one side.
    const thick = st.kind === 'plume' ? 0.7 : st.kind === 'thistle' ? 1.35 : 1.1;
    g.fillStyle = st.dry ? '#8b7a44' : '#4a7a2e';
    g.beginPath();
    g.moveTo(bx - thick, by);
    g.quadraticCurveTo(cx - thick * 0.8, cy, tx - thick * 0.55, ty);
    g.lineTo(tx + thick * 0.55, ty);
    g.quadraticCurveTo(cx + thick * 0.8, cy, bx + thick, by);
    g.fill();
    g.lineCap = 'round';
    g.strokeStyle = st.dry ? 'rgba(200,180,120,0.5)' : 'rgba(150,200,105,0.55)';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(bx - thick * 0.5, by);
    g.quadraticCurveTo(cx - thick * 0.4, cy, tx - thick * 0.3, ty);
    g.stroke();
    // Daffodils and crocuses: long strap leaves straight up from the ground beside the stem, not on it.
    if (st.kind === 'daffodil' || st.kind === 'crocus') {
        const LH = st.kind === 'daffodil' ? 0.7 : 1.15,
            LW = st.kind === 'daffodil' ? 2.6 : 1.6;
        [
            [-1, 0.9, 0.16],
            [1, 0.75, 0.24],
            [-1, 0.6, 0.34],
        ].forEach(([sd, hk, tilt], i) => {
            const lh = st.len * s * LH * hk * smooth(grow * 1.3 - i * 0.1),
                la = sd * tilt + bz * 0.18 + Math.sin(t * 1.9 + st.ph + i) * 0.03;
            if (lh <= 0) return;
            const lx = bx + Math.sin(la) * lh,
                ly = by - Math.cos(la) * lh,
                mx = bx + Math.sin(la * 0.5) * lh * 0.5 + sd * 2,
                my = by - lh * 0.55;
            g.fillStyle = i === 1 ? '#5c9a3c' : '#4a8a32';
            g.beginPath();
            g.moveTo(bx - LW, by);
            g.quadraticCurveTo(mx - LW, my, lx + sd * lh * 0.12, ly + lh * 0.02);
            g.quadraticCurveTo(mx + LW, my, bx + LW, by);
            g.fill();
            if (st.kind === 'crocus') {
                g.strokeStyle = 'rgba(235,245,220,0.7)';
                g.lineWidth = 0.5;
                g.beginPath();
                g.moveTo(bx, by);
                g.quadraticCurveTo(mx, my, lx + sd * lh * 0.1, ly + lh * 0.04);
                g.stroke();
            }
        });
    }
    // Leaves unfurl as the stem passes them, on one side and then the other.
    const leafy = LEAVES[st.kind] ?? LEAFY,
        first = st.ph > 3.14 ? 1 : -1;
    g.lineWidth = 0.5;
    g.strokeStyle = st.dry ? 'rgba(90,50,20,0.45)' : 'rgba(190,220,140,0.5)';
    leafy.at.forEach((u, i) => {
        const lk = smooth((grow - u) / 0.35);
        if (lk <= 0) return;
        const [lx, ly] = Q(u),
            side = i % 2 ? -first : first,
            // (No two quite alike, and each stirs a little.)
            own = Math.sin(st.ph * 7 + i * 2.6),
            len = st.len * s * leafy.long * lk * (1 - i * 0.1) * (1 + 0.14 * own),
            out = leafy.out * (0.45 + 0.55 * lk) + 0.16 * own + Math.sin(t * 1.6 + st.ph + i) * 0.04 * bz;
        g.save();
        g.translate(lx, ly);
        g.scale(side, 1);
        g.rotate(out - Math.PI / 2 + ang * 0.4 * side);
        g.fillStyle = st.dry ? (i % 2 ? '#8f5a2c' : '#a8682f') : i % 2 ? '#4c8230' : '#5b9439';
        drawLeaf(g, len, (len * leafy.wide) / 2, !!leafy.lobes);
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
        g.beginPath();
        g.ellipse(0, -sz * 0.18 * bud, sz * 0.17 * bud, sz * 0.26 * bud, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = {
            seedhead: '#6a4a20',
            bronze: '#c0662a',
            aster: '#a990d8',
            plume: '#d8c49a',
            poppy: '#c8281e',
            daisy: '#f4f4ec',
            cornflower: '#4a74d8',
            echinacea: '#d47ab4',
            rudbeckia: '#f2b01c',
            rose: st.red ? st.red[0] : '#d5486f',
            thistle: '#9452bc',
            clock: '#d8d4c0',
            daffodil: '#f6d64a',
            crocus: st.col,
            tulip: st.col,
        }[st.kind]!;
        g.beginPath();
        g.ellipse(0, -sz * 0.3 * bud, sz * 0.08 * bud, sz * 0.12 * bud, 0, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
    }
    if (o > 0 && st.faces !== undefined) {
        const half = reachOf(st, sz);
        g.drawImage(litHead(st, o, sz, dpr), -half, -half, half * 2, half * 2);
    } else if (o > 0) {
        // Seen a little from below, so the head is a touch squashed.
        g.scale(1, 0.86);
        drawHead(g, st, o, sz);
    }
    g.restore();
};

/** The stems. wind: a strong breeze from the left (0 to 1) that lays them over, on top of the usual one. */
export const drawStems = (world: World, wind = 0) => stemsOf(world).forEach((st) => drawStem(world, st, wind));
