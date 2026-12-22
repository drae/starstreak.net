// Sunflowers, close together on the ground's patch.
import { pick, rand } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';

// Their yellows: [the back petals, the front ones, near the middle].
const YELLOWS = [
    ['#e79a10', '#fcc41c', '#f0a012'],
    ['#eba416', '#ffd02c', '#f3aa18'],
    ['#df9210', '#f8ba18', '#e9980f'],
] as const;
/** A sunflower's head, tipped so far up from facing us (0 to 1). */
const paintHead = (px: number, [back, front, inner]: (typeof YELLOWS)[number], tip: number) => {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(px);
    const g = c.getContext('2d')!;
    g.scale(px / 100, px / 100);
    g.translate(50, 50);
    g.rotate(rand(-0.2, 0.2));
    g.scale(1, 1 - 0.3 * tip);
    const ring = (n: number, long: number, wide: number, col: string, turn: number) => {
        for (let i = 0; i < n; i++) {
            const l = long * rand(0.9, 1.06),
                gr = g.createLinearGradient(0, -18, 0, -l);
            gr.addColorStop(0, inner);
            gr.addColorStop(0.5, col);
            gr.addColorStop(1, col);
            g.save();
            g.rotate(((i + turn) / n) * Math.PI * 2 + rand(-0.06, 0.06));
            g.fillStyle = gr;
            g.beginPath();
            g.moveTo(-3, -14);
            g.bezierCurveTo(-wide, -24, -wide * 0.9, -l * 0.8, rand(-1.5, 1.5), -l);
            g.bezierCurveTo(wide * 0.9, -l * 0.8, wide, -24, 3, -14);
            g.fill();
            g.strokeStyle = 'rgba(150,80,0,0.28)';
            g.lineWidth = 0.7;
            g.stroke();
            g.restore();
        }
    };
    ring(17, 48, 7.5, back, 0.5);
    ring(17, 44, 7, front, 0);
    // Its middle: dark, ringed with florets, greener at the heart.
    const mid = g.createRadialGradient(0, 0, 0, 0, 0, 21);
    mid.addColorStop(0, '#5c4a1c');
    mid.addColorStop(0.35, '#4a2c10');
    mid.addColorStop(0.75, '#341c0b');
    mid.addColorStop(1, '#6e3f10');
    g.fillStyle = mid;
    g.beginPath();
    g.arc(0, 0, 21, 0, Math.PI * 2);
    g.fill();
    // (Its seeds, in their spirals.)
    for (let i = 4; i < 130; i++) {
        const a = i * 2.39996,
            r = 1.78 * Math.sqrt(i);
        g.fillStyle = i > 92 ? 'rgba(226,150,34,0.75)' : 'rgba(150,100,44,0.4)';
        g.beginPath();
        g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.85, 0, Math.PI * 2);
        g.fill();
    }
    return c;
};

/** One: its foot, how wide its flower is, its stem's height, lean and bend, and which flower. */
interface Sunflower {
    x: number;
    y: number;
    size: number;
    len: number;
    lean: number;
    bend: number;
    ph: number;
    head: HTMLCanvasElement;
}
// For each engine running it: them all, the furthest back first.
const state = new WeakMap<World, Sunflower[]>();

/** As the scene begins: they are planted, in rows over the ground's patch. */
export const plantSunflowers = (world: World) => {
    const { gx, gy, grx, gry, dpr } = world,
        heads = YELLOWS.flatMap((ys) => [0, 0.35, 0.7].map((tip) => paintHead(56 * dpr, ys, tip))),
        all: Sunflower[] = [];
    for (let v = -0.8; v < 0.75; v += 0.17) {
        const wide = 27 + 13 * v;
        for (let x = gx - grx + rand(0, wide); x < gx + grx; x += wide * rand(0.85, 1.35)) {
            const u = (x - gx) / grx,
                r = Math.hypot(u, v);
            if (r > 0.9) continue;
            // (Smaller towards the edge of the patch.)
            const size = wide * 1.12 * (1 - 0.35 * r * r) * rand(0.85, 1.12);
            all.push({
                x,
                y: gy + (v + rand(-0.05, 0.05)) * gry,
                size,
                len: size * rand(1.5, 2.3),
                lean: rand(-0.12, 0.12),
                bend: rand(-1, 1),
                ph: rand(0, 6.3),
                head: pick(heads),
            });
        }
    }
    state.set(
        world,
        all.sort((a, b) => a.y - b.y),
    );
};

/** Those at the back of the ground (behind the star) or the front; as a breeze (the event
 * rolling) blows, waves of it go across from the left. */
export const drawSunflowers = (world: World, front: boolean) => {
    const { t, gy, grx, on } = world,
        g = front ? world.fc : world.bc,
        blow = on('rolling'),
        row = state.get(world)!.filter((p) => p.y > gy === front);
    g.save();
    g.lineCap = 'round';
    row.forEach((p) => {
        const wave = 0.5 + 0.5 * Math.sin(((p.x + p.y) / (grx * 1.3) - t * 0.42) * Math.PI * 2),
            wind = breeze(t, p.x) - 0.4 + blow * (0.15 + 1.9 * wave ** 3),
            a = p.lean + wind * 0.22 + Math.sin(t * 1.1 + p.ph) * 0.035,
            tx = p.x + Math.sin(a) * p.len,
            ty = p.y - Math.cos(a) * p.len;
        g.strokeStyle = '#56762c';
        g.lineWidth = 0.7 + p.size * 0.05;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.quadraticCurveTo(p.x + p.bend * p.len * 0.1, p.y - p.len * 0.55, tx, ty);
        g.stroke();
        // Two broad leaves, either side, drooping at their ends.
        g.fillStyle = '#66882f';
        g.beginPath();
        [-1, 1].forEach((side) => {
            const up = side * p.bend > 0 ? 0.3 : 0.5,
                x = p.x + (tx - p.x) * up * up + p.bend * p.len * 0.05,
                y = p.y - p.len * up,
                l = p.size * 0.6 * side,
                d = p.size * 0.28;
            g.moveTo(x, y);
            g.bezierCurveTo(x + l * 0.3, y - d * 1.1, x + l * 0.9, y - d * 0.8, x + l, y + d * 0.35);
            g.bezierCurveTo(x + l * 0.7, y + d * 0.5, x + l * 0.25, y + d * 0.5, x, y);
        });
        g.fill();
        g.save();
        g.translate(tx, ty);
        g.rotate(a * 1.4);
        g.drawImage(p.head, -p.size / 2, -p.size / 2, p.size, p.size);
        g.restore();
    });
    g.restore();
};
