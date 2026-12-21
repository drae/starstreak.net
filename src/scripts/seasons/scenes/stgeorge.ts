// St George's Day.
import type { Bloom, Scene } from '../types.ts';

// Red roses, seen face-on: [kind, petals, deeper].
export const ROSES: readonly Bloom[] = [
    ['rose', '#e0283a', '#7a0a18'],
    ['rose', '#d01c30', '#6a0814'],
    ['rose', '#ea3a48', '#8a1020'],
];

export const stgeorge: Scene = {
    id: 'stgeorge',
    label: "St George's Day",
    kind: 'occasion',
    events: [{ id: 'petals', label: 'breeze', dur: 9 }],
    when: 'On the site: 23 April',
    alt: "Red roses opening on the star, a long St George's pennant flying from the edge of its top point, a rose bush in the grass below, and now and then a strong breeze that streams the pennant out and lifts petals off the roses",
    shows: (d) => d.getMonth() === 3 && d.getDate() === 23,
    blooms: ROSES,
};
