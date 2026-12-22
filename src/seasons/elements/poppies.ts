// A field of poppies, right across the page: far off they are only flecks of red in the mist, painted once with the field
// itself; nearer, each stands on its own stem and sways. And poppy petals, drifting down.
import { easeOut, lerp, pick, rand, smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';

/** A poppy near enough to sway: its foot, how wide its flower is, its stem's height, lean and bend, and which flower. */
interface Poppy {
    x: number;
    y: number;
    size: number;
    len: number;
    lean: number;
    bend: number;
    ph: number;
    head: HTMLCanvasElement;
}
/** A petal: where it comes to rest (a spot on the star, or on the field), how long it falls, how it sways and turns. */
interface Petal {
    born: number;
    falls: number;
    to: { k: number; sx: number; sy: number } | { x: number; y: number };
    across: number;
    sway: number;
    ph: number;
    size: number;
    turn: number;
    col: string;
}
interface Field {
    /** The field, painted, and where on the page its far edge is. */
    c: HTMLCanvasElement;
    top: number;
    /** The mist along that, twice over so that it can drift round. */
    mist: HTMLCanvasElement;
    poppies: Poppy[];
    petals: Petal[];
    next: number;
}
// For each engine running it: its field.
const state = new WeakMap<World, Field>();

// A poppy's reds: [the far petals, the near ones, their rims].
const REDS = [
    ['#8c1a1a', '#b92822', '#cf4534'],
    ['#84181b', '#ad2320', '#c53c30'],
    ['#961d1a', '#c43026', '#d85240'],
] as const;
const PETALS = ['#b0281f', '#9f211d', '#bf3a2b'];
const GREENS = ['#5d6e48', '#6b7b52', '#4f6040', '#7c8759'];
// How big a flower is, so far down the page from the field's far edge (CSS px), and from what size they sway.
const sizeAt = (down: number) => Math.min(36, 1.2 + down * 0.105 + down * down * 0.00035),
    SWAYS = 6.5;

/** A poppy's flower: four papery petals, the far one and the two at the sides behind the near one, round a black heart.
 * tip: how far it is tipped towards us, from side on (0) to its face (1). Its stem joins at the bottom middle. */
const paintHead = (px: number, [far, near, rim]: (typeof REDS)[number], tip: number) => {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(px);
    const g = c.getContext('2d')!;
    g.scale(px / 100, px / 100);
    // (The heart of it, and how much its far and near petals are foreshortened: side on, the near one stands up before it.)
    const hx = 50,
        hy = lerp(62, 52, tip);
    g.translate(hx, hy);
    g.rotate(rand(-0.14, 0.14));
    // A petal out from the heart that way (radians, 0: up), so long and so wide, its rim a little crumpled.
    const petal = (way: number, long: number, wide: number, squash: number, from: string, mid: string, to: string) => {
        g.save();
        g.scale(1, squash);
        g.rotate(way);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, long);
        gr.addColorStop(0, from);
        gr.addColorStop(0.42, mid);
        gr.addColorStop(1, to);
        g.fillStyle = gr;
        const j = () => rand(-2.2, 2.2);
        g.beginPath();
        g.moveTo(0, 6);
        g.bezierCurveTo(-wide * 0.55, 0, -wide * 1.08, -long * 0.42, -wide * 0.86, -long * 0.76 + j());
        g.quadraticCurveTo(-wide * 0.66, -long * 1.02, -wide * 0.28, -long * 0.96 + j());
        g.quadraticCurveTo(0, -long * 1.06 + j(), wide * 0.3, -long * 0.95 + j());
        g.quadraticCurveTo(wide * 0.68, -long * 1.01, wide * 0.87, -long * 0.75 + j());
        g.bezierCurveTo(wide * 1.08, -long * 0.42, wide * 0.55, 0, 0, 6);
        g.fill();
        g.strokeStyle = 'rgba(70,8,12,0.3)';
        g.lineWidth = 1;
        g.stroke();
        // (Fine creases.)
        g.strokeStyle = 'rgba(70,8,12,0.14)';
        g.beginPath();
        for (let k = -3; k < 4; k++) {
            g.moveTo(k * 1.5, -long * 0.3);
            g.lineTo(k * wide * 0.23, -long * 0.88);
        }
        g.stroke();
        g.restore();
    };
    const DARK = '#1f0c0e';
    petal(rand(-0.1, 0.1), 46, 37, lerp(0.95, 0.88, tip), DARK, far, near);
    petal(-1.45 + rand(-0.12, 0.12), 45, 31, lerp(0.66, 0.84, tip), DARK, far, near);
    petal(1.45 + rand(-0.12, 0.12), 45, 31, lerp(0.66, 0.84, tip), DARK, far, near);
    // The near petal: tipped up to us it lies out in front; side on, it cups up before the heart.
    const heart = () => {
        g.save();
        g.scale(1, lerp(0.6, 0.85, tip));
        const dark = g.createRadialGradient(0, 0, 0, 0, 0, 15);
        dark.addColorStop(0, '#120b0b');
        dark.addColorStop(0.6, 'rgba(22,11,12,0.92)');
        dark.addColorStop(1, 'rgba(40,10,12,0)');
        g.fillStyle = dark;
        g.beginPath();
        g.arc(0, 0, 15, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#39402c';
        g.beginPath();
        g.arc(0, -1, 4.6, 0, Math.PI * 2);
        g.fill();
        g.restore();
    };
    if (tip > 0.35) {
        petal(Math.PI + rand(-0.1, 0.1), 43, 35, lerp(0.5, 0.82, tip), DARK, near, rim);
        heart();
    } else {
        g.translate(0, 27);
        petal(rand(-0.1, 0.1), 38, 38, 0.95, far, near, rim);
    }
    return c;
};

/** Paints the field from its far edge down: the ground, its grass, and the poppies too far off to sway. */
const paintField = ({ w, h, dpr }: World, top: number, far: readonly { x: number; y: number; size: number }[]) => {
    const c = document.createElement('canvas');
    // (It starts above its far edge, for what stands up there.)
    c.width = w * dpr;
    c.height = (h - top) * dpr;
    const g = c.getContext('2d')!,
        H = h - top;
    g.scale(dpr, dpr);
    const lg = g.createLinearGradient(0, 0, 0, H);
    // (Out of the mist.)
    lg.addColorStop(0, 'rgba(176,183,172,0)');
    lg.addColorStop(Math.min(0.5, 26 / H), 'rgba(160,169,146,0.75)');
    lg.addColorStop(Math.min(0.7, 80 / H), '#7f8c66');
    lg.addColorStop(1, '#5a6846');
    g.fillStyle = lg;
    g.fillRect(0, 0, w, H);
    // Its grass, longer and darker nearer, and the far poppies among it: from the back.
    const flecks = [...far].sort((a, b) => a.y - b.y);
    let at = 0;
    g.lineCap = 'round';
    for (let y = 12; y < H + 14; y += 1 + sizeAt(y) * 0.32) {
        const size = sizeAt(y),
            a = Math.min(1, y / 70);
        GREENS.forEach((col) => {
            g.strokeStyle = col;
            g.globalAlpha = 0.6 * a;
            g.lineWidth = 0.5 + size * 0.05;
            g.beginPath();
            for (let x = rand(-6, 6); x < w; x += rand(0.5, 1.6) * (4 + size * 1.1)) {
                const len = size * rand(0.7, 1.7),
                    lean = rand(-0.3, 0.4) * len;
                g.moveTo(x, y);
                g.quadraticCurveTo(x + lean * 0.25, y - len * 0.6, x + lean, y - len);
            }
            g.stroke();
        });
        for (; at < flecks.length && flecks[at].y - top <= y; at++) {
            const p = flecks[at];
            g.globalAlpha = Math.min(0.95, 0.35 + (p.y - top) / 60);
            g.fillStyle = pick(PETALS);
            g.beginPath();
            g.ellipse(p.x, p.y - top - p.size * 1.3, p.size * 0.52, p.size * 0.4, 0, 0, Math.PI * 2);
            g.fill();
        }
    }
    g.globalAlpha = 1;
    return c;
};

/** A page's width of mist, twice over. */
const paintMist = ({ w }: World) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = 65;
    const g = c.getContext('2d')!;
    g.scale(0.5, 0.5);
    const puffs = Array.from({ length: Math.ceil(w / 28) }, () => ({
        x: rand(0, w),
        y: rand(40, 74),
        r: rand(24, 40),
        a: rand(0.1, 0.3),
    }));
    [-1, 0, 1, 2].forEach((n) =>
        puffs.forEach(({ x, y, r, a }) => {
            g.save();
            g.translate(x + n * w, y);
            g.scale(4, 1);
            const rg = g.createRadialGradient(0, 0, 0, 0, 0, r);
            rg.addColorStop(0, `rgba(222,221,213,${a})`);
            rg.addColorStop(1, 'rgba(222,221,213,0)');
            g.fillStyle = rg;
            g.fillRect(-r, -r, r * 2, r * 2);
            g.restore();
        }),
    );
    return c;
};

/** As the scene begins: the field is planted. */
export const plantField = (world: World) => {
    const { w, h, gy, gry, dpr } = world,
        top = gy - gry * 1.35,
        far: { x: number; y: number; size: number }[] = [],
        poppies: Poppy[] = [];
    const heads = REDS.flatMap((reds) => [0, 0.4, 0.6, 0.8, 1].map((tip) => paintHead(38 * dpr, reds, tip)));
    // In rows, closer together further off, with drifts where they grow thicker.
    for (let y = top + 14; y < h + 26; y += 1.2 + sizeAt(y - top) * 0.62) {
        const size = sizeAt(y - top);
        for (let x = rand(-20, 0); x < w + 20; x += size * rand(1, 2.2)) {
            const thick = 0.5 + 0.3 * Math.sin(x * 0.011 + y * 0.03 + 1) + 0.2 * Math.sin(x * 0.027 - y * 0.05);
            if (Math.random() > 0.16 + 0.6 * thick) continue;
            const at = { x, y: y + rand(-0.3, 0.3) * size, size: size * rand(0.8, 1.12) };
            if (size < SWAYS) far.push(at);
            else
                poppies.push({
                    ...at,
                    len: at.size * rand(1.4, 2.5),
                    lean: rand(-0.12, 0.12),
                    bend: rand(-1, 1),
                    ph: rand(0, 6.3),
                    head: pick(heads),
                });
        }
    }
    poppies.sort((a, b) => a.y - b.y);
    state.set(world, { c: paintField(world, top, far), top, mist: paintMist(world), poppies, petals: [], next: 0 });
};

/** Poppies on their stems, from the back, as they sway at a time (seconds). */
const swayPoppies = (g: CanvasRenderingContext2D, poppies: readonly Poppy[], t: number) => {
    g.save();
    // The stems all together, a row or two at a time so that nearer flowers stand in front of further ones.
    g.lineCap = 'round';
    const tips = poppies.map((p) => {
        const wind = breeze(t, p.x),
            a = p.lean + (wind - 0.4) * 0.22 + Math.sin(t * 1.1 + p.ph) * 0.035;
        return [p.x + Math.sin(a) * p.len, p.y - Math.cos(a) * p.len, a] as const;
    });
    const ROW = 24;
    for (let from = 0; from < poppies.length; from += ROW) {
        const row = poppies.slice(from, from + ROW);
        g.strokeStyle = '#4c5c39';
        g.lineWidth = 0.5 + row[0].size * 0.045;
        g.beginPath();
        row.forEach((p, i) => {
            const [tx, ty] = tips[from + i];
            g.moveTo(p.x, p.y);
            g.quadraticCurveTo(p.x + p.bend * p.len * 0.12, p.y - p.len * 0.55, tx, ty);
        });
        g.stroke();
        row.forEach((p, i) => {
            const [tx, ty, a] = tips[from + i],
                cos = Math.cos(a * 1.4),
                sin = Math.sin(a * 1.4);
            g.save();
            g.transform(cos, sin, -sin, cos, tx, ty);
            g.drawImage(p.head, -p.size / 2, -p.size * 0.8, p.size, p.size);
            g.restore();
        });
    }
    g.restore();
};
/** A few poppies like the field's, for another scene: each its foot (CSS px) and its size (star pixels). */
export const makePoppies = ({ s, dpr }: World, at: readonly (readonly [x: number, y: number, size: number])[]) => {
    const heads = REDS.flatMap((reds) => [0, 0.4, 0.7, 1].map((tip) => paintHead(48 * dpr, reds, tip))),
        poppies = at
            .map(([x, y, size]) => ({
                x,
                y,
                size: size * s,
                len: size * s * rand(1.3, 2.1),
                lean: rand(-0.16, 0.16),
                bend: rand(-1, 1),
                ph: rand(0, 6.3),
                head: pick(heads),
            }))
            .sort((a, b) => a.y - b.y),
        // Grass about their feet.
        blades = poppies.flatMap((p) =>
            Array.from({ length: 7 }, () => ({
                x: p.x + rand(-0.4, 0.4) * p.size,
                y: p.y + rand(-1, 1.5),
                tall: p.len * rand(0.3, 0.75),
                lean: rand(-0.45, 0.45),
                col: pick(GREENS),
            })),
        );
    return (g: CanvasRenderingContext2D, t: number) => {
        g.save();
        g.lineCap = 'round';
        // (Each one's shadow, falling as the memorial's does.)
        g.fillStyle = 'rgba(48,40,66,0.2)';
        poppies.forEach((p) => {
            g.beginPath();
            g.ellipse(p.x - p.size * 0.5, p.y + p.size * 0.12, p.size * 0.75, p.size * 0.15, -0.12, 0, Math.PI * 2);
            g.fill();
        });
        blades.forEach((b) => {
            const a = b.lean + (breeze(t, b.x) - 0.4) * 0.25;
            g.strokeStyle = b.col;
            g.lineWidth = 0.6 + s * 0.9;
            g.beginPath();
            g.moveTo(b.x, b.y);
            g.quadraticCurveTo(b.x, b.y - b.tall * 0.6, b.x + Math.sin(a) * b.tall, b.y - Math.cos(a) * b.tall);
            g.stroke();
        });
        g.restore();
        swayPoppies(g, poppies, t);
    };
};

/** The field, behind the star, as it sways at a time (seconds: the scene's own, which can stand still). */
export const drawField = (world: World, t: number) => {
    const { bc: g, w, h } = world,
        { c, top, poppies, mist } = state.get(world)!;
    g.drawImage(c, 0, top, w, h - top);
    swayPoppies(g, poppies, t);
    // Mist lying along its far edge, thicker here and thinner there, drifting.
    g.globalAlpha = 1;
    g.drawImage(mist, -((t * 3) % w), top - 46, w * 2, 130);
    g.restore();
};

// How long a petal lies where it came down on the star before it is gone (seconds): in the field, it is soon lost.
const LIES = 9;

/** The next petal: now and then one for a level edge of the star, open to the sky; the rest for the field. */
const petal = (world: World): Petal => {
    const { t, w, h, caps, pieceAt } = world,
        { top } = state.get(world)!,
        edges = caps.filter((c) => c.flat > 0.9 && c.k !== 0);
    let to: Petal['to'] = { x: rand(w * 0.08, w * 0.92), y: lerp(top + 40, h - 10, Math.random()) };
    if (Math.random() < 0.3 && edges.length) {
        const edge = pick(edges),
            { x, y } = pick(edge.pts);
        if ((pieceAt(x, Math.max(0, y - 25)) ?? -1) < 0) to = { k: edge.k, sx: x, sy: y };
    }
    return {
        born: t,
        falls: rand(13, 18),
        to,
        across: rand(-90, -20),
        sway: rand(14, 30),
        ph: rand(0, 6.3),
        size: rand(5.5, 8),
        turn: rand(-0.5, 0.5),
        col: pick(PETALS),
    };
};
/** Petals drifting down past the star, one by one, while falling (0 to 1); each lies a while where it comes to rest. */
export const drawPetals = (world: World, falling: number) => {
    const { fc: g, t, proj } = world,
        own = state.get(world)!;
    if (falling > 0 && t > own.next) {
        own.petals.push(petal(world));
        own.next = t + rand(0.8, 1.7) / (0.4 + 0.6 * falling);
    }
    own.petals.forEach((p) => {
        const age = t - p.born,
            left = Math.max(0, 1 - age / p.falls),
            [x1, y1] = 'k' in p.to ? proj(p.to.k, p.to.sx, p.to.sy, 6) : [p.to.x, p.to.y],
            // (It sways less as it settles.)
            loose = easeOut(left * 6),
            lies = 'k' in p.to ? LIES : 0,
            swing = Math.sin(age * 0.95 + p.ph),
            x = x1 + p.across * left + p.sway * swing * loose,
            y = y1 - 1 - left * (y1 + 30) - 5 * Math.abs(swing) * loose,
            flat = lerp(0.42, 0.62 + 0.36 * Math.sin(age * 1.3 + p.ph * 2), loose);
        g.save();
        g.globalAlpha = 0.95 * (1 - smooth((age - p.falls - lies) / 3));
        g.translate(x, y);
        g.rotate((p.turn + 0.55 * Math.cos(age * 0.95 + p.ph)) * loose + p.turn * 0.4 * (1 - loose));
        g.scale(p.size, p.size * flat);
        g.fillStyle = p.col;
        g.beginPath();
        g.moveTo(0, 0.75);
        g.bezierCurveTo(-0.7, 0.62, -1.3, -0.1, -0.95, -0.5);
        g.bezierCurveTo(-0.6, -0.86, -0.2, -0.7, 0.1, -0.8);
        g.bezierCurveTo(0.6, -0.9, 1.1, -0.6, 1.02, -0.2);
        g.bezierCurveTo(0.95, 0.3, 0.5, 0.65, 0, 0.75);
        g.fill();
        // (A fold down it, and darker where it grew.)
        g.fillStyle = 'rgba(60,8,12,0.28)';
        g.beginPath();
        g.moveTo(0, 0.75);
        g.quadraticCurveTo(-0.5, 0.1, -0.12, -0.45);
        g.quadraticCurveTo(0.1, 0.1, 0, 0.75);
        g.fill();
        g.restore();
    });
    own.petals = own.petals.filter((p) => t - p.born < p.falls + LIES + 3);
};
