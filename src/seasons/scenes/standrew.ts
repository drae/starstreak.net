// St Andrew's Day.
import { drawJets } from '../elements/jets.ts';
import { drawTufts, plantMeadow } from '../elements/meadow.ts';
import type { Meadow } from '../elements/meadow.ts';
import { drawPaleSun } from '../elements/palesun.ts';
import { drawStems } from '../elements/stems.ts';
import { pick, rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';

/** Thistles' colours: [tuft, deeper]. */
const THISTLES = [
    ['#a764cc', '#5e2d82'],
    ['#bb7fdc', '#6a3592'],
    ['#9452bc', '#4e2470'],
] as const;
// A tall drift of them on the left, a smaller one on the right, and one or two low before the star.
const MEADOW: Meadow = {
    drifts: [
        {
            u: -0.62,
            depth: 0.05,
            wide: 0.24,
            deep: 0.5,
            tall: 200,
            kinds: Array.from({ length: 9 }, () => 'thistle' as const),
            tufts: 6,
        },
        {
            u: 0.68,
            depth: 0.12,
            wide: 0.17,
            deep: 0.42,
            tall: 150,
            kinds: Array.from({ length: 5 }, () => 'thistle' as const),
            tufts: 4,
        },
        { u: 0.12, depth: 0.7, wide: 0.1, deep: 0.08, tall: 66, kinds: ['thistle', 'thistle'], tufts: 2 },
    ],
    greens: ['#57683a', '#4f5e36', '#71824a', '#8b9557', '#a8ab6c'],
    grown() {
        const [col, mid] = pick(THISTLES);
        return { faces: 1, bend: rand(-0.6, 0.6), col, mid };
    },
};

/** Where the sun is (star pixels): low, as it is all day there so late in the year, and under the jets' trails. */
const SUN = [742, 556] as const;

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
    sunlight: { at: SUN, reach: 400, colour: '#fff6e4', edges: 1, warmth: 0.5 },
    events: [{ id: 'saltire', label: 'saltire in the sky', dur: 16 }],
    when: 'On the site: 30 November',
    alt: 'The star under a deep blue sky, a small pale sun low on the right catching its edges, tall thistles in drifts in the grass below, and two jets crossing high above whose white contrails draw a saltire across the blue',
    shows: (d) => d.getMonth() === 10 && d.getDate() === 30,

    reset(world) {
        plantMeadow(world, MEADOW);
    },
    sun: (world) => drawPaleSun(world, SUN, 46, '244,244,236', 0.95),
    sky: drawJets,
    onStar(world) {
        drawTufts(world);
        drawStems(world);
    },
};
