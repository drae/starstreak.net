// The snow in the snowy scenes: falling, driven by the blizzard, lying on the star's edges, and shaken off them.
import { clamp01, rand } from '../../lib/util.ts';
import type { World } from '../world.ts';

interface Flake {
    x: number;
    y: number;
    r: number;
    vx: number;
    vy: number;
    ph: number;
    /** One of the blizzard's own, on top of the calm snow. */
    extra?: boolean;
    /** The depth on the ground where it comes down, when it did, and whether that was off to the side of the ground. */
    land?: number;
    landed?: number;
    far?: boolean;
    dead?: boolean;
}
/** A clump shaken off the star: from the height y0 it fades out over a fall. */
interface Chunk {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    y0?: number;
    fall?: number;
    dead?: boolean;
}
interface Snow {
    /** How many flakes fall in calm weather. */
    calm: number;
    flakes: Flake[];
    chunks: Chunk[];
    /** How much lies on the star's edges, and how much the wind has driven onto the slopes that face it (0 to 1). */
    acc: number;
    drift: number;
    /** Set once this shudder has thrown the snow off. */
    thrown: boolean;
    /** The snow on the star as last drawn: shapes and colours, and the pieces they are on. */
    fills: [path: Path2D, colour: string, k: number][];
}

// For each engine running it: its snow.
const state = new WeakMap<World, Snow>();
const own = (world: World) => {
    let st = state.get(world);
    if (!st) state.set(world, (st = { calm: 0, flakes: [], chunks: [], acc: 0, drift: 0, thrown: false, fills: [] }));
    return st;
};

/**
 * The scene's snowShade (see types.ts) at this strength of night, as [r, g, b] from 0 to 1 (white by day), or null
 * where the scene has none. Used on the ground, the drift, snow on the props and on the star, so it all sits in the same
 * shadow.
 */
export const snowShade = ({ scene, night }: World): [number, number, number] | null => {
    const hex = scene.snowShade;
    if (!hex) return null;
    const at = (i: number) => 1 - (1 - parseInt(hex.slice(i, i + 2), 16) / 255) * night;
    return [at(1), at(3), at(5)];
};

const flake = ({ w, h }: World, anywhere: boolean, fromLeft = false): Flake => ({
    x: fromLeft ? rand(-30, -5) : rand(-40, w + 40),
    y: anywhere || fromLeft ? rand(-10, h) : rand(-60, -5),
    r: rand(1.3, 3.4),
    vy: rand(22, 45),
    vx: rand(-5, 5),
    ph: rand(0, 6.3),
});

/** As a scene begins: how many flakes fall in calm weather, how many there are to start with, and how much snow already
 * lies on the star (0 to 1). */
export const startSnow = (
    world: World,
    { calm = 130, start = calm, lying = 0.35 }: { calm?: number; start?: number; lying?: number } = {},
) => {
    // (Made now, while the star is still alone, not as the first blizzard picks up.)
    streakPic(world.dpr);
    state.set(world, {
        calm,
        flakes: Array.from({ length: start }, () => flake(world, true)),
        chunks: [],
        acc: lying,
        drift: 0,
        thrown: false,
        fills: [],
    });
};

/** The snow lying on the star's edges: it builds up, and comes off when the star shudders. */
export const lieSnow = (world: World) => {
    const { fc, dt, on, proj, onPiece, caps, shake, night } = world,
        st = own(world),
        blizzard = on('blizzard');
    // Snow builds up, faster in a blizzard, which also drives it onto the slopes that face the wind.
    st.acc = Math.min(1, st.acc + dt * (0.018 + 0.11 * blizzard));
    st.drift = Math.min(1, st.drift + dt * 0.16 * blizzard);
    if (shake === 0) st.thrown = false;
    if (shake > 0.6 && !st.thrown) {
        // The star shakes it off after a blizzard.
        st.thrown = true;
        caps.forEach((c) =>
            c.pts.forEach((p, i) => {
                if (i % 2 || p.w < 0.2) return;
                const [x, y] = proj(c.k, p.x, p.y, 22);
                st.chunks.push({
                    x,
                    y,
                    vx: rand(-40, 40),
                    vy: rand(-80, 10),
                    r: rand(1.5, 3.5) * (0.6 + st.acc),
                });
            }),
        );
        st.acc *= 0.25;
        st.drift *= 0.2;
    }
    fc.save();
    fc.lineJoin = 'round';
    // (Each cap's shape and colour is kept, to lay again over what is drawn on the glass later: see relaySnow.)
    st.fills = [];
    caps.forEach((c) => {
        const tops: [x: number, y: number, th: number][] = [],
            base: [number, number][] = [];
        let any = false;
        c.pts.forEach((p) => {
            const th = (26 * st.acc * Math.pow(c.flat, 1.1) + 22 * st.drift * Math.max(0, -c.nx)) * p.w;
            if (th > 0.8) any = true;
            // Snow lies over the top of the paint, so it shows against the paint and not white on white.
            base.push(proj(c.k, p.x - c.nx * th * 0.6, p.y - c.ny * th * 0.6 + 0.5, 22));
            tops.push([...proj(c.k, p.x, p.y - th * 0.4, 22), th]);
        });
        if (!any) return;
        onPiece(fc, c.k, () => {
            fc.beginPath();
            base.forEach(([x, y], i) => (i ? fc.lineTo(x, y) : fc.moveTo(x, y)));
            for (let i = tops.length - 1; i >= 0; i--) fc.lineTo(tops[i][0], tops[i][1]);
            fc.closePath();
            // A soft blue edge under the snow: the snow's own shape a little lower, faint, twice (cheaper than a blurred
            // shadow, and like it, nothing shows where there is no snow).
            fc.fillStyle = 'rgba(60,100,140,0.14)';
            fc.save();
            fc.translate(0, 1);
            fc.fill();
            fc.translate(0, 1);
            fc.fill();
            fc.restore();
            // (In the scene's snow shade at night, like the snow on the ground.)
            const sh = night > 0.01 && snowShade(world);
            fc.fillStyle = sh ? `rgb(${sh.map((v) => Math.round(v * 255)).join(',')})` : '#fff';
            fc.fill();
            {
                const pth = new Path2D();
                base.forEach(([x, y], i) => (i ? pth.lineTo(x, y) : pth.moveTo(x, y)));
                for (let i = tops.length - 1; i >= 0; i--) pth.lineTo(tops[i][0], tops[i][1]);
                pth.closePath();
                st.fills.push([pth, fc.fillStyle, c.k]);
            }
            // Only the snow's top edge gets a line, and only where there is snow.
            fc.strokeStyle = 'rgba(130,160,195,0.7)';
            fc.lineWidth = 1;
            fc.beginPath();
            let pen = false;
            tops.forEach(([x, y, th]) => {
                if (th > 1.2) {
                    if (pen) fc.lineTo(x, y);
                    else {
                        fc.moveTo(x, y);
                        pen = true;
                    }
                } else pen = false;
            });
            fc.stroke();
        });
    });
    fc.restore();
};

/** Lays the snow on the star again, over frost and the like (else its bright edges show through). */
export const relaySnow = (world: World) => {
    const { fc, pres, onPiece } = world,
        st = own(world);
    if (!st.fills.length) return;
    fc.save();
    fc.globalAlpha = pres;
    st.fills.forEach(([pth, col, k]) =>
        onPiece(fc, k, () => {
            fc.fillStyle = col;
            fc.fill(pth);
        }),
    );
    fc.restore();
    st.fills = [];
};

// One soft flake, drawn once; and copies of it tinted (multiplied), made once each.
let sprite: HTMLCanvasElement | undefined;
const flakeSprite = () => {
    if (sprite) return sprite;
    const c = document.createElement('canvas'),
        R = 32;
    c.width = c.height = R * 2;
    const g = c.getContext('2d')!,
        gr = g.createRadialGradient(R, R, 0, R, R, R);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.42, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.62, 'rgba(236,242,250,0.6)');
    gr.addColorStop(0.8, 'rgba(150,170,200,0.16)');
    gr.addColorStop(1, 'rgba(150,170,200,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, R * 2, R * 2);
    return (sprite = c);
};
const tints = new Map<string, HTMLCanvasElement>();
const tintedFlake = (col: string) => {
    let c = tints.get(col);
    if (!c) {
        const sp = flakeSprite();
        c = document.createElement('canvas');
        c.width = c.height = sp.width;
        const g = c.getContext('2d')!;
        g.drawImage(sp, 0, 0);
        g.globalCompositeOperation = 'multiply';
        g.fillStyle = col;
        g.fillRect(0, 0, c.width, c.height);
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(sp, 0, 0);
        tints.set(col, c);
    }
    return c;
};

// The blizzard's streaks: soft, round-ended, a faint cool shadow under a white core. Drawn once each, for every size
// (SIZES, a quarter pixel apart) and length (LENGTHS, half a pixel apart), side by side in one picture, then stamped down:
// hundreds of thick see-through strokes a frame are what weak GPUs choke on, and pieces of one picture go down in one go.
const SIZES = [1.25, 3.5] as const,
    LENGTHS = 24,
    CELL_W = 21,
    CELL_H = 9;
const streakPics = new Map<number, HTMLCanvasElement>();
/** That picture for a screen of dpr device pixels a CSS pixel, at twice its resolution so turned streaks stay crisp. */
const streakPic = (dpr: number) => {
    let c = streakPics.get(dpr);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = Math.ceil(LENGTHS * CELL_W * dpr * 2);
    c.height = Math.ceil(((SIZES[1] - SIZES[0]) * 4 + 1) * CELL_H * dpr * 2);
    const g = c.getContext('2d')!;
    g.scale(dpr * 2, dpr * 2);
    g.lineCap = 'round';
    for (const [col, k] of [
        ['rgba(150,172,200,0.28)', 1.9],
        ['rgba(255,255,255,0.92)', 1.1],
    ] as const) {
        g.strokeStyle = col;
        for (let size: number = SIZES[0], row = 0; size <= SIZES[1]; size += 0.25, row++) {
            g.lineWidth = size * k;
            for (let i = 0; i < LENGTHS; i++) {
                // Its head at the cell's right, its tail trailing left.
                const x = (i + 1) * CELL_W - CELL_H / 2,
                    y = (row + 0.5) * CELL_H;
                g.beginPath();
                g.moveTo(x - (i + 1) / 2, y);
                g.lineTo(x, y);
                g.stroke();
            }
        }
    }
    streakPics.set(dpr, c);
    return c;
};

/** The falling snow, the blizzard's driven snow and haze, and the clumps shaken off the star. */
export const fallSnow = (world: World) => {
    const { fc, w, h, dpr, t, dt, on, scene, night, gx, gy, grx, gry, groundAt } = world,
        st = own(world),
        blizzard = on('blizzard');
    // The scene's flakes setting (see types.ts): at night the flakes are smaller and dimmer, so the stars show, and
    // tinted by the light around them; under an aurora they turn pale green.
    const FL = scene.flakes,
        flA = FL ? 1 - (1 - FL.alpha) * night : 1,
        flS = FL ? 1 - (1 - FL.size) * night : 1,
        flAu = FL ? on('aurora') : 0,
        flSp = FL ? tintedFlake(FL.tint) : flakeSprite(),
        flSpAu = flAu > 0.01 ? tintedFlake('#b2ecd0') : null,
        softFlake = (x: number, y: number, r: number, a = 1) => {
            const q = r * flS;
            fc.globalAlpha = a * flA * (1 - flAu);
            fc.drawImage(flSp, x - q * 1.7, y - q * 1.7, q * 3.4, q * 3.4);
            if (flSpAu) {
                fc.globalAlpha = a * flA * flAu;
                fc.drawImage(flSpAu, x - q * 1.7, y - q * 1.7, q * 3.4, q * 3.4);
            }
            fc.globalAlpha = 1;
        };
    const target = st.calm + 430 * blizzard,
        wind = 300 * blizzard;
    fc.save();
    // Driven flakes go down after the calm ones and those settling on the ground: [x, y, how far it streaks in x and y, size].
    const driven: [x: number, y: number, dx: number, dy: number, r: number][] = [];
    st.flakes.forEach((p) => {
        if (p.landed !== undefined) {
            // Settled on the ground: it fades into the snow already there.
            const a = 1 - (t - p.landed) / (p.far ? 0.7 : 1.4);
            if (a <= 0) {
                p.dead = true;
                return;
            }
            softFlake(p.x, p.y, p.r * 0.9, a);
            return;
        }
        const vx = p.vx + wind + Math.sin(t * 1.2 + p.ph) * 8,
            vy = p.vy * (p.extra ? 1 + blizzard * 0.9 : 1);
        p.x += vx * dt;
        p.y += vy * dt;
        if (p.land === undefined) p.land = rand(-0.85, 0.9);
        if (Math.abs(p.x - gx) < grx * 0.9 && p.y >= groundAt(p.x, p.land)) {
            p.y = groundAt(p.x, p.land);
            p.landed = t;
            return;
        }
        if (Math.abs(p.x - gx) >= grx * 0.9 && p.y >= gy + p.land * gry * 0.3) {
            p.landed = t;
            p.far = true;
            return;
        }
        if (p.y > h + 10) p.dead = true;
        // The blizzard's extra flakes melt away as it dies down, so the calm snow stays even.
        if (p.extra && blizzard < 0.15 && Math.random() < dt * 1.5) p.dead = true;
        if (p.x > w + 30) p.x -= w + 60;
        if (blizzard > 0.25) {
            driven.push([p.x, p.y, vx * 0.035, vy * 0.035, p.r]);
        } else softFlake(p.x, p.y, p.r);
    });
    if (driven.length) {
        const pic = streakPic(dpr),
            m = fc.getTransform(),
            sx = CELL_W * dpr * 2,
            sy = CELL_H * dpr * 2;
        driven.forEach(([x, y, dx, dy, r]) => {
            const d = Math.hypot(dx, dy) || 1,
                cos = dx / d,
                sin = dy / d,
                i = Math.max(0, Math.min(LENGTHS - 1, Math.round(d * 2) - 1)),
                row = Math.round((r - SIZES[0]) * 4);
            fc.setTransform(m.a * cos, m.d * sin, -m.a * sin, m.d * cos, m.a * x + m.e, m.d * y + m.f);
            fc.drawImage(pic, i * sx, row * sy, sx, sy, CELL_H / 2 - CELL_W, -CELL_H / 2, CELL_W, CELL_H);
        });
    }
    fc.restore();
    st.flakes = st.flakes.filter((p) => !p.dead);
    // Calm flakes are always replaced from the top; the blizzard adds its own extras on top of them.
    let base = st.flakes.reduce((n, p) => n + (p.extra ? 0 : 1), 0);
    for (; base < st.calm; base++) st.flakes.push(flake(world, false, false));
    while (st.flakes.length < target) st.flakes.push({ ...flake(world, false, Math.random() < 0.6), extra: true });
    if (blizzard > 0) {
        fc.fillStyle = `rgba(236,243,250,${0.3 * blizzard})`;
        fc.fillRect(0, 0, w, h);
    }
    // Snow shaken off the star: soft clumps that fall, spread and fade away as they go.
    st.chunks.forEach((c) => {
        if (c.y0 === undefined) {
            c.y0 = c.y;
            c.fall = rand(110, 190);
        }
        c.vy += 420 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        const f = clamp01((c.y - c.y0) / c.fall!),
            a = 1 - f * f;
        if (a <= 0.02) {
            c.dead = true;
            return;
        }
        softFlake(c.x, c.y, c.r * (1 + 0.5 * f), a);
    });
    st.chunks = st.chunks.filter((c) => !c.dead && c.y < h + 10);
};
