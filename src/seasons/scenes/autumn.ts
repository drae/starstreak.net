// Autumn: a low amber sun, leaves coming down, and the last flowers.
import { fillGlow } from '../elements/backdrop.ts';
import { drawLeaves, startLeaves } from '../elements/leaves.ts';
import { drawTufts, plantMeadow } from '../elements/meadow.ts';
import type { Meadow } from '../elements/meadow.ts';
import { drawStems } from '../elements/stems.ts';
import { rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';

// The last flowers, dying back: a drift each side, some still in flower, some gone to seed.
const MEADOW: Meadow = {
    drifts: [
        {
            u: -0.62,
            depth: 0.1,
            wide: 0.24,
            deep: 0.5,
            tall: 165,
            kinds: ['bronze', 'aster', 'seedhead', 'aster', 'bronze', 'plume', 'aster', 'bronze', 'aster', 'plume'],
            tufts: 5,
        },
        {
            u: 0.68,
            depth: 0.12,
            wide: 0.19,
            deep: 0.45,
            tall: 180,
            kinds: ['aster', 'plume', 'bronze', 'seedhead', 'aster', 'plume', 'bronze', 'aster', 'seedhead'],
            tufts: 4,
        },
        { u: 0.1, depth: 0.7, wide: 0.12, deep: 0.1, tall: 62, kinds: ['aster', 'seedhead'], tufts: 2 },
    ],
    greens: ['#74702f', '#6a6230', '#8d8a42', '#a8994e', '#bfa85e'],
    grown: (kind) => ({
        dry: true,
        fresh: kind === 'bronze' && Math.random() < 0.6,
        droop: rand(-0.2, 0.2),
        // (Out already.)
        born: -10,
    }),
};
/** Where the sun is (star pixels). */
const SUN = [712, 560] as const;

export const autumn: Scene = {
    id: 'autumn',
    label: 'Autumn',
    kind: 'season',
    turf: {
        base: '#a3a55f',
        blobs: ['#8e9a52', '#b8ad6a', '#9a8a4c', '#aab06a'],
        sway: 0.8,
        grass: { n: 340, len: [5, 13], cols: ['#7f8c44', '#9a9a52', '#b3a45c', '#8a7d42', '#a8ae62'], wd: 1.1 },
    },
    // A muted grey-blue, going to amber where the sun is low.
    daySky: [
        [0, '#93a7bd'],
        [0.35, '#bcc4c8'],
        [0.62, '#e6d6b8'],
        [0.8, '#f0d3a0'],
        [1, '#efe2c8'],
    ],
    sunlight: { at: SUN, reach: 420, colour: '#ffd48a', edges: 1, warmth: 0.8 },
    events: [{ id: 'gust', label: 'gust', dur: 5.5 }],
    when: 'On the site: September to November',
    alt: 'The star with a low amber sun behind it catching its edges, leaves falling on it and on the grass below, where the last flowers stand in drifts, and gusts that blow the leaves off and ripple the paint',
    shows: (d) => d.getMonth() >= 8 && d.getMonth() <= 10,

    reset(world) {
        plantMeadow(world, MEADOW);
        startLeaves(world);
    },
    sun(world) {
        const { bc, X, Y, s, t, w } = world,
            x = X(SUN[0]),
            y = Y(SUN[1]),
            R = 58 * s,
            far = Math.max(R * 8, w * 0.42) * (1 + 0.015 * Math.sin(t * 0.5)),
            haze = bc.createRadialGradient(x, y, R * 0.5, x, y, far);
        haze.addColorStop(0, 'rgba(255,232,178,0.85)');
        haze.addColorStop(0.16, 'rgba(255,212,140,0.45)');
        haze.addColorStop(0.5, 'rgba(255,190,104,0.15)');
        haze.addColorStop(1, 'rgba(255,184,90,0)');
        bc.fillStyle = haze;
        fillGlow(bc, world, x, y, far);
        const disc = bc.createRadialGradient(x, y, 0, x, y, R);
        disc.addColorStop(0, '#fffaea');
        disc.addColorStop(0.7, '#ffeec2');
        disc.addColorStop(0.92, 'rgba(255,222,150,0.9)');
        disc.addColorStop(1, 'rgba(255,214,140,0)');
        bc.fillStyle = disc;
        fillGlow(bc, world, x, y, R);
    },
    onStar(world) {
        drawTufts(world);
        drawStems(world);
    },
    particles: drawLeaves,
};
