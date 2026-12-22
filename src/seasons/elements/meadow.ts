// Flowers in drifts on the ground's patch, each of a few kinds, with long leaves about their feet.
import { easeOut, lerp, pick, rand } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';
import { sizeOf } from './flowerheads.ts';
import type { FlowerKind } from './flowerheads.ts';
import { addStem, clearStems, sortStems } from './stems.ts';

/** A drift: where its middle is across the patch (-1 to 1) and how deep on it (see World.groundAt), how far it spreads each way
 * (the same), how tall its flowers are (star pixels, at its middle), its flowers, and how many tufts of leaves. */
interface Drift {
    u: number;
    depth: number;
    wide: number;
    deep: number;
    tall: number;
    kinds: readonly FlowerKind[];
    tufts: number;
}
/** A scene's: its drifts, its leaves' colours (the dark ones at the back first: two, then three lighter), and anything of its own
 * about how a flower grows (see addStem). */
export interface Meadow {
    drifts: readonly Drift[];
    greens: readonly [string, string, string, string, string];
    grown?(kind: FlowerKind): Partial<Parameters<typeof addStem>[1]>;
}

/** Spring's leaves. */
export const SPRING_GREENS: Meadow['greens'] = ['#4f8a38', '#457c33', '#639f42', '#7fb653', '#a0cd6c'];
/** How spring's bulbs grow: their colours, and the crocuses low. (Upright, or nodding, so not seen tipped: lit, but whole.) */
export const bulb = (kind: FlowerKind): ReturnType<NonNullable<Meadow['grown']>> => {
    if (kind === 'crocus')
        return { faces: 1, len: rand(32, 44), bend: 0, col: pick(['#8a5cc8', '#b490e6', '#f3eefa', '#8a5cc8']) };
    if (kind === 'tulip')
        return { faces: 1, bend: rand(-0.4, 0.4), col: pick(['#d8283a', '#f07aa0', '#f6c22a', '#f07a2a']) };
    const white = Math.random() < 0.25;
    return {
        faces: 1,
        col: white ? '#fff6d8' : '#fbe46a',
        mid: white ? '#f6b21e' : pick(['#f39a1c', '#f7c43a']),
    };
};

/** A tuft of long leaves, w by h (CSS px), its foot SKIRT above the bottom, in the middle. */
const SKIRT = 9;
const paintTuft = (w: number, h: number, dpr: number, greens: Meadow['greens']) => {
    const c = document.createElement('canvas');
    c.width = w * dpr;
    c.height = (h + SKIRT) * dpr;
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    g.translate(w / 2, h);
    // Its shadow on the grass.
    g.save();
    g.scale(1, SKIRT / (w / 2));
    const under = g.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    under.addColorStop(0, 'rgba(24,52,14,0.5)');
    under.addColorStop(0.6, 'rgba(24,52,14,0.26)');
    under.addColorStop(1, 'rgba(24,52,14,0)');
    g.fillStyle = under;
    g.fillRect(-w / 2, -w / 2, w, w);
    g.restore();
    // The leaves, from the dark ones at the back to the light ones at the front, arching out.
    const n = 30;
    for (let i = 0; i < n; i++) {
        const u = rand(-1, 1),
            x = u * w * 0.24,
            y = rand(0, SKIRT * 0.5),
            long = h * rand(0.45, 0.98) * (1 - 0.45 * u * u),
            over = (u * 0.2 + rand(-0.1, 0.1)) * w,
            half = rand(0.8, 1.7);
        g.fillStyle = i < n * 0.4 ? pick(greens.slice(0, 2)) : pick(greens.slice(2));
        g.beginPath();
        g.moveTo(x - half, y);
        g.quadraticCurveTo(x + over * 0.25 - half, y - long * 0.7, x + over, y - long);
        g.quadraticCurveTo(x + over * 0.25 + half, y - long * 0.62, x + half, y);
        g.fill();
    }
    return c;
};

interface Tuft {
    x: number;
    y: number;
    w: number;
    h: number;
    img: HTMLCanvasElement;
    ph: number;
}
// For each engine running it: the tufts.
const state = new WeakMap<World, Tuft[]>();

/** As the scene begins: all of it is planted. */
export const plantMeadow = (world: World, { drifts, greens, grown }: Meadow) => {
    const { gx, grx, s, dpr, groundAt } = world,
        imgs = Array.from({ length: 4 }, () => paintTuft(64, 54, dpr, greens)),
        tufts: Tuft[] = [];
    clearStems(world);
    let i = 0;
    drifts.forEach(({ u, depth, wide, deep, tall, kinds, tufts: n }) => {
        // (Spread evenly over it, a golden angle apart, but not in rows.)
        const spot = (j: number, of: number) => {
            const r = Math.sqrt((j + 0.5) / of),
                a = j * 2.39996 + u * 9,
                x = gx + grx * (u + wide * r * Math.cos(a) + rand(-0.015, 0.015));
            return { r, x, y: groundAt(x, depth + deep * r * Math.sin(a)) };
        };
        kinds.forEach((kind, j) => {
            const { r, x, y } = spot(j, kinds.length);
            addStem(world, {
                at: [x, y],
                kind,
                born: 0.6 + i++ * 0.13 + rand(0, 0.3),
                // (Tallest in the middle.)
                len: tall * lerp(1, 0.5, r * r) * rand(0.82, 1.12),
                lean: rand(-0.1, 0.1) + 0.12 * ((x - gx) / grx - u) * 3,
                bend: rand(-1, 1),
                size: sizeOf(kind) * rand(0.78, 1.15),
                faces: rand(0.15, 1),
                ...grown?.(kind),
            });
        });
        for (let j = 0; j < n; j++) {
            const { x, y } = spot(j, n),
                k = lerp(0.5, 1.02, Math.min(1, tall / 200)) * rand(0.85, 1.15) * Math.min(1, s / 0.5);
            tufts.push({ x, y: y + 2, w: 64 * k, h: 54 * k, img: imgs[(i + j) % imgs.length], ph: rand(0, 6.3) });
        }
    });
    sortStems(world);
    state.set(
        world,
        tufts.sort((p, q) => p.y - q.y),
    );
};

/** The leaves about their feet: under the flowers. */
export const drawTufts = (world: World) => {
    const { fc: g, t } = world;
    state.get(world)!.forEach(({ x, y, w, h, img, ph }) => {
        const lean = (breeze(t, x) - 0.35) * 0.2 + Math.sin(t * 1.5 + ph) * 0.025,
            up = easeOut(Math.min(1, t / 1.8));
        g.save();
        g.transform(1, 0, -lean, up, x, y);
        g.drawImage(img, -w / 2, -h, w, h + (SKIRT * h) / 54);
        g.restore();
    });
};
