// Flowers opening on the star, seen face on: about seven at a time, each closing after a while as another opens. Which
// flowers is up to the scene (its blooms).
import { clamp01, easeOut, easeOutBack, pick, rand, tone } from '../../lib/util.ts';
import type { Bloom as Look } from '../types.ts';
import type { World } from '../world.ts';
import { cloverHead, cloverLeaves, drawHead, thistleHead } from './flowerheads.ts';
import { randomPaint } from './spots.ts';
import type { Spot } from './spots.ts';

/** A flower on the star: when it opens and starts to close, its size, looks and turn. */
export interface Bloom extends Spot {
    born: number;
    dies: number;
    size: number;
    fl: Look;
    spin: number;
}

// For each engine running it: the flowers, and when the next may open.
const state = new WeakMap<World, { flowers: Bloom[]; next: number }>();
const own = (world: World) => {
    let st = state.get(world);
    if (!st) state.set(world, (st = { flowers: [], next: 0 }));
    return st;
};
/** The flowers on the star now. */
export const bloomsOf = (world: World): readonly Bloom[] => own(world).flowers;

/** Opens a flower somewhere on the paint. */
export const bloom = (world: World, born: number) => {
    const { flowers } = own(world);
    // Of a dozen places on the paint, the one furthest from the flowers already out, so they spread over the star
    // rather than bunching.
    const others = flowers.filter((f) => born < f.dies);
    let spot: Spot | null = null,
        best = -1;
    for (let c = 0; c < 12; c++) {
        const sp = randomPaint(world, 95, others);
        if (!sp) continue;
        const d = others.length ? Math.min(...others.map((o) => Math.hypot(o.sx - sp.sx, o.sy - sp.sy))) : rand(0, 1);
        if (d > best) {
            best = d;
            spot = sp;
        }
    }
    if (spot)
        flowers.push({
            ...spot,
            born,
            dies: born + rand(24, 32),
            size: rand(0.8, 1.2),
            fl: pick(world.scene.blooms!),
            spin: rand(0, 6),
        });
};

/** Opens a flower at a place on the star (star pixels), if there is paint and room there. */
export const bloomAt = (world: World, sx: number, sy: number) => {
    const { t, painted, pieceAt, topY } = world,
        { flowers } = own(world);
    if (!painted(sx, sy) || (sy < topY + 120 && Math.abs(sx - 400) < 110)) return false;
    if (flowers.some((f) => t < f.dies && Math.hypot(f.sx - sx, f.sy - sy) < 100)) return false;
    flowers.push({
        sx,
        sy,
        k: pieceAt(sx, sy)!,
        born: t + 0.15,
        dies: t + rand(24, 32),
        size: rand(0.8, 1.2),
        fl: pick(world.scene.blooms!),
        spin: rand(0, 6),
    });
    return true;
};

/** As a scene begins: the first seven, one after another. */
export const startBlooms = (world: World) => {
    state.set(world, { flowers: [], next: 0 });
    for (let i = 0; i < 7; i++) bloom(world, 0.4 + i * 0.4);
};

// The two leaves behind each kind.
const LEAVES: Record<string, [colour: string, width: number, length: number]> = {
    tulip: ['#5f8f5a', 3.4, 11],
    daffodil: ['#4f8f3a', 2.4, 12],
    crocus: ['#3f7f30', 1.5, 11],
    rose: ['#3f7a34', 4, 12],
    daisy: ['#4f8a3a', 2.2, 10],
};

/** One flower, seen face on: on the star, or (at) at a point on the screen, a star pixel being at[2] pixels. blow: a strong
 * breeze (0 to 1) shaking it. */
const drawFlower = (
    world: World,
    f: Bloom,
    rain: number,
    blow: number,
    at?: readonly [x: number, y: number, s: number],
) => {
    const { fc: g, t, s, proj, ringAt, onGlass } = world;
    const age = t - f.born;
    if (age <= 0) return;
    const close = clamp01((t - f.dies) / 1.4);
    const open = easeOutBack(clamp01(age / 1.4)) * (1 - close) * (1 - 0.3 * rain),
        grow = clamp01(age / 0.8) * (1 - close);
    const [kind, col, mid] = f.fl;
    const [x, y] = at || proj(f.k, f.sx, f.sy, 24);
    g.save();
    g.translate(x, y);
    if (!at) {
        const vis = onGlass(g, f.k);
        if (vis <= 0) {
            g.restore();
            return;
        }
        if (vis < 1) g.globalAlpha *= vis;
    }
    g.scale((at ? at[2] : s) * f.size * 2.1, (at ? at[2] : s) * f.size * 2.1);
    g.rotate(Math.sin(t * 1.3 + f.spin) * 0.08 + ringAt(f.sx, f.sy) * 0.3 + blow * 0.15 * Math.sin(t * 9 + f.spin));
    {
        const rb = 1 + 0.18 * ringAt(f.sx, f.sy);
        g.scale(rb, rb);
    }
    if (kind === 'thistle') {
        // Upright, with its spiny leaves; the tuft grows as it opens. The whole thistle grows in and shrinks away with
        // the flower's life, like the other flowers (scaling only the tuft left the cup and leaves popping in and out).
        thistleHead(g, open, 1.25 * Math.max(0.001, easeOut(grow)), col, mid, true);
        g.restore();
        return;
    }
    if (kind === 'shamrock') {
        // Three heart-shaped leaflets on a short curved stem, each shaded deeper at its base, with a pale midrib.
        const o = Math.max(0.01, open),
            L = (at ? 11 : 15) * o;
        g.strokeStyle = mid;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(2, 7 * grow, -1, 13 * grow);
        g.stroke();
        g.rotate(f.spin * 0.3 + Math.sin(t * 1.1 + f.spin) * 0.05);
        if (open >= 0.999 && close === 0) cloverHead(g, col, mid, !!at, L);
        else cloverLeaves(g, col, mid, !!at, L);
        g.restore();
        return;
    }
    // Two slim leaves behind the flower, pointing down either side, just their tips showing past the petals: broader
    // and grey-green for tulips, straps for daffodils, thin with a pale stripe for crocuses.
    const [leafCol, leafW, leafL] = LEAVES[kind] ?? LEAVES.crocus;
    [-0.5, 0.5].forEach((a) => {
        g.save();
        g.rotate(Math.PI + a);
        g.fillStyle = leafCol;
        g.beginPath();
        g.ellipse(0, -leafL * grow, leafW, Math.max(0.1, leafL * grow), 0, 0, Math.PI * 2);
        g.fill();
        if (kind === 'crocus') {
            g.fillStyle = 'rgba(240,250,230,0.7)';
            g.fillRect(-0.4, -2 * leafL * grow, 0.8, 2 * leafL * grow);
        }
        g.restore();
    });
    g.rotate(f.spin + age * 0.1);
    const o = Math.max(0.01, open),
        w = Math.max(0.3, o);
    // Shading, like the summer flowers: each petal deeper towards the middle and lighter at its tip.
    const shade = (len: number, base = -0.3, tip = 0.3) => {
        const gr = g.createLinearGradient(0, 0, 0, -len);
        gr.addColorStop(0, tone(col, base));
        gr.addColorStop(0.55, col);
        gr.addColorStop(1, tone(col, tip));
        return gr;
    };
    // A pointed petal along -y, len long and wid wide.
    const petal = (len: number, wid: number) => {
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(wid, -len * 0.3, wid * 0.8, -len * 0.8, 0, -len);
        g.bezierCurveTo(-wid * 0.8, -len * 0.8, -wid, -len * 0.3, 0, 0);
    };
    if (kind === 'rose') {
        // A red rose, as on the ground but face-on and opening in rings.
        drawHead(g, { kind: 'rose', spin: 0, red: [col, mid] }, o, 25);
    } else if (kind === 'daisy') {
        drawHead(g, { kind: 'daisy', spin: 0 }, o, 27);
    } else if (kind === 'daffodil') {
        // Six pointed petals round a frilled trumpet, deeper in colour.
        for (let i = 0; i < 6; i++) {
            g.save();
            g.rotate((i / 6) * Math.PI * 2);
            petal(17 * o, 7.5 * w);
            g.fillStyle = shade(17 * o, -0.22, 0.35);
            g.fill();
            g.strokeStyle = 'rgba(170,130,20,0.35)';
            g.lineWidth = 0.8;
            g.stroke();
            g.restore();
        }
        const r = 7.5 * Math.min(1, o),
            tg = g.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r * 1.1);
        tg.addColorStop(0, tone(mid, 0.35));
        tg.addColorStop(0.6, mid);
        tg.addColorStop(1, tone(mid, -0.25));
        g.fillStyle = tg;
        g.beginPath();
        for (let i = 0; i <= 24; i++) {
            const a = (i / 24) * Math.PI * 2,
                rr = r * (1 + 0.1 * Math.sin(i * Math.PI));
            g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.fill();
        g.strokeStyle = 'rgba(150,80,0,0.45)';
        g.lineWidth = 0.9;
        g.stroke();
        g.fillStyle = 'rgba(150,80,0,0.35)';
        g.beginPath();
        g.arc(0, 0, r * 0.5, 0, Math.PI * 2);
        g.fill();
    } else if (kind === 'tulip') {
        // A cup of six broad, rounded petals, three outer and three inner, and a dark heart with stamens.
        [
            [0, 15, 10, 1],
            [Math.PI / 3, 12, 8.5, 0.86],
        ].forEach(([r0, len, wid, sh]) => {
            for (let i = 0; i < 3; i++) {
                g.save();
                g.rotate(r0 + (i / 3) * Math.PI * 2);
                g.beginPath();
                g.ellipse(0, -len * o * 0.5, wid * w, len * o * 0.55, 0, 0, Math.PI * 2);
                g.fillStyle = shade(len * o, -0.35, 0.25);
                g.fill();
                g.fillStyle = `rgba(0,0,0,${0.12 * (1 - sh) + 0.04})`;
                g.fill();
                g.strokeStyle = 'rgba(80,10,20,0.3)';
                g.lineWidth = 0.8;
                g.stroke();
                g.restore();
            }
        });
        g.fillStyle = mid;
        g.beginPath();
        g.arc(0, 0, 4.2 * Math.min(1, o), 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#2a1a10';
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.5;
            g.beginPath();
            g.ellipse(Math.cos(a) * 3, Math.sin(a) * 3, 1.1, 1.1, 0, 0, Math.PI * 2);
            g.fill();
        }
    } else {
        // Crocus: six slender pointed petals (the inner three paler), feathered veins, and a bright orange stigma.
        for (let i = 0; i < 6; i++) {
            g.save();
            g.rotate((i / 6) * Math.PI * 2);
            petal((i % 2 ? 14 : 16) * o, 5.5 * w);
            g.fillStyle = shade((i % 2 ? 14 : 16) * o, -0.3, 0.3);
            g.fill();
            if (i % 2) {
                g.fillStyle = 'rgba(255,255,255,0.18)';
                g.fill();
            }
            g.strokeStyle = 'rgba(60,20,90,0.3)';
            g.lineWidth = 0.8;
            g.stroke();
            g.beginPath();
            g.moveTo(0, -1);
            g.lineTo(0, -9 * o);
            g.stroke();
            g.restore();
        }
        g.strokeStyle = mid;
        g.lineWidth = 1.6;
        g.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2;
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(Math.cos(a) * 5 * Math.min(1, o), Math.sin(a) * 5 * Math.min(1, o));
            g.stroke();
        }
        g.fillStyle = '#f6d23a';
        g.beginPath();
        g.arc(0, 0, 1.8, 0, Math.PI * 2);
        g.fill();
    }
    g.restore();
};

/** A shamrock at a point on the screen, not on the star. */
export const drawClover = (world: World, f: Omit<Bloom, keyof Spot>, x: number, y: number) =>
    drawFlower(world, { ...f, k: 0, sx: 0, sy: 0 }, 0, 0, [x, y, world.s]);

/** The flowers. rain: how hard it is raining on them (0 to 1: they close a little); blow: a strong breeze (0 to 1). */
export const drawBlooms = (world: World, { rain = 0, blow = 0 } = {}) => {
    const { t, ev } = world,
        st = own(world);
    st.flowers.forEach((f) => world.onPiece(world.fc, f.k, () => drawFlower(world, f, rain, blow)));
    st.flowers = st.flowers.filter((f) => t < f.dies + 1.4);
    // Keep about seven open: as each one closes, another opens somewhere else on the paint, a beat apart.
    if (!ev && t > st.next && st.flowers.filter((f) => t < f.dies).length < 7) {
        bloom(world, t + 0.3);
        st.next = t + rand(0.7, 1.4);
    }
};
