// Red rose bushes on the ground's patch, in a clump on the left of it and one on its own on the right. Each bush is a picture of its canes and
// leaves, swaying about its foot; its roses are pictures too, each nodding on its own.
import { clamp01, easeOut, lerp, pick, rand } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';

// The reds: [deep in it, its petals, their rims].
const REDS = [
    ['#4a0510', '#b3142a', '#e2454a'],
    ['#430410', '#a01026', '#d43a42'],
    ['#540814', '#c01c30', '#ee5a55'],
] as const;
const GREENS = ['#2c4a26', '#365a2b', '#426a31', '#54803a', '#23401f'];

/** A rose, 100 across, tipped from its side (0) to its face (1). */
const paintRose = (px: number, [deep, red, rim]: (typeof REDS)[number], tip: number) => {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(px);
    const g = c.getContext('2d')!;
    g.scale(px / 100, px / 100);
    g.translate(50, lerp(60, 51, tip));
    g.rotate(rand(-0.15, 0.15));
    const squash = lerp(0.62, 0.95, tip);
    // (What holds it, seen from the side.)
    if (tip < 0.7) {
        g.fillStyle = '#3c6230';
        [-0.9, -0.3, 0.3, 0.9].forEach((a) => {
            g.save();
            g.translate(0, 18);
            g.rotate(Math.PI + a);
            g.beginPath();
            g.ellipse(0, -9, 4, 14, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
        });
    }
    // Petals in rings, the outer ones first; each ring in sits higher, as in a cup.
    const RINGS = [
        [6, 44],
        [5, 37],
        [5, 29],
        [4, 21],
        [3, 14],
    ] as const;
    RINGS.forEach(([n, r], k) => {
        const lift = -k * lerp(5, 0.6, tip),
            from = rand(0, 6.3);
        // (From the back round to the front, so that the near ones stand before the far.)
        Array.from({ length: n }, (_, i) => from + (i / n) * Math.PI * 2 + rand(-0.12, 0.12))
            .sort((a, b) => Math.sin(a) - Math.sin(b))
            .forEach((a) => {
                g.save();
                g.translate(0, lift);
                g.scale(1, squash);
                g.rotate(a + Math.PI / 2);
                const wide = r * rand(0.62, 0.74),
                    gr = g.createRadialGradient(0, -r * 0.1, 0, 0, -r * 0.1, r * 0.95);
                gr.addColorStop(0, deep);
                gr.addColorStop(0.45, deep);
                gr.addColorStop(0.8, red);
                gr.addColorStop(1, rim);
                g.shadowColor = 'rgba(40,0,8,0.55)';
                g.shadowBlur = (4 * px) / 100;
                g.fillStyle = gr;
                g.beginPath();
                g.moveTo(0, 0);
                g.bezierCurveTo(-wide * 0.9, -r * 0.1, -wide * 1.15, -r * 0.85, -wide * 0.35, -r * 0.96);
                g.quadraticCurveTo(0, -r * rand(0.9, 1.06), wide * 0.35, -r * 0.96);
                g.bezierCurveTo(wide * 1.15, -r * 0.85, wide * 0.9, -r * 0.1, 0, 0);
                g.fill();
                g.restore();
            });
    });
    // Its heart, curled up tight.
    g.save();
    g.translate(0, -lerp(22, 3, tip));
    g.scale(1, squash);
    g.fillStyle = red;
    g.beginPath();
    g.arc(0, 0, 7.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = deep;
    g.lineWidth = 1.7;
    g.beginPath();
    for (let a = 0.6; a < 13; a += 0.25) g.lineTo(Math.cos(a) * a * 0.56, Math.sin(a) * a * 0.56);
    g.stroke();
    g.restore();
    // The low sun on its upper left, and shade below.
    g.setTransform(px / 100, 0, 0, px / 100, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    const light = g.createLinearGradient(22, 14, 74, 92);
    light.addColorStop(0, 'rgba(255,214,150,0.34)');
    light.addColorStop(0.4, 'rgba(255,200,140,0)');
    light.addColorStop(0.55, 'rgba(30,0,20,0)');
    light.addColorStop(1, 'rgba(30,0,20,0.42)');
    g.fillStyle = light;
    g.fillRect(0, 0, 100, 100);
    return c;
};

/** A bud, 100 across. */
const paintBud = (px: number, [deep, red, rim]: (typeof REDS)[number]) => {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(px);
    const g = c.getContext('2d')!;
    g.scale(px / 100, px / 100);
    const gr = g.createLinearGradient(34, 0, 66, 0);
    gr.addColorStop(0, rim);
    gr.addColorStop(0.45, red);
    gr.addColorStop(1, deep);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(50, 22);
    g.bezierCurveTo(66, 34, 68, 58, 50, 72);
    g.bezierCurveTo(32, 58, 34, 34, 50, 22);
    g.fill();
    g.fillStyle = '#3f6a30';
    [-0.55, 0, 0.55].forEach((a) => {
        g.save();
        g.translate(50, 74);
        g.rotate(a * 0.6);
        g.beginPath();
        g.ellipse(a * 14, -13, 4.5, 17, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
    });
    return c;
};

/** A bush's canes and leaves, w by h (CSS px), its foot at the bottom middle (but for SKIRT below that), and where its canes end (from there). */
interface Bush {
    c: HTMLCanvasElement;
    w: number;
    h: number;
    tips: { x: number; y: number }[];
}
// How far its shadow and the grass about it come below its foot (CSS px).
const SKIRT = 16;
const paintBush = (w: number, h: number, dpr: number): Bush => {
    const c = document.createElement('canvas');
    c.width = w * dpr;
    c.height = (h + SKIRT) * dpr;
    const g = c.getContext('2d')!,
        tips: Bush['tips'] = [],
        unit = h / 100;
    g.scale(dpr, dpr);
    g.translate(w / 2, h);
    // A leaf, lit along its upper half.
    const leaf = (x: number, y: number, a: number, l: number, shade: number) => {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.fillStyle = GREENS[shade];
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(l * 0.25, -l * 0.42, l * 0.75, -l * 0.34, l, 0);
        g.bezierCurveTo(l * 0.75, l * 0.34, l * 0.25, l * 0.42, 0, 0);
        g.fill();
        g.fillStyle = 'rgba(255,226,150,0.16)';
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(l * 0.25, -l * 0.42, l * 0.75, -l * 0.34, l, 0);
        g.fill();
        g.restore();
    };
    // Its shadow on the grass.
    g.save();
    g.scale(1, SKIRT / (w * 0.5));
    const under = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
    under.addColorStop(0, 'rgba(28,42,14,0.6)');
    under.addColorStop(0.6, 'rgba(28,42,14,0.36)');
    under.addColorStop(1, 'rgba(28,42,14,0)');
    g.fillStyle = under;
    g.fillRect(-w / 2, -w / 2, w, w);
    g.restore();
    // The dark inside of it, then the canes, arching out, with leaves along them.
    for (let i = 0; i < 70; i++) {
        const u = rand(-1, 1);
        leaf(u * w * 0.4, -rand(0.03, 0.62) * h * Math.sqrt(1 - u * u), rand(0, 6.3), rand(9, 14) * unit, pick([0, 4]));
    }
    const n = 9;
    for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n) * 2 - 1 + rand(-0.08, 0.08),
            x = u * w * 0.39,
            y = -h * (0.86 - 0.42 * u * u) * rand(0.72, 1),
            cx = x * 0.25,
            cy = y * 0.75;
        g.strokeStyle = '#48602f';
        g.lineWidth = 1.5 * unit;
        g.beginPath();
        g.moveTo(u * w * 0.1, 0);
        g.quadraticCurveTo(cx, cy, x, y);
        g.stroke();
        for (let k = 0.3; k < 0.98; k += 0.1) {
            const q = 1 - k,
                lx = q * q * u * w * 0.1 + 2 * q * k * cx + k * k * x,
                ly = 2 * q * k * cy + k * k * y,
                side = Math.round(k * 10) % 2 ? 0 : Math.PI;
            leaf(lx, ly, side + rand(-0.7, 0.5) * (side ? -1 : 1), rand(9, 14) * unit, pick([1, 2, 2, 3]));
        }
        tips.push({ x, y });
    }
    // Grass, standing up before its foot, round the front of it.
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
        const u = rand(-1, 1),
            x = u * w * 0.44,
            y = Math.sqrt(1 - u * u) * SKIRT * rand(0.2, 0.7),
            len = rand(7, 17) * (1 - 0.4 * u * u),
            tilt = rand(-4, 5);
        g.strokeStyle = pick(['#6b7c3e', '#808f4a', '#5a6d36', '#8f9a52']);
        g.lineWidth = rand(0.8, 1.5);
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + tilt * 0.2, y - len * 0.6, x + tilt, y - len);
        g.stroke();
    }
    return { c, w, h, tips };
};

/** One planted: its foot on the page, how big (times), whether it is turned about, and its roses. */
interface Planted {
    x: number;
    y: number;
    k: number;
    flip: 1 | -1;
    bush: Bush;
    ph: number;
    roses: { x: number; y: number; size: number; img: HTMLCanvasElement; ph: number; open: boolean }[];
}
interface Thicket {
    all: Planted[];
    /** Where its open roses are now (on the page). */
    tips: [x: number, y: number][];
}
// For each engine running it: its thicket.
const state = new WeakMap<World, Thicket>();

// Where they are: across the patch (-1 to 1), how deep on it (see World.groundAt), and how big (times). The last is the one on the right.
const BUSHES = [
    [-0.86, -0.05, 0.62],
    [-0.66, -0.35, 0.56],
    [-0.73, 0.4, 0.7],
    [-0.5, 0.12, 0.5],
    [-0.48, 0.68, 0.56],
    [-0.28, 0.6, 0.36],
    [0.86, 0.05, 0.64],
] as const;

/** As the scene begins: they are planted. */
export const plantRoses = (world: World) => {
    const { gx, grx, groundAt, dpr } = world,
        // (Smaller on a small patch.)
        small = 0.45 + (0.55 * grx) / 310,
        heads = REDS.flatMap((reds) => [0.1, 0.45, 0.75, 1].map((tip) => paintRose(46 * dpr, reds, tip))),
        buds = REDS.map((reds) => paintBud(34 * dpr, reds)),
        bushes = Array.from({ length: 5 }, () => paintBush(170, 120, dpr)),
        all: Planted[] = [];
    const plant = (x: number, y: number, k: number) => {
        const bush = pick(bushes);
        all.push({
            x,
            y,
            k,
            flip: pick([1, -1]),
            bush,
            ph: rand(0, 6.3),
            // (Seven of its nine canes flower, one of those still in bud: any of them, but never a bare bush.)
            roses: [...bush.tips]
                .sort(() => Math.random() - 0.5)
                .slice(0, 7)
                .map((tip, i) => {
                    const open = i > 0;
                    return {
                        ...tip,
                        open,
                        size: open ? rand(28, 40) : rand(22, 28),
                        img: pick(open ? heads : buds),
                        ph: rand(0, 6.3),
                    };
                })
                // (The lower ones are nearer.)
                .sort((p, q) => p.y - q.y),
        });
    };
    BUSHES.forEach(([u, depth, k]) => {
        const x = gx + grx * (u + rand(-0.02, 0.02));
        plant(x, groundAt(x, depth), k * small * rand(0.94, 1.06));
    });
    all.sort((p, q) => p.y - q.y);
    state.set(world, { all, tips: [] });
};

/** Where the open roses are now (on the page). */
export const rosesAt = (world: World): readonly [x: number, y: number][] => state.get(world)?.tips ?? [];

/** The roses, swaying. wind: a strong breeze (0 to 1), on top of the usual one. */
export const drawRoses = (world: World, wind: number) => {
    const { fc: g, t } = world,
        own = state.get(world)!;
    own.tips = [];
    own.all.forEach((p) => {
        const grow = easeOut(clamp01(t / 1.6)),
            k = p.k * (0.7 + 0.3 * grow),
            // (It leans over from its foot, more the higher up.)
            lean =
                (breeze(t, p.x) - 0.35) * 0.09 +
                Math.sin(t * 1.3 + p.ph) * 0.014 +
                wind * (0.13 + 0.035 * Math.sin(t * 6 + p.ph));
        g.save();
        g.translate(p.x, p.y);
        g.transform(k, 0, -lean * k, k, 0, 0);
        g.save();
        g.scale(p.flip, 1);
        g.drawImage(p.bush.c, -p.bush.w / 2, -p.bush.h, p.bush.w, p.bush.h + SKIRT);
        g.restore();
        p.roses.forEach((r) => {
            const x = r.x * p.flip,
                nod = Math.sin(t * 1.9 + r.ph) * 0.06 + lean * 1.6 + wind * 0.09 * Math.sin(t * 8 + r.ph),
                cos = Math.cos(nod),
                sin = Math.sin(nod);
            g.save();
            g.transform(cos, sin, -sin, cos, x, r.y);
            g.drawImage(r.img, -r.size / 2, -r.size * 0.62, r.size, r.size);
            g.restore();
            if (r.open) own.tips.push([p.x + (x - lean * r.y) * k, p.y + r.y * k]);
        });
        g.restore();
    });
};
