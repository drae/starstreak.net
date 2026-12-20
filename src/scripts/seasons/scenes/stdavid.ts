// St David's Day.
import type { Scene } from './types.ts';
import { SPRING_FLOWERS } from './spring.ts';

export const stdavid: Scene = {
    id: 'stdavid',
    label: "St David's Day",
    kind: 'occasion',
    tint: ['#3fbf8f', 0.18],
    events: [{ id: 'dragon', label: 'dragon', dur: 11.5 }],
    when: 'On the site: 1 March',
    alt: 'Daffodils opening on the star above a patch of grass with a clump of daffodils and a row of leeks, and a red Welsh dragon flying past behind it',
    shows: (d) => d.getMonth() === 2 && d.getDate() === 1,
    // Daffodils on the star.
    blooms: SPRING_FLOWERS.filter((f) => f[0] === 'daffodil'),
};
