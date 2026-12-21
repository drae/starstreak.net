// Dandelion seeds, off the clocks growing in the grass.
import { rand, smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { stemsOf } from './stems.ts';
import type { Stem } from './stems.ts';

interface Seeds {
    seeds: { x: number; y: number; vx: number; vy: number; ph: number; r: number }[];
    /** The breeze blowing now, and when it reaches each clock (seconds). */
    ev: World['ev'];
    reach: Map<Stem, number>;
}
// For each engine running it: the seeds in the air, and the breeze that takes them.
const state = new WeakMap<World, Seeds>();
/** None in the air: as the scene begins. */
export const clearSeeds = (world: World) => void state.set(world, { seeds: [], ev: null, reach: new Map() });

// When a breeze starting now reaches each clock: one or two go first, together, and the others join in later, one by one,
// roughly from the left as it blows through.
const reaches = (clocks: Stem[], start: number) => {
    const at = clocks.map((st) => ({ st, x: st.at![0] + rand(-90, 90) })).sort((p, q) => p.x - q.x),
        first = Math.random() < 0.5 ? 1 : 2;
    let t = start + 1;
    return new Map(
        at.map(({ st }, i) => {
            t += i < first ? rand(0, 0.3) : rand(1.1, 1.9);
            return [st, t] as const;
        }),
    );
};

export const drawSeeds = (world: World) => {
    const { fc, w, s, t, dt, on, ev } = world,
        own = state.get(world)!;
    // Now and then a breeze takes the seeds off the clocks and floats them up and away on the warm air; the clocks
    // fill out again slowly afterwards.
    const sw = on('seeds'),
        clocks = stemsOf(world).filter((st) => st.kind === 'clock');
    if (ev && ev.name === 'seeds' && ev !== own.ev) {
        own.ev = ev;
        own.reach = reaches(clocks, ev.start);
    }
    clocks.forEach((st) => {
        if (st.left === undefined) return;
        // A few seeds at first, then more.
        const pull = sw > 0.15 ? smooth((t - (own.reach.get(st) ?? Infinity)) / 1.5) : 0;
        if (pull > 0 && st.tip && st.left > 0.12 && Math.random() < pull * 12 * dt) {
            st.left -= 1 / 46;
            own.seeds.push({
                x: st.tip[0] + rand(-6, 6) * s,
                y: st.tip[1] - rand(-4, 6) * s,
                vx: rand(5, 25) * s,
                vy: -rand(5, 20) * s,
                ph: rand(0, 6.3),
                r: rand(0.85, 1.2),
            });
        } else if (sw < 0.05) st.left = Math.min(1, st.left + dt / 30);
    });
    own.seeds.forEach((p) => {
        p.vx += ((25 + 120 * sw) * s - p.vx) * Math.min(1, dt * 0.8);
        p.vy += (-(12 + 22 * sw) * s + Math.sin(t * 1.7 + p.ph) * 16 * s - p.vy) * Math.min(1, dt * 0.8);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        fc.save();
        fc.translate(p.x, p.y);
        fc.rotate(0.3 * Math.sin(t * 2 + p.ph) + p.vx / (400 * s));
        fc.scale(s * 1.6 * p.r, s * 1.6 * p.r);
        fc.lineWidth = 0.45;
        fc.strokeStyle = 'rgba(245,238,215,0.85)';
        fc.beginPath();
        fc.moveTo(0, 0);
        fc.lineTo(0, -7);
        fc.stroke();
        fc.strokeStyle = 'rgba(255,253,245,0.9)';
        for (let k2 = 0; k2 < 9; k2++) {
            const a = -1.3 + (2.6 * k2) / 8;
            fc.beginPath();
            fc.moveTo(0, -7);
            fc.lineTo(Math.sin(a) * 5, -7 - Math.cos(a) * 3.6);
            fc.stroke();
        }
        fc.fillStyle = '#8a6a40';
        fc.beginPath();
        fc.ellipse(0, 1.2, 0.7, 1.5, 0, 0, Math.PI * 2);
        fc.fill();
        fc.restore();
    });
    own.seeds = own.seeds.filter((p) => p.x < w + 30 && p.y > -30);
};
