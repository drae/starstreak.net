// Lavender, in rows, as in Provence.
import { pick, rand } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';

/** A tuft: its foot, its size and which one it is. */
interface Tuft {
    x: number;
    y: number;
    size: number;
    ph: number;
    img: HTMLCanvasElement;
}
// For each engine running it: its tufts, the furthest back first.
const state = new WeakMap<World, Tuft[]>();

const PURPLES = [
    ['#5b3f9c', '#7d5cc4', '#a68ae0'],
    ['#523a92', '#7452ba', '#9b7dda'],
    ['#6446a6', '#8a68cf', '#b49ae8'],
] as const;

/** A tuft of lavender: a dome of thin stalks, each with its spike of flowers. (Its foot is at the bottom middle.) */
const paintTuft = (px: number, [dark, mid, light]: (typeof PURPLES)[number]) => {
    const c = document.createElement('canvas');
    c.width = Math.ceil(px * 1.3);
    c.height = Math.ceil(px);
    const g = c.getContext('2d')!;
    g.scale(px / 100, px / 100);
    g.translate(65, 98);
    g.lineCap = 'round';
    // Leaves at its foot, grey-green.
    g.fillStyle = '#6f8466';
    g.beginPath();
    g.ellipse(0, -14, 34, 17, 0, 0, Math.PI * 2);
    g.fill();
    const stalks = Array.from({ length: 58 }, (_, i) => ({ a: rand(-0.92, 0.92), l: rand(56, 92), col: i }));
    // (The shorter, nearer ones last.)
    stalks.sort((p, q) => q.l - p.l);
    stalks.forEach(({ a, l, col }) => {
        const long = l * (1 - 0.2 * Math.abs(a)),
            tx = Math.sin(a) * long * 0.78,
            ty = -Math.cos(a) * long;
        g.strokeStyle = '#7f9468';
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(tx * 0.3, -8);
        g.quadraticCurveTo(tx * 0.6, ty * 0.6, tx, ty);
        g.stroke();
        const shade = [dark, mid, mid, light][col % 4],
            dx = Math.sin(a) * 4.2,
            dy = -Math.cos(a) * 4.2;
        g.fillStyle = shade;
        for (let k = 0; k < 6; k++) {
            g.beginPath();
            g.ellipse(tx - dx * k, ty - dy * k, 1.3 + 0.32 * Math.min(k, 4), 2.6, a, 0, Math.PI * 2);
            g.fill();
        }
    });
    return c;
};

/** As the scene begins: it is planted, in rows that all run from one spot far off behind the star, over the ground's patch. */
export const plantLavender = (world: World) => {
    const { gx, gy, grx, gry, dpr } = world,
        imgs = PURPLES.flatMap((p) => [0, 1].map(() => paintTuft(40 * dpr, p))),
        tufts: Tuft[] = [],
        // How far down the patch (0 to 1), from that spot; and how far apart the rows are at the front of it.
        FAR = 0.42,
        GAP = 78,
        across = Math.ceil((grx / GAP) * ((1 + FAR) / FAR));
    for (let i = -across; i < across; i++) {
        // Along each row, each tuft up against the next, however the row slants.
        const row: Tuft[] = [];
        for (let d = 0.06; d < 0.95;) {
            const k = (d + FAR) / (1 + FAR),
                x = gx + (i + 0.5) * GAP * k,
                r = Math.hypot((x - gx) / grx, d * 2 - 1),
                // (Smaller towards the edge of the patch, but no smaller beyond it: with no size there'd be no step to the
                // next, and no end to the row.)
                size = 38 * k * (1 - 0.4 * Math.min(1, r) ** 2);
            if (r <= 0.92)
                row.push({
                    x: x + rand(-1, 1),
                    y: gy + (d * 2 - 1) * gry + 4,
                    size: size * rand(0.92, 1.08),
                    ph: rand(0, 6.3),
                    img: pick(imgs),
                });
            d += (size * 0.5) / Math.hypot(((i + 0.5) * GAP) / (1 + FAR), gry * 2);
        }
        // (No odd one or two on their own at the sides.)
        if (row.length > 4) tufts.push(...row);
    }
    state.set(
        world,
        tufts.sort((a, b) => a.y - b.y),
    );
};

/** How far it bends (sideways, for its height) at a point of the field: over and back with the breeze, more as each gust rolls
 * through from the left, and always stirring. */
const bend = (t: number, x: number, y: number, ph: number) => {
    const blow = breeze(t, x),
        // (The gusts' fronts slant across the rows, and come unevenly.)
        front = t * 1.5 - x * 0.011 - y * 0.018,
        roll = Math.max(0, Math.sin(front + 0.8 * Math.sin(front * 0.37))) ** 2;
    return 0.42 * (blow - 0.35) + 0.34 * roll * (0.35 + blow) + 0.05 * (0.5 + blow) * Math.sin(t * 3.1 + ph);
};

/** The lavender, behind the star, swaying in the breeze. */
export const drawLavender = (world: World) => {
    const { bc: g, t } = world;
    state.get(world)!.forEach(({ x, y, size, ph, img }) => {
        g.save();
        // (Its foot stays where it is.)
        g.transform(1, 0, -bend(t, x, y, ph), 1, x, y);
        g.drawImage(img, -size * 0.65, -size, size * 1.3, size);
        g.restore();
    });
};
