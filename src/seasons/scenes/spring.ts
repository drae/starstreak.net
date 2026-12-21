// Spring.
import { drawBlooms, startBlooms } from '../elements/blooms.ts';
import { plantDaffodils } from '../elements/daffodils.ts';
import { SPRING_SKY } from '../elements/daysky.ts';
import { sizeOf } from '../elements/flowerheads.ts';
import { SPRING_GRASS } from '../elements/ground.ts';
import { drawRain, endShower, startRain, startShower } from '../elements/rain.ts';
import { addStem, clearStems, drawStems, sortStems } from '../elements/stems.ts';
import { pick, rand } from '../../lib/util.ts';
import type { Bloom, Scene } from '../types.ts';
import type { World } from '../world.ts';

// Spring flowers (as in a British spring), seen face-on as they open on the star: [kind, petals, middle].
export const SPRING_FLOWERS: readonly Bloom[] = [
    ['daffodil', '#fbe46a', '#f39a1c'],
    ['daffodil', '#fff6d8', '#f6b21e'],
    ['daffodil', '#fbe46a', '#f7d43a'],
    ['tulip', '#d8283a', '#2a1a2a'],
    ['tulip', '#f07aa0', '#3a2440'],
    ['tulip', '#f6c22a', '#5a3a1a'],
    ['tulip', '#f07a2a', '#3a2020'],
    ['crocus', '#8a5cc8', '#f08a1a'],
    ['crocus', '#b490e6', '#f08a1a'],
    ['crocus', '#f3eefa', '#f08a1a'],
    ['crocus', '#f6c533', '#e8700f'],
];

const plantCrocuses = (world: World) => {
    const { gx, grx, groundAt } = world;
    // Crocuses tucked in among them, some between the daffodils and a couple at the front edge of the clump.
    (
        [
            [-0.75, 0.3],
            [-0.68, 0.05],
            [-0.61, 0.45],
            [-0.535, -0.1],
            [-0.47, 0.35],
            [-0.4, 0.1],
            [-0.36, 0.5],
        ] as const
    ).forEach(([u, dep], i) => {
        const x = gx + grx * (u + rand(-0.01, 0.01));
        addStem(world, {
            at: [x, groundAt(x, dep + rand(-0.05, 0.05))],
            kind: 'crocus',
            col: pick(['#8a5cc8', '#b490e6', '#f3eefa', '#8a5cc8']),
            born: 2 + i * 0.25,
            len: rand(30, 40),
            lean: rand(-0.08, 0.08),
            bend: 0,
            size: sizeOf('crocus'),
        });
    });
};

export const spring: Scene = {
    id: 'spring',
    label: 'Spring',
    kind: 'season',
    tint: ['#3fbf8f', 0.22],
    turf: SPRING_GRASS,
    daySky: SPRING_SKY,
    events: [{ id: 'shower', label: 'rain cloud', dur: 14 }],
    when: 'On the site: March to May',
    alt: 'Daffodils, tulips and crocuses opening on the star above a light patch of grass with a clump of daffodils and crocuses, and a cloud that gathers over it and rains gently, the drops running down the paint',
    shows: (d) => d.getMonth() >= 2 && d.getMonth() <= 4,
    blooms: SPRING_FLOWERS,

    reset(world) {
        clearStems(world);
        plantDaffodils(world, 8, 0.045);
        plantCrocuses(world);
        sortStems(world);
        startRain(world);
        startBlooms(world);
    },
    onEvent: startShower,
    onEventEnd: endShower,
    onStar(world) {
        drawStems(world);
        drawBlooms(world, { rain: world.on('shower') });
        drawRain(world);
    },
};
