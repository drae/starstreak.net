// Summer.
import { fillGlow } from '../elements/backdrop.ts';
import { drawInsects, sendButterflies, startBees } from '../elements/insects.ts';
import { drawLanding, startLanding } from '../elements/landing.ts';
import { drawTufts, plantMeadow } from '../elements/meadow.ts';
import type { Meadow } from '../elements/meadow.ts';
import { drawStems } from '../elements/stems.ts';
import type { Scene } from '../types.ts';

// A big drift on the left, a smaller one on the right, and a few low ones before the star.
const MEADOW: Meadow = {
    drifts: [
        {
            u: -0.63,
            depth: 0.1,
            wide: 0.25,
            deep: 0.55,
            tall: 205,
            kinds: [
                'poppy',
                'daisy',
                'cornflower',
                'poppy',
                'daisy',
                'poppy',
                'cornflower',
                'daisy',
                'poppy',
                'daisy',
                'cornflower',
                'poppy',
                'daisy',
                'poppy',
                'cornflower',
                'daisy',
            ],
            tufts: 6,
        },
        {
            u: 0.68,
            depth: 0.15,
            wide: 0.18,
            deep: 0.45,
            tall: 176,
            kinds: [
                'echinacea',
                'rudbeckia',
                'echinacea',
                'daisy',
                'rudbeckia',
                'echinacea',
                'rudbeckia',
                'echinacea',
                'daisy',
                'rudbeckia',
            ],
            tufts: 4,
        },
        { u: 0.14, depth: 0.72, wide: 0.13, deep: 0.1, tall: 58, kinds: ['daisy', 'daisy', 'cornflower'], tufts: 2 },
    ],
    greens: ['#4d7f31', '#456f30', '#5f963a', '#78aa49', '#95bd5c'],
};
const PETALS = [
    ['#e0382a', '#8f1a22'],
    ['#cf2c20', '#84161c'],
    ['#fbfbf4', '#d9d6c8'],
    ['#d982bd', '#94407c'],
] as const;
/** Where the sun is (star pixels). */
const SUN = [585, 128] as const;

export const summer: Scene = {
    id: 'summer',
    label: 'Summer',
    kind: 'season',
    turf: {
        base: '#8ec25e',
        blobs: ['#79b04b', '#a9cf6f', '#c2cf7a'],
        sway: 1,
        grass: {
            n: 380,
            len: [12, 30],
            cols: ['#5a9636', '#73ab45', '#8fc05a', '#b2c766'],
            wd: 1.2,
            seeds: 30,
        },
    },
    // A clear sky, deeper overhead and paling towards the ground.
    daySky: [
        [0, '#6fa9d8'],
        [0.5, '#a9d0ec'],
        [0.82, '#e4eef0'],
        [1, '#f3ead2'],
    ],
    // (From where the sun is.)
    sunlight: { at: SUN, reach: 380, colour: '#fff0bd', edges: 1, warmth: 0.6 },
    events: [{ id: 'butterfly', label: 'butterflies', dur: 12 }],
    when: 'On the site: June to August',
    alt: 'The star under a summer sky with the sun at the top right, its light catching the edges of the star, wild flowers in drifts in the long grass below, swaying in a breeze, bees visiting them, petals coming down on the star, and now and then butterflies',
    shows: (d) => d.getMonth() >= 5 && d.getMonth() <= 7,

    reset(world) {
        plantMeadow(world, MEADOW);
        startLanding(world);
        startBees(world);
    },
    onEvent: sendButterflies,
    sun(world) {
        const { bc, X, Y, s, t } = world;
        // The sun, top right and partly behind the star like the moon: no rays or face, just a white-hot disc, a soft bloom
        // and a wide warm haze around it, breathing very slightly.
        const mx = X(SUN[0]),
            my = Y(SUN[1]),
            R = 88 * s,
            br = 1 + 0.025 * Math.sin(t * 0.7);
        const haze = bc.createRadialGradient(mx, my, R * 0.6, mx, my, R * 7.5 * br);
        haze.addColorStop(0, 'rgba(255,248,225,0.62)');
        haze.addColorStop(0.18, 'rgba(255,236,190,0.3)');
        haze.addColorStop(0.5, 'rgba(255,226,170,0.09)');
        haze.addColorStop(1, 'rgba(255,226,170,0)');
        bc.fillStyle = haze;
        fillGlow(bc, world, mx, my, R * 7.5 * br);
        const bloomG = bc.createRadialGradient(mx, my, R * 0.9, mx, my, R * 2.1 * br);
        bloomG.addColorStop(0, 'rgba(255,255,248,0.95)');
        bloomG.addColorStop(1, 'rgba(255,252,240,0)');
        bc.fillStyle = bloomG;
        bc.beginPath();
        bc.arc(mx, my, R * 2.2 * br, 0, Math.PI * 2);
        bc.fill();
        const disc = bc.createRadialGradient(mx, my, 0, mx, my, R);
        disc.addColorStop(0, '#ffffff');
        disc.addColorStop(0.8, '#fffdf4');
        disc.addColorStop(0.96, 'rgba(255,248,226,0.95)');
        disc.addColorStop(1, 'rgba(255,248,226,0)');
        bc.fillStyle = disc;
        bc.beginPath();
        bc.arc(mx, my, R, 0, Math.PI * 2);
        bc.fill();
    },
    onStar(world) {
        drawTufts(world);
        drawStems(world);
        drawLanding(world, PETALS);
        drawInsects(world);
    },
};
