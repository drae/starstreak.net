// A still lake at first light, on the ground's patch, with two low banks at the back of it. (The pines on them, and the canoe,
// are 3D: see conifers.ts and canoe.ts.)
import type { World } from '../world.ts';
import { fadeOut } from './ground.ts';
import { drawGlints, startGlints } from './water.ts';

// For each engine running it: its lake, painted.
const state = new WeakMap<World, HTMLCanvasElement>();
/** The banks: where the middle of each is (across the patch, and down it: each -1 to 1), and how far it reaches either side. */
export const BANKS = [
    { u: -0.66, v: -0.42, wide: 0.25 },
    { u: 0.68, v: -0.5, wide: 0.18 },
] as const;
// How far the picture reaches above the patch's middle and below it (times its height).
const UP = 1.2;

/** A canvas over the patch, so far above its middle and below, drawn on with 0, 0 at that middle. */
const overPatch = ({ grx, dpr }: World, up: number, down: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = Math.ceil(grx * 2 * dpr);
    c.height = Math.ceil((up + down) * dpr);
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    g.translate(grx, up);
    draw(g);
    return c;
};

const paintWater = (world: World) => {
    const { grx, gry } = world;
    return overPatch(world, gry, gry, (g) => {
        // The sky's colours, the other way up.
        const water = g.createLinearGradient(0, -gry, 0, gry);
        water.addColorStop(0, '#dfb3a8');
        water.addColorStop(0.35, '#a99bb8');
        water.addColorStop(0.75, '#6f82b2');
        water.addColorStop(1, '#56719f');
        g.fillStyle = water;
        g.fillRect(-grx, -gry, grx * 2, gry * 2);
        fadeOut(g, grx, gry);
    });
};

/** As the scene begins: the lake is painted. */
export const fillLake = (world: World) => {
    const { grx, gry } = world,
        water = paintWater(world);
    state.set(
        world,
        overPatch(world, gry * UP, gry * UP, (g) => {
            g.drawImage(water, -grx, -gry, grx * 2, gry * 2);
            BANKS.forEach(({ u, v, wide }) => {
                const x = u * grx,
                    y = v * gry,
                    half = wide * grx * 1.1;
                // The pines' shade on the water, soft and uneven.
                const shade = g.createRadialGradient(0, 0, 0, 0, 0, half);
                shade.addColorStop(0, 'rgba(38,58,82,0.5)');
                shade.addColorStop(0.6, 'rgba(38,58,82,0.28)');
                shade.addColorStop(1, 'rgba(38,58,82,0)');
                g.save();
                g.translate(x, y + 6);
                g.scale(1, 0.28);
                g.fillStyle = shade;
                g.fillRect(-half, 0, half * 2, half);
                g.restore();
                const bank = g.createLinearGradient(0, y - 6, 0, y + 6);
                bank.addColorStop(0, '#6c8558');
                bank.addColorStop(0.6, '#4d6549');
                bank.addColorStop(1, '#33463f');
                g.fillStyle = bank;
                g.beginPath();
                g.ellipse(x, y + 2, half, 8, 0, Math.PI, 0);
                g.quadraticCurveTo(x, y + 9, x - half, y + 2);
                g.fill();
            });
        }),
    );
    startGlints(world, 70);
};

export const drawLake = (world: World) => {
    const { bc, gx, gy, grx, gry } = world;
    bc.drawImage(state.get(world)!, gx - grx, gy - gry * UP, grx * 2, gry * UP * 2);
    drawGlints(world, '255,240,222', (u) => 0.75 - 0.3 * Math.abs(u));
};
