// Spring.
import type { Bloom, Scene } from '../types.ts';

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

export const spring: Scene = {
    id: 'spring',
    label: 'Spring',
    kind: 'season',
    tint: ['#3fbf8f', 0.22],
    events: [{ id: 'shower', label: 'rain cloud', dur: 14 }],
    when: 'On the site: March to May',
    alt: 'Daffodils, tulips and crocuses opening on the star above a light patch of grass with a clump of daffodils and crocuses, and a cloud that gathers over it and rains gently, the drops running down the paint',
    shows: (d) => d.getMonth() >= 2 && d.getMonth() <= 4,
    blooms: SPRING_FLOWERS,
};
