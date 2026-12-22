// Petals that come down on the star and lie on its edges a while.
import { easeOut, lerp, pick, rand, smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';

/** A petal: when it set off, how long it flies and then lies, where on the star it comes down, and how it looks. */
interface Petal {
    born: number;
    flies: number;
    lies: number;
    k: number;
    sx: number;
    sy: number;
    from: [x: number, y: number];
    size: number;
    turn: number;
    ph: number;
    col: readonly [string, string];
}
// For each engine running it: the petals, and when the next one is.
const state = new WeakMap<World, { petals: Petal[]; next: number }>();

/** As the scene begins: none yet. */
export const startLanding = (world: World) => void state.set(world, { petals: [], next: 6 });

/** Now and then one blows across, comes down on a level edge of the star, lies there a while and is gone. colours: [a petal's
 * light side, its dark one]. */
export const drawLanding = (world: World, colours: readonly (readonly [string, string])[]) => {
    const { fc: g, t, s, h, proj, caps, pieceAt } = world,
        own = state.get(world)!;
    if (t > own.next) {
        own.next = t + rand(2.5, 5);
        const edge = pick(caps.filter((c) => c.flat > 0.6 && c.k !== 0)),
            { x, y } = pick(edge.pts);
        // (Open to the sky, and not on top of another.)
        if ((pieceAt(x, Math.max(0, y - 25)) ?? -1) < 0 && !own.petals.some((p) => Math.hypot(p.sx - x, p.sy - y) < 34))
            own.petals.push({
                born: t,
                flies: rand(6, 9),
                lies: rand(14, 24),
                k: edge.k,
                sx: x,
                sy: y,
                from: [-rand(160, 340) * s, -h * rand(0.12, 0.3)],
                size: rand(9, 12.5) * s,
                turn: rand(-0.5, 0.5),
                ph: rand(0, 6.3),
                col: pick(colours),
            });
    }
    own.petals = own.petals.filter((p) => t < p.born + p.flies + p.lies + 1.6);
    own.petals.forEach((p) => {
        const age = t - p.born,
            left = Math.max(0, 1 - age / p.flies),
            loose = easeOut(Math.min(1, left * 5)),
            swing = Math.sin(age * 1.7 + p.ph),
            // (Going, it is picked up again by the breeze.)
            off = Math.max(0, age - p.flies - p.lies) / 1.6,
            [x, y] = proj(p.k, p.sx, p.sy, 8);
        g.save();
        g.globalAlpha = smooth(age / 0.8) * (1 - smooth(off));
        g.translate(
            x + p.from[0] * left + 16 * s * swing * loose + 90 * s * off * off,
            y - 1.5 * s + p.from[1] * left * left - 26 * s * off,
        );
        g.rotate(p.turn + (0.7 * Math.cos(age * 1.7 + p.ph) + left * 3) * loose + off * 2);
        g.scale(p.size, p.size * lerp(0.4, 0.55 + 0.4 * Math.sin(age * 2.3 + p.ph), loose));
        const gr = g.createLinearGradient(0.5, -0.6, -0.5, 0.6);
        gr.addColorStop(0, p.col[0]);
        gr.addColorStop(1, p.col[1]);
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(0, 0.75);
        g.bezierCurveTo(1, 0.35, 0.85, -0.75, 0.05, -0.65);
        g.bezierCurveTo(-0.85, -0.8, -1, 0.35, 0, 0.75);
        g.fill();
        g.restore();
    });
};
