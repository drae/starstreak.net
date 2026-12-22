// Midsummer.
import { fillGlow } from '../elements/backdrop.ts';
import { drawFireflies, resetFireflies } from '../elements/fireflies.ts';
import { drawTufts, plantMeadow } from '../elements/meadow.ts';
import type { Meadow } from '../elements/meadow.ts';
import { clearSeeds, drawSeeds } from '../elements/seeds.ts';
import { drawStems } from '../elements/stems.ts';
import type { Scene } from '../types.ts';

// Ox-eye daisies and dandelion clocks: a drift each side, and a few between.
const MEADOW: Meadow = {
    drifts: [
        {
            u: -0.6,
            depth: 0.05,
            wide: 0.27,
            deep: 0.55,
            tall: 165,
            kinds: [
                'daisy',
                'clock',
                'daisy',
                'daisy',
                'clock',
                'daisy',
                'daisy',
                'clock',
                'daisy',
                'daisy',
                'daisy',
                'clock',
                'daisy',
            ],
            tufts: 5,
        },
        {
            u: 0.62,
            depth: 0.2,
            wide: 0.2,
            deep: 0.45,
            tall: 128,
            kinds: ['daisy', 'clock', 'daisy', 'daisy', 'clock', 'daisy', 'daisy'],
            tufts: 4,
        },
        { u: 0.08, depth: 0.68, wide: 0.14, deep: 0.12, tall: 64, kinds: ['daisy', 'clock', 'daisy'], tufts: 2 },
    ],
    greens: ['#4f6f30', '#48642d', '#668a3b', '#839f4a', '#aab25c'],
    // (The clocks are out already, full of seeds, and not lit: their pictures are kept, and theirs change as the seeds go.)
    grown: (kind) => (kind === 'clock' ? { born: -10, left: 1, faces: undefined } : {}),
};
/** Where the sun is (star pixels). */
const SUN = [700, 735] as const;

export const midsummer: Scene = {
    id: 'midsummer',
    label: 'Midsummer',
    kind: 'occasion',
    turf: {
        base: '#8aa84e',
        blobs: ['#7a9a44', '#9fb85e', '#b4b460'],
        sway: 1,
        grass: {
            n: 380,
            len: [12, 30],
            cols: ['#5f8a36', '#78a044', '#94b04e', '#c0b45a'],
            wd: 1.2,
            seeds: 30,
        },
    },
    // Evening: the sky deepening overhead to a dusky blue and glowing gold and peach low down.
    daySky: [
        [0, '#4a6aa4'],
        [0.38, '#9a8fae'],
        [0.62, '#e6a87e'],
        [0.8, '#f6c88a'],
        [1, '#efd6a6'],
    ],
    sunlight: { at: SUN, reach: 420, colour: '#ffd9a0', edges: 1, warmth: 0.7 },
    events: [{ id: 'seeds', label: 'dandelion seeds', dur: 12 }],
    when: 'On the site: 21 June, the longest day',
    alt: 'The star in the low gold light of a midsummer evening, the sun catching its edges from below, ox-eye daisies and dandelion clocks in drifts in the long grass, fireflies blinking, and now and then a breeze that lifts the seeds off the clocks and floats them away',
    shows: (d) => d.getMonth() === 5 && d.getDate() === 21,

    reset(world) {
        plantMeadow(world, MEADOW);
        clearSeeds(world);
        resetFireflies(world);
    },
    // Big and low on the right, just above the far edge of the grass, in a wide warm haze.
    sun(world) {
        const { bc, X, Y, s, t } = world;
        const mx = X(SUN[0]),
            my = Y(SUN[1]),
            R = 50 * s,
            br = 1 + 0.02 * Math.sin(t * 0.6);
        const haze = bc.createRadialGradient(mx, my, R * 0.5, mx, my, R * 9 * br);
        haze.addColorStop(0, 'rgba(255,230,160,0.7)');
        haze.addColorStop(0.2, 'rgba(255,200,120,0.32)');
        haze.addColorStop(0.55, 'rgba(255,170,100,0.1)');
        haze.addColorStop(1, 'rgba(255,170,100,0)');
        bc.fillStyle = haze;
        fillGlow(bc, world, mx, my, R * 9 * br);
        const disc = bc.createRadialGradient(mx, my, 0, mx, my, R);
        disc.addColorStop(0, '#fffbe8');
        disc.addColorStop(0.7, '#ffe9a8');
        disc.addColorStop(0.95, 'rgba(255,214,130,0.95)');
        disc.addColorStop(1, 'rgba(255,214,130,0)');
        bc.fillStyle = disc;
        bc.beginPath();
        bc.arc(mx, my, R, 0, Math.PI * 2);
        bc.fill();
    },
    onStar(world) {
        // (Leaning a little as the breeze that takes the seeds blows through.)
        drawTufts(world);
        drawStems(world, 0.3 * world.on('seeds'));
    },
    front(world) {
        drawSeeds(world);
        drawFireflies(world);
    },
};
