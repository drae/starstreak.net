// The pines on the banks of Canada Day's lake, and their reflections in it.
import { Group } from 'three';
import { rand } from '../../lib/util.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';
import { conifer, coniferStuff, makeConifer } from './conifers.ts';
import { BANKS } from './lake.ts';

// Each: on which bank and where along it (-1 to 1), how tall (times), its shape (of three), and how near (0: the far row, 1).
const PINES: readonly (readonly [bank: 0 | 1, along: number, tall: number, shape: number, near: 0 | 1])[] = [
    [0, -0.42, 0.78, 1, 0],
    [0, 0.12, 0.86, 2, 0],
    [0, 0.62, 0.6, 0, 0],
    [0, -0.78, 0.6, 0, 1],
    [0, -0.16, 1, 0, 1],
    [0, 0.4, 0.72, 1, 1],
    [1, 0.3, 0.7, 2, 0],
    [1, -0.45, 0.46, 1, 1],
    [1, 0.02, 0.78, 1, 1],
    [1, 0.62, 0.54, 0, 1],
];
// The tallest one's height, and the reach of its boughs (star pixels).
const TALL = 300,
    REACH = 74;

export const standPines = (world: World, stand: Stand) => {
    const { gx, grx, s, starX } = world,
        // (Smaller where the lake is.)
        size = Math.min(1, grx / s / 620),
        shapes = [REACH, REACH * 1.12, REACH * 0.92].map((reach) => makeConifer(TALL, reach)),
        HAZE = '#7d93a4',
        rows = [0.16, 0].map((thick) => ({
            real: coniferStuff(HAZE, thick),
            mirrored: coniferStuff('#5d7392', 0.25, 0.45),
        }));
    PINES.forEach(([bank, along, tall, shape, near], i) => {
        const { u, v, wide } = BANKS[bank],
            tree = new Group(),
            real = conifer(shapes[shape], rows[near].real),
            mirrored = conifer(shapes[shape], rows[near].mirrored),
            lean = rand(-0.02, 0.02);
        mirrored.scale.y = -0.42;
        mirrored.position.y = -9;
        tree.add(mirrored, real);
        const k = tall * size;
        tree.scale.set(i % 2 ? k : -k, k, k);
        stand(tree, starX(gx + (u + along * wide) * grx), {
            depth: v / Math.sqrt(1 - (u + along * wide) ** 2) + 0.03 * near,
            zk: 60,
            step({ t }) {
                real.rotation.z = lean + 0.012 * breeze(t, along * 300 + bank * 500) * Math.sin(t * 0.9 + i);
            },
        });
    });
};
