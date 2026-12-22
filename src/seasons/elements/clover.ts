// Shamrocks in patches in the grass.
import { clamp01, easeOutBack, pick, rand } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';
import { cloverHead, cloverLeaves } from './flowerheads.ts';

/** A patch: where its middle is across the ground (-1 to 1) and how deep on it (see World.groundAt), how far it spreads each way
 * (the same), and how many there are in it. */
export type Patch = readonly [u: number, depth: number, wide: number, deep: number, n: number];
/** Leaf and deeper. */
const GREENS = [
    ['#52c95a', '#1f7a32'],
    ['#66d46a', '#2a8a3a'],
    ['#45bb50', '#18682a'],
    ['#3aa548', '#125a24'],
] as const;

interface Clover {
    x: number;
    y: number;
    size: number;
    /** How far it stands up (at size 1), and how it is turned. */
    up: number;
    spin: number;
    col: string;
    mid: string;
    born: number;
}
// For each engine running it: its shamrocks, and the shade under each patch.
const state = new WeakMap<World, { clover: Clover[]; shade: [x: number, y: number, w: number, h: number][] }>();

/** As the scene begins. */
export const plantClover = (world: World, patches: readonly Patch[]) => {
    const { gx, grx, groundAt } = world,
        clover: Clover[] = [];
    patches.forEach(([u, depth, wide, deep, n]) => {
        for (let i = 0; i < n; i++) {
            // (Thickest in the middle, a golden angle apart.)
            const r = ((i + 0.5) / n) ** 0.6,
                a = i * 2.39996 + u * 9,
                x = gx + grx * (u + wide * r * Math.cos(a) + rand(-0.012, 0.012)),
                [col, mid] = pick(GREENS);
            clover.push({
                x,
                y: groundAt(x, depth + deep * r * Math.sin(a)),
                size: rand(0.62, 1) * (1.12 - 0.3 * r),
                up: rand(8, 15) * (1.25 - 0.5 * r),
                spin: rand(-0.5, 0.5),
                col,
                mid,
                born: 0.3 + Math.abs(u) * 0.8 + r * 1.2 + rand(0, 0.3),
            });
        }
    });
    state.set(world, {
        clover: clover.sort((p, q) => p.y - q.y),
        shade: patches.map(([u, depth, wide, deep]) => {
            const x = gx + grx * u,
                y = groundAt(x, depth);
            return [x, y, grx * wide * 1.35, Math.max(5, (groundAt(x, depth + deep) - y) * 1.5)];
        }),
    });
};

export const drawClover = (world: World) => {
    const { fc: g, s, t } = world,
        { clover, shade } = state.get(world)!,
        come = clamp01(t / 2);
    shade.forEach(([x, y, w, h]) => {
        g.save();
        g.translate(x, y);
        g.scale(w, h);
        const under = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        under.addColorStop(0, `rgba(24,72,20,${0.32 * come})`);
        under.addColorStop(0.6, `rgba(24,72,20,${0.17 * come})`);
        under.addColorStop(1, 'rgba(24,72,20,0)');
        g.fillStyle = under;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
    });
    clover.forEach(({ x, y, size, up, spin, col, mid, born }) => {
        const o = easeOutBack(clamp01((t - born) / 1.2));
        if (o <= 0) return;
        g.save();
        g.translate(x, y);
        g.rotate(Math.sin(t * 1.2 + spin * 9) * 0.05 + (breeze(t, x) - 0.35) * 0.16);
        g.scale(s * size * 2.1, s * size * 2.1);
        g.strokeStyle = mid;
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(spin * 5, -up * 0.5 * o, 0, -up * o);
        g.stroke();
        // (Seen from in front and above.)
        g.translate(0, -up * o);
        g.scale(1, 0.8);
        g.rotate(spin + Math.sin(t * 1.1 + spin * 7) * 0.05);
        if (o === 1) cloverHead(g, col, mid, 11);
        else cloverLeaves(g, col, mid, 11 * o);
        g.restore();
    });
};
