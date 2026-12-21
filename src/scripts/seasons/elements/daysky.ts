// Daytime skies shared by several scenes, top to bottom: [stop, colour].
import type { Scene } from '../types.ts';

type Sky = NonNullable<Scene['daySky']>;

/** Spring: a paler, softer blue than summer's. */
export const SPRING_SKY: Sky = [
    [0, '#9fc6e6'],
    [0.5, '#c4def0'],
    [0.82, '#e6eff0'],
    [1, '#eef0e2'],
];
/** Winter: a cold, overcast blue-grey, lightening towards the snow. */
export const WINTER_SKY: Sky = [
    [0, '#bccad8'],
    [0.5, '#d5dee7'],
    [0.82, '#e9eef3'],
    [1, '#f2f5f8'],
];
