// Autumn.
import type { Scene } from '../types.ts';

// The falling leaves' colours.
export const LEAF = ['#c2410c', '#d97706', '#b91c1c', '#ea580c', '#a16207'];

export const autumn: Scene = {
    id: 'autumn',
    label: 'Autumn',
    kind: 'season',
    events: [{ id: 'gust', label: 'gust', dur: 5.5 }],
    when: 'On the site: September to November',
    alt: 'Leaves falling on the star and the short grass below, where the flowers are dying back, and gusts that blow them off and ripple the paint',
    shows: (d) => d.getMonth() >= 8 && d.getMonth() <= 10,
};
