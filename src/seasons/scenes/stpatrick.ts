// St Patrick's Day.
import { drawBlooms, drawClover, startBlooms } from '../elements/blooms.ts';
import { breeze } from '../elements/breeze.ts';
import { SPRING_SKY } from '../elements/daysky.ts';
import { clearGold, drawGold, standPot } from '../elements/gold.ts';
import { SPRING_GRASS } from '../elements/ground.ts';
import { drawRainbow } from '../elements/rainbow.ts';
import { pick, rand } from '../../lib/util.ts';
import type { Bloom, Scene } from '../types.ts';
import type { World } from '../world.ts';

// Shamrocks: [kind, leaf, deeper].
const SHAMROCKS: readonly Bloom[] = [
    ['shamrock', '#52c95a', '#1f7a32'],
    ['shamrock', '#66d46a', '#2a8a3a'],
    ['shamrock', '#45bb50', '#18682a'],
];

// Shamrocks dotted through the grass, swaying with the breeze: [across, depth, size, turn, looks].
type Clover = [u: number, depth: number, size: number, spin: number, looks: Bloom];
const makeClover = (): Clover[] =>
    Array.from({ length: 16 }, () => [
        rand(-0.85, 0.85),
        rand(-0.4, 0.8),
        rand(0.55, 0.85),
        rand(0, 6),
        pick(SHAMROCKS),
    ]);
// For each engine running it: its shamrocks in the grass.
const state = new WeakMap<World, Clover[]>();
const drawGrassClover = (world: World) => {
    const { fc, s, t, gx, grx, groundAt } = world;
    let clover = state.get(world);
    if (!clover) state.set(world, (clover = makeClover()));
    clover.forEach(([u, dep, size, spin, fl], i) => {
        const x = gx + grx * u,
            y = groundAt(x, dep);
        // (None where the pot of gold stands.)
        if (Math.abs(u - (0.86 - (3 * 9 * s * 1.6) / grx)) < 0.2) return;
        fc.save();
        fc.translate(x, y);
        fc.rotate(Math.sin(t * 1.2 + spin) * 0.08 * breeze(t, x));
        fc.translate(-x, -y);
        drawClover(world, { born: 0.5 + i * 0.12, dies: 1e9, size, fl, spin }, x, y - 10 * s * size);
        fc.restore();
    });
};

export const stpatrick: Scene = {
    id: 'stpatrick',
    label: "St Patrick's Day",
    kind: 'occasion',
    tint: ['#22b255', 0.12],
    turf: SPRING_GRASS,
    daySky: SPRING_SKY,
    events: [{ id: 'rainbow', label: 'rainbow', dur: 13 }],
    when: 'On the site: 17 March',
    alt: 'Shamrocks opening on the star above grass dotted with shamrocks, and a rainbow that arcs behind it, gold coins sliding down it into a pot of gold on the grass',
    shows: (d) => d.getMonth() === 2 && d.getDate() === 17,
    blooms: SHAMROCKS,

    props: standPot,
    reset(world) {
        clearGold(world);
        startBlooms(world);
    },
    behindEvents: drawRainbow,
    onStar: (world) => drawBlooms(world),
    ground(world) {
        drawGrassClover(world);
        drawGold(world);
    },
};
