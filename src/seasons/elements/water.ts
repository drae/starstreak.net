// Still water on the ground's oval patch, seen low across it: short level glints that come and go.
import { rand } from '../../lib/util.ts';
import type { World } from '../world.ts';

/** Where a glint is on the patch (u across it and v down it, each -1 to 1), and how it comes and goes. */
interface Glint {
    u: number;
    v: number;
    long: number;
    ph: number;
    rate: number;
}
// For each engine running it: its glints.
const state = new WeakMap<World, Glint[]>();

/** As a scene begins: so many glints. */
export const startGlints = (world: World, n: number) =>
    void state.set(
        world,
        Array.from({ length: n }, () => {
            const a = rand(0, Math.PI * 2),
                r = Math.sqrt(rand(0, 0.8));
            return {
                u: Math.cos(a) * r,
                v: Math.sin(a) * r,
                long: rand(3, 9),
                ph: rand(0, 6.3),
                rate: rand(0.5, 1.2),
            };
        }),
    );

/** The glints, in a colour ('r,g,b'), as bright (0 to 1) as the light is at each spot. */
export const drawGlints = (world: World, col: string, light: (u: number, v: number) => number) => {
    const { bc: g, t, gx, gy, grx, gry } = world;
    // (In a few steps of brightness, each one path.)
    const steps: number[][] = [[], [], [], [], []];
    state.get(world)!.forEach(({ u, v, long, ph, rate }) => {
        const a = light(u, v) * (1 - (u * u + v * v) ** 2) * Math.max(0, Math.sin(t * rate + ph)),
            q = Math.min(5, Math.round(a * 5));
        if (q < 1) return;
        const half = long * (1 + 0.4 * v),
            x = gx + u * grx + 4 * Math.sin(t * 0.3 * rate + ph);
        steps[q - 1].push(x - half, x + half, gy + v * gry);
    });
    g.save();
    g.lineCap = 'round';
    g.lineWidth = 1.2;
    steps.forEach((b, i) => {
        if (!b.length) return;
        g.strokeStyle = `rgba(${col},${(i + 1) / 5})`;
        g.beginPath();
        for (let k = 0; k < b.length; k += 3) {
            g.moveTo(b[k], b[k + 2]);
            g.lineTo(b[k + 1], b[k + 2]);
        }
        g.stroke();
    });
    g.restore();
};
