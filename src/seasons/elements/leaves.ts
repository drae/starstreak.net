// Autumn's falling leaves: they catch on the star's edges and lie in the grass, until a gust tears them off.
import { pick, rand } from '../../lib/util.ts';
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
    /** Whether it holds on through this gust, on the ground. */
    held?: boolean;
    /** The depth on the ground where it comes down. */
    land?: number;
    dead?: boolean;
}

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

export const drawLeaves = (world: World) => {
    const { fc, w, h, t, dt, on, proj, caps, gx, grx, groundAt } = world,
        st = state.get(world)!,
        gust = on('gust');
    // Leaves fall and catch on the ledges; a gust tears them off and blows more through.
    const target = 12 + 26 * gust,
        wind = 10 + 540 * gust;
    while (st.leaves.length < target) st.leaves.push(leaf(world, false, gust > 0.2 && Math.random() < 0.7));
    const segs =
        gust < 0.1
            ? caps
                  .filter((c) => c.flat > 0.35)
                  .map((c) => [...proj(c.k, c.a[0], c.a[1], 22), ...proj(c.k, c.b[0], c.b[1], 22)])
            : [];
    st.leaves.forEach((p) => {
        if (p.rest > 0) {
            if (gust < 0.1) p.held = undefined;
            if (gust > 0.15 && p.ground && p.held === undefined) p.held = Math.random() < 0.65;
            if (gust > 0.15 && !p.held) {
                p.rest = 0;
                p.ground = false;
                p.vx = wind * rand(0.5, 0.9);
                p.vy = -rand(30, 90);
            } else {
                p.rest -= dt;
                if (p.rest <= 0) {
                    if (p.ground) p.dead = true;
                    p.vx = rand(30, 60);
                    p.vy = 10;
                    p.sticky = false;
                }
            }
        } else {
            p.vy = Math.min(p.vy + 14 * dt, 42) + Math.sin(t * 6 + p.ph) * 70 * gust * dt;
            p.vx += (wind - p.vx) * Math.min(1, dt * (gust > 0.05 ? 2.5 : 0.4));
            p.x += (p.vx + Math.sin(t * 1.5 + p.ph) * 18) * dt;
            p.y += p.vy * dt;
            p.rot += (p.spin + gust * 8) * dt;
            p.ph += dt * (2.2 + gust * 6);
            if (p.sticky && gust < 0.1) {
                for (const [ax, ay, bx2, by2] of segs) {
                    const lo = Math.min(ax, bx2),
                        hi = Math.max(ax, bx2);
                    if (p.x < lo || p.x > hi) continue;
                    const ey = ay + ((p.x - ax) / (bx2 - ax || 1)) * (by2 - ay);
                    if (p.y > ey - 5 && p.y < ey + 2) {
                        p.y = ey - p.r * 0.45;
                        p.rest = rand(14, 26);
                        p.rot = rand(-0.5, 0.5) + Math.PI / 2;
                        p.ph = 0;
                        break;
                    }
                }
            }
            if (gust < 0.1 && Math.abs(p.x - gx) < grx * 0.85) {
                if (p.land === undefined) p.land = rand(-0.5, 0.8);
                if (p.y >= groundAt(p.x, p.land)) {
                    p.y = groundAt(p.x, p.land);
                    p.rest = rand(25, 45);
                    p.ground = true;
                    p.rot = rand(-0.6, 0.6) + Math.PI / 2;
                    p.ph = 0;
                }
            }
            if (p.y > h + 30 || p.x > w + 40) p.dead = true;
        }
        if (p.ground && p.rest > 0 && p.rest < 1.5) fc.globalAlpha = p.rest / 1.5;
        leafAt(fc, p);
        fc.globalAlpha = 1;
    });
    st.leaves = st.leaves.filter((p) => !p.dead);
};
