// St Andrew's Day.
import type { Bloom, Scene } from '../types.ts';

// Thistles: [kind, tuft, deeper].
export const THISTLES: readonly Bloom[] = [
    ['thistle', '#a764cc', '#5e2d82'],
    ['thistle', '#bb7fdc', '#6a3592'],
    ['thistle', '#9452bc', '#4e2470'],
];

export const standrew: Scene = {
    id: 'standrew',
    label: "St Andrew's Day",
    kind: 'occasion',
    events: [{ id: 'saltire', label: 'saltire in the sky', dur: 16 }],
    when: 'On the site: 30 November',
    alt: 'Thistles opening on the star under a deep blue sky, a clump of tall thistles in the grass below, and two jets crossing high above whose white contrails draw a saltire across the blue',
    shows: (d) => d.getMonth() === 10 && d.getDate() === 30,
    blooms: THISTLES,
};
