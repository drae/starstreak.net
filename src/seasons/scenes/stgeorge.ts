// St George's Day.
import { bloomsOf, drawBlooms, startBlooms } from '../elements/blooms.ts';
import { breeze } from '../elements/breeze.ts';
import { SPRING_SKY } from '../elements/daysky.ts';
import { sizeOf } from '../elements/flowerheads.ts';
import { SPRING_GRASS } from '../elements/ground.ts';
import { drawPennant, resetPennant } from '../elements/pennant.ts';
import { addStem, clearStems, drawStems, sortStems, stemsOf } from '../elements/stems.ts';
import { pick, rand, smooth } from '../../lib/util.ts';
import type { Bloom, Scene } from '../types.ts';
import type { World } from '../world.ts';

// Red roses, seen face-on: [kind, petals, deeper].
const ROSES: readonly Bloom[] = [
    ['rose', '#e0283a', '#7a0a18'],
    ['rose', '#d01c30', '#6a0814'],
    ['rose', '#ea3a48', '#8a1020'],
];

interface Petal {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    spin: number;
    ph: number;
    fl: number;
    r: number;
    c0: string;
    c1: string;
}
interface Leaf {
    x: number;
    y: number;
    a: number;
    r: number;
    c: string;
    ph: number;
    born: number;
}
// For each engine running it: the rose bush's leaves, and the petals in the air.
const state = new WeakMap<World, { bush: Leaf[] | null; petals: Petal[] }>();

const makeBush = (world: World): Leaf[] => {
    const { s } = world,
        rs = stemsOf(world);
    const x0 = Math.min(...rs.map((st) => st.at![0])) - 14 * s,
        x1 = Math.max(...rs.map((st) => st.at![0])) + 14 * s,
        yb = Math.max(...rs.map((st) => st.at![1]));
    return Array.from({ length: 120 }, () => {
        const u = rand(0, 1),
            hh = Math.sqrt(Math.sin(Math.PI * u)) * rand(0.15, 1);
        return {
            x: x0 + (x1 - x0) * u,
            y: yb - hh * 100 * s - rand(0, 6) * s,
            a: rand(-1.4, 1.4) - Math.PI / 2,
            r: rand(10, 16) * s,
            c: pick(['#2f6a2a', '#3d7a32', '#285a24', '#4a8a3a']),
            ph: rand(0, 6.3),
            born: 0.8 + u * 2,
        };
    }).sort((a, b) => a.y - b.y);
};

// The rose bush's leaves: a loose mound of dark leaves round the stems' feet, growing in as they come up and
// stirring in the breeze.
const drawBush = (world: World, wind: number) => {
    const { fc, s, t } = world,
        own = state.get(world)!;
    own.bush ??= makeBush(world);
    own.bush.forEach((l) => {
        const k = smooth((t - l.born) / 1.5);
        if (k <= 0) return;
        fc.save();
        fc.translate(l.x + Math.sin(t * 1.6 + l.ph) * (1 + 3 * wind) * s, l.y);
        fc.rotate(l.a + breeze(t, l.x) * 0.15 + wind * 0.3 * Math.sin(t * 8 + l.ph));
        fc.scale(k, k);
        fc.fillStyle = l.c;
        fc.beginPath();
        fc.ellipse(0, -l.r * 0.5, l.r * 0.45, l.r * 0.75, 0, 0, Math.PI * 2);
        fc.fill();
        fc.strokeStyle = 'rgba(20,50,15,0.5)';
        fc.lineWidth = 0.6;
        fc.beginPath();
        fc.moveTo(0, 0);
        fc.lineTo(0, -l.r * 1.1);
        fc.stroke();
        fc.restore();
    });
};

const drawPetals = (world: World, gustAmt: number) => {
    const { fc, w, h, s, t, dt, on, proj } = world,
        own = state.get(world)!,
        pw = on('petals');
    // Now and then a strong breeze: it lifts petals off the open roses, on the star and on the bush, and carries
    // them away, tumbling.
    if (pw > 0.05) {
        const rate = 8 * gustAmt * gustAmt;
        if (Math.random() < rate * dt) {
            const open = bloomsOf(world).filter((f) => f.fl[0] === 'rose' && t > f.born + 1.4 && t < f.dies),
                tips = stemsOf(world).filter((st) => st.tip && st.open > 0.6);
            const src =
                Math.random() < 0.5 && open.length
                    ? (() => {
                          const f = pick(open);
                          return proj(f.k, f.sx, f.sy, 24);
                      })()
                    : tips.length
                      ? pick(tips).tip
                      : null;
            if (src) {
                const c = pick(ROSES);
                own.petals.push({
                    x: src[0] + rand(-4, 4) * s,
                    y: src[1] + rand(-4, 4) * s,
                    vx: rand(10, 40) * s,
                    vy: -rand(30, 70) * s,
                    rot: rand(0, 6.3),
                    spin: rand(-4, 4),
                    ph: rand(0, 6.3),
                    fl: rand(4, 9),
                    r: rand(5, 7.5) * s,
                    c0: c[1],
                    c1: c[2],
                });
            }
        }
    }
    own.petals.forEach((p) => {
        const wnd = (60 + 320 * gustAmt) * s;
        p.vx += (wnd - p.vx) * Math.min(1, dt * 1.2);
        p.vy += (Math.sin(t * 2.3 + p.ph) * 45 * s + (12 - 40 * gustAmt) * s - p.vy) * Math.min(1, dt * 1.5);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        p.ph += p.fl * dt;
        const sq = 0.2 + 0.8 * Math.abs(Math.cos(p.ph));
        fc.save();
        fc.translate(p.x, p.y);
        fc.rotate(p.rot);
        fc.scale(1, sq);
        const pgr = fc.createLinearGradient(0, -p.r, 0, p.r);
        pgr.addColorStop(0, p.c0);
        pgr.addColorStop(1, p.c1);
        fc.fillStyle = pgr;
        fc.beginPath();
        fc.moveTo(0, p.r);
        fc.bezierCurveTo(p.r * 1.1, p.r * 0.4, p.r * 0.9, -p.r, 0, -p.r * 0.7);
        fc.bezierCurveTo(-p.r * 0.9, -p.r, -p.r * 1.1, p.r * 0.4, 0, p.r);
        fc.fill();
        fc.restore();
    });
    own.petals = own.petals.filter((p) => p.x < w + 30 && p.y < h + 30 && p.y > -40);
};

export const stgeorge: Scene = {
    id: 'stgeorge',
    label: "St George's Day",
    kind: 'occasion',
    turf: SPRING_GRASS,
    daySky: SPRING_SKY,
    events: [{ id: 'petals', label: 'breeze', dur: 9 }],
    when: 'On the site: 23 April',
    alt: "Red roses opening on the star, a long St George's pennant flying from the edge of its top point, a rose bush in the grass below, and now and then a strong breeze that streams the pennant out and lifts petals off the roses",
    shows: (d) => d.getMonth() === 3 && d.getDate() === 23,
    blooms: ROSES,

    reset(world) {
        const { gx, grx, groundAt } = world;
        clearStems(world);
        // A rose bush on the left of the ground: red roses on stems of different heights, close together.
        (
            [
                [-0.76, 0.1, 70],
                [-0.7, -0.25, 105],
                [-0.66, 0.35, 60],
                [-0.61, -0.05, 120],
                [-0.56, 0.25, 85],
                [-0.51, -0.3, 100],
                [-0.47, 0.15, 65],
            ] as const
        ).forEach(([u, dep, len], i) => {
            const x = gx + grx * (u + rand(-0.01, 0.01));
            addStem(world, {
                at: [x, groundAt(x, dep)],
                kind: 'rose',
                red: pick(ROSES).slice(1),
                born: 1 + i * 0.35 + rand(0, 0.3),
                len: len * rand(0.9, 1.1),
                lean: rand(-0.12, 0.12),
                bend: rand(-1, 1),
                size: sizeOf('rose') * 0.85,
            });
        });
        sortStems(world);
        state.set(world, { bush: null, petals: [] });
        resetPennant(world);
        startBlooms(world);
    },
    onStar(world) {
        const wind = world.on('petals');
        drawBush(world, wind);
        drawStems(world, wind);
        drawBlooms(world, { blow: wind });
    },
    ground(world) {
        const gust = world.on('petals') * (0.7 + 0.3 * Math.sin(world.t * 1.4) ** 2);
        // (On the top point.)
        world.onPiece(world.fc, 1, () => drawPennant(world, gust));
        drawPetals(world, gust);
    },
};
