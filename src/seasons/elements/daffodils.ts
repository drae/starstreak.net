// A clump of daffodils in the grass, on the left, where the presents and the snowman stand in other seasons.
import { pick, rand } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { sizeOf } from './flowerheads.ts';
import { addStem } from './stems.ts';

/** n daffodils, this far apart (as a part of the ground's half width). */
export const plantDaffodils = (world: World, n: number, apart: number) => {
    const { gx, grx, groundAt } = world;
    for (let i = 0; i < n; i++) {
        const x = gx + grx * (-0.74 + i * apart + rand(-0.015, 0.015)),
            white = Math.random() < 0.25;
        addStem(world, {
            at: [x, groundAt(x, rand(-0.35, 0.25))],
            kind: 'daffodil',
            col: white ? '#fff6d8' : '#fbe46a',
            mid: white ? '#f6b21e' : pick(['#f39a1c', '#f7c43a']),
            born: 1 + i * 0.3 + rand(0, 0.3),
            len: rand(80, 125),
            lean: rand(-0.1, 0.1),
            bend: rand(-1, 1),
            size: sizeOf('daffodil'),
        });
    }
};
