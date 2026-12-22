// Canada Day: a small still lake at first light, pines at its edge. The star comes in and pops into a red maple leaf, which
// bursts after a while into a great flutter of small ones, and is the star again; and a canoe goes by.
import { fillGlow } from '../elements/backdrop.ts';
import { standCanoe } from '../elements/canoe.ts';
import { drawLake, fillLake } from '../elements/lake.ts';
import { drawMapleLeaves, resetMapleLeaves, stirMapleLeaves } from '../elements/mapleleaves.ts';
import { standPines } from '../elements/pines.ts';
import { MAPLE } from '../star/moves/maple.ts';
import type { Scene } from '../types.ts';

export const canada: Scene = {
    id: 'canada',
    label: 'Canada Day',
    kind: 'occasion',
    // The light before the sun is up, low on the right.
    sunlight: { at: [690, 640], reach: 360, colour: '#ffe4b8', edges: 1, warmth: 0.55 },
    // (The lake lies over it.)
    turf: { base: '#8f92b6', blobs: ['#8a90b8'], sway: 0 },
    daySky: [
        [0, '#6684b4'],
        [0.25, '#a3a3c4'],
        [0.52, '#e3b2ae'],
        [0.76, '#f8d0a6'],
        [1, '#f6dcc0'],
    ],
    events: [
        { id: 'maple', label: 'the star as a maple leaf', dur: MAPLE, move: 'maple', opens: true },
        { id: 'canoe', label: 'a canoe', dur: 18 },
    ],
    // (Short, so it is the star only a little longer than the leaf.)
    gap: [4, 6],
    when: 'On the site: 1 July',
    alt: 'A big red maple leaf at first light over a small still lake with pines at its edge, which bursts into dozens of small ones that flutter down onto the water, leaving the star in its place; a canoe paddles by, and after a while the star pops into the leaf again',
    shows: (d) => d.getMonth() === 6 && d.getDate() === 1,

    props(world, stand) {
        standPines(world, stand);
        standCanoe(stand, Math.min(1, world.grx / world.s / 620));
    },
    reset(world) {
        fillLake(world);
        resetMapleLeaves(world);
    },
    sun(world) {
        // The light before the sun is up, low on the right.
        const { bc, X, Y, w, t } = world,
            x = X(690),
            y = Y(640),
            r = Math.max(320, w * 0.4),
            a = 0.75 + 0.04 * Math.sin(t * 0.3),
            glow = bc.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, `rgba(255,240,206,${a})`);
        glow.addColorStop(0.4, `rgba(255,220,176,${a * 0.45})`);
        glow.addColorStop(1, 'rgba(255,214,176,0)');
        bc.fillStyle = glow;
        fillGlow(bc, world, x, y, r);
    },
    afterGround: drawLake,
    behindEvents(world) {
        stirMapleLeaves(world);
        drawMapleLeaves(world, true);
    },
    particles: (world) => drawMapleLeaves(world, false),
};
