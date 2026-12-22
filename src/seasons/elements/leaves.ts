// Autumn's falling leaves: they catch on the star's edges and lie in the grass, until a gust tears them off.
import { easeOut, lerp, pick, rand, smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';

const COLOURS = ['#c2410c', '#d97706', '#b91c1c', '#ea580c', '#a16207'];

interface Leaf {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    rot: number;
    spin: number;
    ph: number;
    col: string;
    /** Whether it will catch on an edge, how much longer it rests where it lies, and whether that is the ground. */
    sticky: boolean;
    rest: number;
    ground?: boolean;
    /** Its place in the heap in the nook, if it is in it, and whether it has had its chance to be caught there in a gust. */
    heap?: number;
    missed?: boolean;
    /** How it came to rest, and when it last let go. */
    lie?: Lie;
    freed?: number;
    /** Whether it holds on through this gust, on the ground. */
    held?: boolean;
    /** The depth on the ground where it comes down. */
    land?: number;
    dead?: boolean;
}

/** An edge of a piece (k) of the star, from a to b. */
interface Edge {
    k: number;
    a: readonly [number, number];
    b: readonly [number, number];
}
/** A leaf coming to rest: since when, on which edge of the star (or the ground), and what it goes from and to: how far along
 * the edge it is (0 to 1; on the ground, where on the page) and how long it takes to get there, how far above the edge it lies,
 * and how it is turned (rot, ph). */
interface Lie {
    since: number;
    on: Edge | null;
    along: readonly [number, number];
    over: number;
    above: readonly [number, number];
    rot: readonly [number, number];
    ph: readonly [number, number];
}
// How long that takes (seconds).
const SETTLE = 1.1;

// The nook the wind blows them into (it comes from the left): the top of the left arm, along to the side of the top point.
const NOOK: Edge = { k: 4, a: [32.2, 227.3], b: [258.2, 227.3] },
    // That side, from the nook up.
    WALL = { k: 1, foot: [271, 227], top: [326, 58] } as const,
    // The places in its heap, filled in turn: how far out from the corner and how far up (pixels), and how it leans.
    HEAP = [
        [3, 0, -0.5],
        [17, 0, -0.15],
        [32, 0, 0],
        [9, 5, -0.45],
        [24, 5, -0.2],
        [47, 0, 0.05],
        [2, 11, -0.65],
        [16, 10, -0.3],
        [38, 5, 0],
        [7, 16, -0.5],
    ] as const;

// For each engine running it: its leaves.
const state = new WeakMap<World, { leaves: Leaf[] }>();

const leaf = ({ w, h }: World, anywhere: boolean, fromLeft = false): Leaf => ({
    x: fromLeft ? rand(-40, -10) : rand(-20, w),
    y: fromLeft ? rand(0, h * 0.8) : anywhere ? rand(-10, h) : rand(-40, -10),
    vx: rand(-6, 15),
    vy: rand(22, 38),
    r: rand(7, 11),
    rot: rand(0, 6.3),
    spin: rand(-2, 2),
    ph: rand(0, 6.3),
    col: pick(COLOURS),
    sticky: Math.random() < 0.85,
    rest: 0,
});

/** It has touched down: it lies flat, on whichever side is nearer, turning on over the way it was going. */
const touchDown = (p: Leaf, t: number, how: Pick<Lie, 'on' | 'along' | 'above' | 'over'>, lean?: number) => {
    const flat = Math.round((p.rot - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2;
    p.lie = {
        since: t,
        ...how,
        rot: [p.rot, flat + (lean === undefined ? rand(-0.45, 0.45) : lean + rand(-0.12, 0.12))],
        ph: [p.ph, Math.ceil((p.ph + 0.5) / Math.PI) * Math.PI],
    };
};
/** It goes into the heap, at this place in it, from f of the way along the nook and so far above it: shuffling along. */
const heapUp = (p: Leaf, t: number, s: number, place: number, f: number, above: number) => {
    const [out, up, lean] = HEAP[place],
        long = (NOOK.b[0] - NOOK.a[0]) * s,
        to = 1 - (out + rand(-2, 2)) / long;
    p.heap = place;
    touchDown(
        p,
        t,
        { on: NOOK, along: [f, to], over: SETTLE + (Math.abs(to - f) * long) / 32, above: [above, up] },
        lean,
    );
};
/** Moves it to where it lies now: easing into place, rocking a little, and wherever the star has gone since. */
const lieStill = (p: Leaf, { since, on, along, over, above, rot, ph }: Lie, { t, proj, groundAt }: World) => {
    const s = t - since,
        k = easeOut(s / SETTLE),
        // (A long way along, it goes by fits and starts.)
        u = Math.min(1, s / over),
        fits = Math.round(over - SETTLE),
        at = lerp(
            along[0],
            along[1],
            fits > 0 ? u - (0.85 * Math.sin(2 * Math.PI * fits * u)) / (2 * Math.PI * fits) : easeOut(u),
        );
    if (on) {
        const [x, y] = proj(on.k, lerp(on.a[0], on.b[0], at), lerp(on.a[1], on.b[1], at), 22);
        p.x = x;
        p.y = y - p.r * 0.45;
    } else {
        p.x = at;
        p.y = groundAt(at, p.land!);
    }
    p.y -= lerp(above[0], above[1], k);
    p.rot = lerp(rot[0], rot[1], k) + 0.2 * Math.sin(s * 8) * Math.exp(-s * 2.6);
    p.ph = lerp(ph[0], ph[1], k);
};
/** It lets go, from where it is. */
const letGo = (p: Leaf, t: number, vx: number, vy: number) => {
    p.rest = 0;
    p.ground = false;
    p.heap = undefined;
    p.lie = undefined;
    p.freed = t;
    p.vx = vx;
    p.vy = vy;
};

const leafAt = (fc: CanvasRenderingContext2D, p: Leaf) => {
    fc.save();
    fc.translate(p.x, p.y);
    fc.rotate(p.rot);
    fc.scale(Math.cos(p.ph), 1);
    fc.beginPath();
    fc.moveTo(0, -p.r);
    fc.bezierCurveTo(p.r * 0.7, -p.r * 0.5, p.r * 0.8, p.r * 0.3, 0, p.r);
    fc.bezierCurveTo(-p.r * 0.8, p.r * 0.3, -p.r * 0.7, -p.r * 0.5, 0, -p.r);
    fc.fillStyle = p.col;
    fc.fill();
    fc.strokeStyle = 'rgba(80,30,10,0.5)';
    fc.lineWidth = 1;
    fc.beginPath();
    fc.moveTo(0, -p.r * 0.8);
    fc.lineTo(0, p.r * 1.25);
    fc.stroke();
    fc.restore();
};

/** As the scene begins: a dozen already falling. */
export const startLeaves = (world: World) =>
    void state.set(world, { leaves: Array.from({ length: 12 }, () => leaf(world, true)) });
/** One that will come down on the left arm, as the breeze takes it. */
const overNook = (world: World): Leaf => ({
    ...leaf(world, false),
    x: world.X(rand(NOOK.a[0], NOOK.b[0] - 30)) - 35,
    sticky: true,
});

export const drawLeaves = (world: World) => {
    const { fc, w, h, s, t, dt, on, proj, onPiece, onGlass, X, Y, caps, gx, grx, groundAt } = world,
        st = state.get(world)!,
        gust = on('gust');
    // Leaves fall and catch on the ledges; a gust tears them off and blows more through.
    const target = 12 + 26 * gust,
        wind = 10 + 540 * gust;
    // (Those heaped in the nook aren't counted, or few would be left to fall.)
    const heap = st.leaves.filter((p) => p.heap !== undefined).sort((p, q) => p.heap! - q.heap!);
    for (let n = st.leaves.length - heap.length; n < target; n++)
        st.leaves.push(
            gust < 0.1 && heap.length < HEAP.length && Math.random() < 0.4
                ? overNook(world)
                : leaf(world, false, gust > 0.2 && Math.random() < 0.7),
        );
    // One gone from the heap: the last on it tumbles into the gap.
    const gap = heap.findIndex((p, i) => p.heap !== i),
        top = heap.at(-1);
    if (gap >= 0 && top?.lie && t - top.lie.since > top.lie.over) {
        const { along, above } = top.lie;
        heap.pop();
        heap.splice(gap, 0, top);
        heapUp(top, t, s, gap, along[1], above[1]);
    }
    const wall = [
        proj(WALL.k, WALL.foot[0], WALL.foot[1], 22),
        proj(WALL.k, WALL.top[0], WALL.top[1], 22),
        proj(NOOK.k, NOOK.b[0], NOOK.b[1], 22),
    ];
    // The ledges they can catch on, on the screen: those of pieces in their places, not off in one of the star's moves.
    const ledges =
        gust < 0.1
            ? caps
                  .filter((c) => c.flat > 0.35)
                  .map((c) => ({ c, a: proj(c.k, c.a[0], c.a[1], 22), b: proj(c.k, c.b[0], c.b[1], 22) }))
                  .filter(({ c, a, b }) =>
                      [
                          [c.a, a],
                          [c.b, b],
                      ].every(([p, q]) => Math.hypot(X(p[0]) - q[0], Y(p[1]) - q[1]) < 6),
                  )
            : [];
    st.leaves.forEach((p) => {
        if (p.rest > 0) {
            if (gust < 0.1) p.held = undefined;
            // (The heap is pressed into its corner.)
            const heaped = p.heap !== undefined;
            if (gust > 0.15 && (p.ground || heaped) && p.held === undefined)
                p.held = Math.random() < (heaped ? 0.85 : 0.65);
            if (gust > 0.15 && !p.held) {
                letGo(p, t - 1, wind * rand(0.5, 0.9), -rand(30, 90));
            } else {
                if (p.lie) lieStill(p, p.lie, world);
                p.rest -= dt;
                if (p.rest <= 0) {
                    if (p.ground) p.dead = true;
                    letGo(p, t, rand(12, 30), 4);
                    p.sticky = false;
                }
            }
        } else {
            p.vy = Math.min(p.vy + 14 * dt, 42) + Math.sin(t * 6 + p.ph) * 70 * gust * dt;
            p.vx += (wind - p.vx) * Math.min(1, dt * (gust > 0.05 ? 2.5 : 0.4));
            // (Just let go, it takes a moment to get going.)
            const going = p.freed === undefined ? 1 : smooth(t - p.freed);
            const was = p.x;
            p.x += (p.vx + Math.sin(t * 1.5 + p.ph) * 18) * going * dt;
            p.y += p.vy * dt;
            p.rot += (p.spin + gust * 8) * going * dt;
            p.ph += dt * (2.2 + gust * 6) * going;
            // Blown against the side of the top point, some are caught, and drop into the nook.
            const [foot, high, corner] = wall,
                side = foot[0] + ((p.y - foot[1]) / (high[1] - foot[1])) * (high[0] - foot[0]);
            if (gust > 0.1 && !p.missed && p.y < foot[1] && p.y > high[1] && was < side && p.x >= side) {
                p.missed = true;
                if (heap.length < HEAP.length && Math.random() < 0.6) {
                    p.rest = rand(70, 140);
                    p.held = true;
                    const long = (NOOK.b[0] - NOOK.a[0]) * s;
                    heapUp(p, t, s, heap.length, 1 + (side - corner[0]) / long, corner[1] - p.y - p.r * 0.45);
                    heap.push(p);
                }
            }
            if (p.rest <= 0 && p.sticky && gust < 0.1) {
                for (const { c, a, b } of ledges) {
                    if (p.x < Math.min(a[0], b[0]) || p.x > Math.max(a[0], b[0])) continue;
                    const f = (p.x - a[0]) / (b[0] - a[0] || 1),
                        ey = lerp(a[1], b[1], f);
                    if (p.y > ey - 5 && p.y < ey + 2) {
                        const above = ey - p.r * 0.45 - p.y;
                        if (c.k === NOOK.k && c.flat > 0.95 && heap.length < HEAP.length && Math.random() < 0.8) {
                            const [x0] = proj(NOOK.k, NOOK.a[0], NOOK.a[1], 22);
                            p.rest = rand(70, 140);
                            heapUp(p, t, s, heap.length, (p.x - x0) / (corner[0] - x0), above);
                            heap.push(p);
                            break;
                        }
                        p.rest = rand(14, 26);
                        // (It slides on a little, but not off the end.)
                        const slid = f + (p.vx * 0.3) / (b[0] - a[0] || 1);
                        touchDown(p, t, {
                            on: c,
                            along: [f, Math.max(Math.min(f, 0.06), Math.min(Math.max(f, 0.94), slid))],
                            over: SETTLE,
                            above: [above, 0],
                        });
                        break;
                    }
                }
            }
            if (p.rest <= 0 && gust < 0.1 && Math.abs(p.x - gx) < grx * 0.85) {
                if (p.land === undefined) p.land = rand(-0.5, 0.8);
                if (p.y >= groundAt(p.x, p.land)) {
                    p.rest = rand(25, 45);
                    p.ground = true;
                    touchDown(p, t, {
                        on: null,
                        along: [p.x, p.x + p.vx * 0.3],
                        over: SETTLE,
                        above: [groundAt(p.x, p.land) - p.y, 0],
                    });
                }
            }
            if (p.y > h + 30 || p.x > w + 40) p.dead = true;
        }
        if (p.dead) return;
        if (p.ground && p.rest > 0 && p.rest < 1.5) fc.globalAlpha = p.rest / 1.5;
        const k = p.lie?.on?.k;
        if (k === undefined) leafAt(fc, p);
        else
            onPiece(fc, k, () => {
                // It turns with its piece, and slips off as that tips right over.
                fc.save();
                fc.translate(p.x, p.y);
                const seen = onGlass(fc, k);
                fc.translate(-p.x, -p.y);
                if (seen > 0) leafAt(fc, p);
                fc.restore();
                if (seen < 1) {
                    letGo(p, t, rand(-15, 15), 10);
                    p.sticky = false;
                }
            });
        fc.globalAlpha = 1;
    });
    st.leaves = st.leaves.filter((p) => !p.dead);
};
