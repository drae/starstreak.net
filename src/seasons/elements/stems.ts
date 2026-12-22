// Flowers on stems, growing on the ground or out of the star: a stem grows up, its leaves unfurl, a bud swells at its tip and
// the flower opens out of it, all swaying in the breeze.
import { easeOut, pick, rand, smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';
import { drawHead, sizeOf } from './flowerheads.ts';
import type { FlowerKind, Head } from './flowerheads.ts';
import { randomPaint } from './spots.ts';
import type { Spot } from './spots.ts';

/** How a stem grows: where, when (seconds into the scene), how long and which way. */
interface Planted extends Omit<Head, 'spin' | 'ph'> {
    /** Its foot, on the ground (on the screen)… */
    at?: readonly [x: number, y: number];
    /** …or on the star. */
    on?: Spot;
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
}
export interface Stem extends Planted {
    ph: number;
    spin: number;
    /** Where its tip is now (null before it comes up), and how far its flower is open (0 to 1). */
    tip: [number, number] | null;
    open: number;
}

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
export const sortStems = (world: World) => state.get(world)!.sort((p, q) => p.at![1] - q.at![1]);

/** Places across the ground for flowers of these kinds, gap or more apart, down to near (a depth: see World.groundAt), the
 * furthest back first. */
export const scatter = ({ gx, grx, groundAt }: World, kinds: readonly FlowerKind[], gap: number, near: number) => {
    const xs: number[] = [];
    for (let tries = 0; xs.length < kinds.length && tries < 200; tries++) {
        const x = gx + grx * rand(-0.82, 0.82);
        if (!xs.some((o) => Math.abs(o - x) < gap)) xs.push(x);
    }
    return xs.map((x, i) => ({ x, y: groundAt(x, rand(-0.5, near)), kind: kinds[i] })).sort((p, q) => p.y - q.y);
};

const KINDS: FlowerKind[] = ['poppy', 'daisy', 'echinacea', 'rudbeckia', 'cornflower', 'rose', 'rose'];
/** Stems growing out of the star: from the level top edges of its pieces, and a few straight out of the paint. */
export const plantOnStar = (world: World) => {
    const { caps, painted } = world,
        spots: Spot[] = [];
    // Level edges first, then gentler slopes if there is room for more.
    const runs = caps
        .filter((c) => c.flat > 0.6 && !c.bare)
        .sort(() => Math.random() - 0.5)
        .concat(caps.filter((c) => c.flat <= 0.6 && c.flat > 0.4));
    for (const c of runs) {
        if (spots.length >= 10) break;
        for (let tries = 0; tries < 5; tries++) {
            const f = rand(0.2, 0.8),
                sx = c.a[0] + (c.b[0] - c.a[0]) * f,
                sy = c.a[1] + (c.b[1] - c.a[1]) * f;
            if (!painted(sx, sy + 6) || spots.some((o) => Math.hypot(o.sx - sx, o.sy - sy) < 56)) continue;
            spots.push({ sx, sy: sy + 2, k: c.k });
            break;
        }
    }
    // Then a few growing straight out of the paint.
    for (let i = 0; i < 30 && spots.length < 14; i++) {
        const sp = randomPaint(world, 56, spots);
        if (sp) spots.push(sp);
    }
    const kinds = [...KINDS].sort(() => Math.random() - 0.5);
    while (kinds.length < spots.length) kinds.push(pick(KINDS));
    spots.forEach((p, i) => {
        const kind = kinds[i];
        addStem(world, {
            on: p,
            kind,
            born: 0.4 + i * 0.4 + rand(0, 0.3),
            len: rand(30, 56),
            lean: rand(-0.2, 0.2),
            bend: rand(-1, 1),
            size: sizeOf(kind),
        });
    });
};

const drawStem = ({ fc: g, t, s, proj, ringAt }: World, st: Stem, wind: number) => {
    const age = t - st.born;
    if (age <= 0) {
        st.tip = null;
        return;
    }
    const grow = easeOut(age / 2.6),
        o = smooth((age - 2.3) / 1.8);
    st.open = o;
    const [bx, by] = st.at ? st.at : proj(st.on!.k, st.on!.sx, st.on!.sy, 22);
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
        wind * (0.3 + 0.08 * Math.sin(t * 7 + st.ph)) +
        (st.on ? ringAt(st.on.sx, st.on.sy) * 0.25 : 0);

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
    g.lineCap = 'round';
    g.strokeStyle = st.dry ? '#8b7a44' : '#3d6a25';
    g.lineWidth = st.kind === 'plume' ? 1.4 : st.at ? 2.8 : 2.4;
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo(cx, cy, tx, ty);
    g.stroke();
    g.strokeStyle = st.dry ? 'rgba(200,180,120,0.6)' : 'rgba(150,200,105,0.7)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(bx - 0.6, by);
    g.quadraticCurveTo(cx - 0.6, cy, tx - 0.6, ty);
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
    // Leaves unfurl as the stem passes them.
    [
        [0.22, 1],
        [0.42, -1],
        [0.6, 1],
    ].forEach(([u, side], i) => {
        if (
            (st.kind === 'cornflower' && i === 2) ||
            st.kind === 'plume' ||
            st.kind === 'crocus' ||
            st.kind === 'daffodil'
        )
            return;
        const lk = smooth((grow - u) / 0.35);
        if (lk <= 0) return;
        const [lx, ly] = Q(u * 0.98),
            len = st.len * s * (st.kind === 'daisy' ? 0.2 : 0.26) * lk * (1 - i * 0.12);
        g.save();
        g.translate(lx, ly);
        // (Not turned: they all reach out to the right.)
        const lg = g.createLinearGradient(0, -len * 0.2, 0, len * 0.2);
        if (st.dry) {
            lg.addColorStop(0, '#c07a3a');
            lg.addColorStop(1, '#7e4a22');
        } else {
            lg.addColorStop(0, '#6aa040');
            lg.addColorStop(1, '#3e6e26');
        }
        g.fillStyle = lg;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(len * 0.45, -len * (st.kind === 'poppy' ? 0.3 : 0.2) * side, len, -len * 0.08 * side);
        g.quadraticCurveTo(len * 0.5, len * 0.16 * side, 0, 0);
        g.fill();
        g.strokeStyle = 'rgba(40,80,25,0.5)';
        g.lineWidth = 0.5;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(len * 0.5, -len * 0.04 * side, len * 0.9, -len * 0.07 * side);
        g.stroke();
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
        }[st.kind]!;
        g.beginPath();
        g.ellipse(0, -sz * 0.3 * bud, sz * 0.08 * bud, sz * 0.12 * bud, 0, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
    }
    if (o > 0) {
        // Seen a little from below, so the head is a touch squashed.
        g.scale(1, 0.86);
        drawHead(g, st, o, sz);
    }
    g.restore();
};

/** The stems. wind: a strong breeze from the left (0 to 1) that lays them over, on top of the usual one. */
export const drawStems = (world: World, wind = 0) =>
    stemsOf(world).forEach((st) => world.onPiece(world.fc, st.on?.k ?? -1, () => drawStem(world, st, wind)));
