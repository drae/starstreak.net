// St Andrew's Day.
import { drawBlooms, startBlooms } from '../elements/blooms.ts';
import { sizeOf } from '../elements/flowerheads.ts';
import { drawJets } from '../elements/jets.ts';
import { addStem, clearStems, drawStems, sortStems } from '../elements/stems.ts';
import { pick, rand } from '../../lib/util.ts';
import type { Bloom, Scene } from '../types.ts';

// Thistles: [kind, tuft, deeper].
const THISTLES: readonly Bloom[] = [
    ['thistle', '#a764cc', '#5e2d82'],
    ['thistle', '#bb7fdc', '#6a3592'],
    ['thistle', '#9452bc', '#4e2470'],
];

export const standrew: Scene = {
    id: 'standrew',
    label: "St Andrew's Day",
    kind: 'occasion',
    turf: {
        base: '#93a05e',
        blobs: ['#7f8f4e', '#a3a868', '#8a8a50', '#9aa862'],
        sway: 0.8,
        grass: { n: 340, len: [5, 13], cols: ['#6f8440', '#87944c', '#9da458', '#7a7a40', '#98a65e'], wd: 1.1 },
    },
    daySky: [
        [0, '#2f6fbd'],
        [0.5, '#6c9fd6'],
        [0.82, '#c2d6e8'],
        [1, '#e6e8e0'],
    ],
    events: [{ id: 'saltire', label: 'saltire in the sky', dur: 16 }],
    when: 'On the site: 30 November',
    alt: 'Thistles opening on the star under a deep blue sky, a clump of tall thistles in the grass below, and two jets crossing high above whose white contrails draw a saltire across the blue',
    shows: (d) => d.getMonth() === 10 && d.getDate() === 30,
    blooms: THISTLES,

    reset(world) {
        const { gx, grx, groundAt } = world;
        clearStems(world);
        // A clump of tall thistles on the left of the ground, where the other scenes' clumps stand.
        (
            [
                [-0.76, 0.15, 115],
                [-0.68, -0.3, 150],
                [-0.6, 0.35, 100],
                [-0.53, -0.05, 135],
                [-0.46, 0.25, 110],
            ] as const
        ).forEach(([u, dep, len], i) => {
            const x = gx + grx * (u + rand(-0.01, 0.01)),
                c = pick(THISTLES);
            addStem(world, {
                at: [x, groundAt(x, dep)],
                kind: 'thistle',
                col: c[1],
                mid: c[2],
                born: 1.2 + i * 0.4,
                len: len * rand(0.92, 1.08),
                lean: rand(-0.08, 0.08),
                bend: rand(-0.6, 0.6),
                size: sizeOf('thistle'),
            });
        });
        sortStems(world);
        startBlooms(world);
    },
    sky: drawJets,
    onStar(world) {
        drawStems(world);
        drawBlooms(world);
    },
};
