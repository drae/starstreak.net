// Summer.
import { fillGlow } from '../elements/backdrop.ts';
import type { FlowerKind } from '../elements/flowerheads.ts';
import { sizeOf } from '../elements/flowerheads.ts';
import { drawInsects, sendButterflies, startBees } from '../elements/insects.ts';
import { addStem, clearStems, drawStems, plantOnStar, scatter } from '../elements/stems.ts';
import { rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

// Tall flowers in the long grass.
const plantMeadow = (world: World) => {
    const { gy, gry } = world;
    const kinds: FlowerKind[] = [
        'poppy',
        'daisy',
        'echinacea',
        'rudbeckia',
        'cornflower',
        'daisy',
        'poppy',
        'echinacea',
        'rudbeckia',
    ];
    scatter(world, kinds, 34, 0.75).forEach(({ x, y, kind }, i) => {
        const back = (gy - y) / gry;
        addStem(world, {
            at: [x, y],
            kind,
            born: 1 + i * 0.45 + rand(0, 0.3),
            len: rand(85, 185) * (1 + 0.15 * back),
            lean: rand(-0.12, 0.12),
            bend: rand(-1, 1),
            size: sizeOf(kind) * (1.05 - 0.12 * back),
        });
    });
};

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
    events: [{ id: 'butterfly', label: 'butterflies', dur: 12 }],
    when: 'On the site: June to August',
    alt: 'The star under a summer sky with the sun at the top right, small flowers on the star and tall flowers in long grass below, all swaying in a breeze, bees visiting them, and now and then butterflies landing',
    shows: (d) => d.getMonth() >= 5 && d.getMonth() <= 7,

    reset(world) {
        clearStems(world);
        plantOnStar(world);
        startBees(world);
        plantMeadow(world);
    },
    onEvent: sendButterflies,
    sun(world) {
        const { bc, X, Y, s, t } = world;
        // The sun, top right and partly behind the star like the moon: no rays or face, just a white-hot disc, a soft bloom
        // and a wide warm haze around it, breathing very slightly.
        const mx = X(585),
            my = Y(128),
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
        drawStems(world);
        drawInsects(world);
    },
};
