// Spring: bulbs in flower, a soft sun, and showers.
import { SPRING_SKY } from '../elements/daysky.ts';
import { sizeOf } from '../elements/flowerheads.ts';
import type { FlowerKind } from '../elements/flowerheads.ts';
import { SPRING_GRASS } from '../elements/ground.ts';
import { drawLanding, startLanding } from '../elements/landing.ts';
import { bulb, drawTufts, plantMeadow, SPRING_GREENS } from '../elements/meadow.ts';
import type { Meadow } from '../elements/meadow.ts';
import { drawPaleSun } from '../elements/palesun.ts';
import { drawRain, startRain } from '../elements/rain.ts';
import { addStem, drawStems, sortStems, stemsOf } from '../elements/stems.ts';
import { pick, rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

const MEADOW: Meadow = {
    drifts: [
        {
            u: -0.62,
            depth: 0,
            wide: 0.25,
            deep: 0.5,
            tall: 150,
            kinds: [
                'daffodil',
                'tulip',
                'daffodil',
                'daffodil',
                'tulip',
                'daffodil',
                'crocus',
                'daffodil',
                'tulip',
                'crocus',
                'daffodil',
                'daffodil',
                'crocus',
                'tulip',
                'crocus',
            ],
            tufts: 5,
        },
        {
            u: 0.67,
            depth: 0.12,
            wide: 0.17,
            deep: 0.42,
            tall: 132,
            kinds: ['tulip', 'tulip', 'daffodil', 'tulip', 'crocus', 'tulip', 'daffodil', 'crocus', 'crocus'],
            tufts: 4,
        },
        { u: 0.12, depth: 0.7, wide: 0.13, deep: 0.1, tall: 40, kinds: ['crocus', 'crocus', 'crocus'], tufts: 1 },
    ],
    greens: SPRING_GREENS,
    grown: bulb,
};
/** Blossom. */
const PETALS = [
    ['#ffd3e0', '#e58fae'],
    ['#f9b3c9', '#d2688f'],
] as const;
/** Where the sun is (star pixels). */
const SUN = [662, 118] as const;

/** After a shower: a few more flowers come up in the open grass (up to so many altogether). */
const MOST = MEADOW.drifts.reduce((n, d) => n + d.kinds.length, 0) + 8;
const sprout = (world: World) => {
    const { gx, grx, t, groundAt } = world;
    for (let i = 0; i < 2 && stemsOf(world).length < MOST; i++) {
        const x = gx + grx * rand(-0.3, 0.42),
            kind: FlowerKind = pick(['crocus', 'crocus', 'daffodil']);
        addStem(world, {
            at: [x, groundAt(x, rand(0.1, 0.75))],
            kind,
            born: t + 0.4 + i * 0.7,
            len: rand(62, 82),
            lean: rand(-0.1, 0.1),
            bend: rand(-1, 1),
            size: sizeOf(kind) * 0.9,
            ...bulb(kind),
        });
    }
    sortStems(world);
};

export const spring: Scene = {
    id: 'spring',
    label: 'Spring',
    kind: 'season',
    turf: SPRING_GRASS,
    daySky: SPRING_SKY,
    sunlight: { at: SUN, reach: 360, colour: '#fff8dc', edges: 0.85, warmth: 0.4 },
    events: [{ id: 'shower', label: 'rain cloud', dur: 14 }],
    when: 'On the site: March to May',
    alt: 'The star in soft spring sunshine above daffodils, tulips and crocuses in drifts in the grass, blossom coming down on it, and a cloud that gathers over it and rains gently, the drops running down the paint and a few more flowers coming up after',
    shows: (d) => d.getMonth() >= 2 && d.getMonth() <= 4,

    reset(world) {
        plantMeadow(world, MEADOW);
        startLanding(world);
        startRain(world);
    },
    onEventEnd: sprout,
    sun: (world) => drawPaleSun(world, SUN, 62, '255,249,226', 0.9 - 0.3 * world.on('shower')),
    onStar(world) {
        drawTufts(world);
        drawStems(world);
        drawLanding(world, PETALS);
        drawRain(world);
    },
};
