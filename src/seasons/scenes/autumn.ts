// Autumn.
import type { FlowerKind } from '../elements/flowerheads.ts';
import { sizeOf } from '../elements/flowerheads.ts';
import { drawLeaves, startLeaves } from '../elements/leaves.ts';
import { addStem, clearStems, drawStems, scatter } from '../elements/stems.ts';
import { rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

// The last flowers in the short grass, dying back.
const plantLast = (world: World) => {
    const { gx, grx, groundAt } = world;
    const kinds: FlowerKind[] = [
        'bronze',
        'seedhead',
        'aster',
        'plume',
        'bronze',
        'aster',
        'plume',
        'seedhead',
        'aster',
        'plume',
    ];
    scatter(world, kinds, 30, 0.7).forEach(({ x, y, kind }) => {
        addStem(world, {
            at: [x, y],
            kind,
            dry: true,
            droop: (Math.random() < 0.5 ? -1 : 1) * rand(0.06, 0.26),
            born: -10,
            len: kind === 'plume' ? rand(130, 180) : rand(75, 150),
            lean: rand(-0.1, 0.1),
            bend: rand(-1, 1),
            size: sizeOf(kind),
        });
    });
    // Two clumps still in flower.
    (
        [
            [-0.5, 0.3],
            [0.48, 0.15],
        ] as const
    ).forEach(([u, dep]) => {
        for (let j = 0; j < 3; j++) {
            const x = gx + grx * u + (j - 1) * 13,
                kind = j === 1 ? 'bronze' : 'aster';
            addStem(world, {
                at: [x, groundAt(x, dep + j * 0.12)],
                kind,
                dry: true,
                fresh: true,
                droop: rand(-0.12, 0.12),
                born: -10,
                len: rand(85, 125),
                lean: (j - 1) * 0.12,
                bend: rand(-1, 1),
                size: sizeOf(kind) * 1.1,
            });
        }
    });
};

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
    // A muted grey-blue, warming a little towards the ground.
    daySky: [
        [0, '#aebccb'],
        [0.5, '#cbd4dc'],
        [0.82, '#e3e2dc'],
        [1, '#ece4d4'],
    ],
    events: [{ id: 'gust', label: 'gust', dur: 5.5 }],
    when: 'On the site: September to November',
    alt: 'Leaves falling on the star and the short grass below, where the flowers are dying back, and gusts that blow them off and ripple the paint',
    shows: (d) => d.getMonth() >= 8 && d.getMonth() <= 10,

    reset(world) {
        clearStems(world);
        plantLast(world);
        startLeaves(world);
    },
    onStar: (world) => drawStems(world),
    particles: drawLeaves,
};
