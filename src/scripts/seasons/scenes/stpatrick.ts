// St Patrick's Day.
import type { Bloom, Scene } from '../types.ts';

// Shamrocks: [kind, leaf, deeper].
export const SHAMROCKS: readonly Bloom[] = [
    ['shamrock', '#52c95a', '#1f7a32'],
    ['shamrock', '#66d46a', '#2a8a3a'],
    ['shamrock', '#45bb50', '#18682a'],
];

export const stpatrick: Scene = {
    id: 'stpatrick',
    label: "St Patrick's Day",
    kind: 'occasion',
    tint: ['#22b255', 0.12],
    events: [{ id: 'rainbow', label: 'rainbow', dur: 13 }],
    when: 'On the site: 17 March',
    alt: 'Shamrocks opening on the star above grass dotted with shamrocks, and a rainbow that arcs behind it, gold coins sliding down it into a pot of gold on the grass',
    shows: (d) => d.getMonth() === 2 && d.getDate() === 17,
    blooms: SHAMROCKS,
};
