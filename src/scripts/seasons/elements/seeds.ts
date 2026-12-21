// Dandelion seeds, off the clocks growing in the grass.
import { rand } from '../../util.ts';
import type { World } from '../world.ts';
import { stemsOf } from './stems.ts';

// For each engine running it: the seeds in the air.
const state = new WeakMap<
    World,
    { seeds: { x: number; y: number; vx: number; vy: number; ph: number; r: number }[] }
>();
/** None in the air: as the scene begins. */
export const clearSeeds = (world: World) => void state.set(world, { seeds: [] });

export const drawSeeds = (world: World) => {
    const { fc, w, s, t, dt, on } = world,
        own = state.get(world)!;
    // Now and then a breeze takes the seeds off the clocks and floats them up and away on the warm air; the clocks
    // fill out again slowly afterwards.
    const sw = on('seeds');
    stemsOf(world).forEach((st) => {
        if (st.kind !== 'clock' || st.left === undefined) return;
        if (sw > 0.15 && st.tip && st.open > 0.8 && st.left > 0.12 && Math.random() < sw * 10 * dt) {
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
