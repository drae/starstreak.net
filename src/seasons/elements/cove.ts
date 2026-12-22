// The edge of the sea before sunrise, on the ground's patch: small waves washing in over sand.
import { rand } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { fadeOut } from './ground.ts';
import { drawGlints, startGlints } from './water.ts';

// For each engine running it: its water, painted.
const state = new WeakMap<World, HTMLCanvasElement>();

/** As the scene begins: it is painted. (The sand is the scene's turf.) */
export const paintCove = (world: World) => {
    const { grx, gry, dpr } = world,
        c = document.createElement('canvas');
    c.width = grx * 2 * dpr;
    c.height = gry * 2 * dpr;
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    g.translate(grx, gry);
    const sea = g.createLinearGradient(0, -gry, 0, gry * 0.6);
    sea.addColorStop(0, '#c4a6a2');
    sea.addColorStop(0.3, '#8f8a9e');
    sea.addColorStop(0.75, '#64708c');
    sea.addColorStop(1, '#6d7c92');
    g.fillStyle = sea;
    g.fillRect(-grx, -gry, grx * 2, gry * 2);
    // Swell: long, low, darker lines, further apart nearer.
    g.strokeStyle = 'rgba(48,58,82,0.26)';
    for (let y = 6; y < gry * 2; y += 3 + y * 0.07) {
        g.lineWidth = 0.8 + y * 0.008;
        g.beginPath();
        for (let x = -grx + rand(-60, 0); x < grx; x += rand(40, 110) + y) {
            const l = rand(20, 60) + y * 0.4;
            g.moveTo(x, y - gry);
            g.quadraticCurveTo(x + l / 2, y - gry - 1 - y * 0.014, x + l, y - gry);
        }
        g.stroke();
    }
    fadeOut(g, grx, gry);
    state.set(world, c);
    startGlints(world, 90);
};

/** The water, behind the star, its light brighter (0 to 1) as the day comes. */
export const drawCove = (world: World, bright: number) => {
    const { bc: g, gx, gy, grx, gry, t } = world,
        // Where the water comes to now: each wave runs up slowly, and draws back.
        edge = (x: number, run: number) =>
            gy + gry * 0.12 + run + 3 * Math.sin(x * 0.014 + 1) + 2 * Math.sin(x * 0.035 + t * 0.12),
        trace = (run: number) => {
            for (let x = gx - grx; x <= gx + grx + 10; x += 10) g.lineTo(x, edge(x, run));
        },
        swash = 6 * Math.sin(t * 0.62),
        // (Its lines fade out as the ground does, at either side.)
        across = (col: string, a: number) => {
            const lg = g.createLinearGradient(gx - grx, 0, gx + grx, 0);
            [0, 0.12, 0.35, 0.65, 0.88, 1].forEach((at, i) =>
                lg.addColorStop(at, `rgba(${col},${a * [0, 0.12, 1, 1, 0.12, 0][i]})`),
            );
            return lg;
        };
    g.save();
    g.lineJoin = 'round';
    // The sand, wet where each wave has been.
    g.strokeStyle = across('92,90,106', 0.4);
    g.lineWidth = 11;
    g.beginPath();
    trace(4);
    g.stroke();
    g.save();
    g.beginPath();
    g.moveTo(gx - grx, gy - gry);
    trace(swash);
    g.lineTo(gx + grx, gy - gry);
    g.clip();
    g.drawImage(state.get(world)!, gx - grx, gy - gry, grx * 2, gry * 2);
    // The light on the sea.
    const r = grx * 0.62;
    g.translate(gx, gy - gry * 0.8);
    g.scale(1, 0.24);
    const path = g.createRadialGradient(0, 0, 0, 0, 0, r);
    path.addColorStop(0, `rgba(255,222,186,${0.55 + 0.3 * bright})`);
    path.addColorStop(1, 'rgba(255,214,186,0)');
    g.fillStyle = path;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
    drawGlints(world, '255,232,206', (u, v) =>
        v > 0 ? 0 : 0.3 + (0.6 + 0.3 * bright) * Math.exp(-((u / (0.4 + 0.2 * v)) ** 2)),
    );
    // The foam at its edge, and a fainter line of the next one coming.
    (
        [
            [swash, 0.8, 2.2],
            [-14 + 5 * Math.sin(t * 0.62 + 1.9), 0.35, 1.4],
        ] as const
    ).forEach(([run, a, wide]) => {
        g.strokeStyle = across('246,238,234', a);
        g.lineWidth = wide;
        g.beginPath();
        trace(run);
        g.stroke();
    });
    g.restore();
};
