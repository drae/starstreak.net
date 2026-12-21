// Summer.
import type { Scene } from '../types.ts';

export const summer: Scene = {
    id: 'summer',
    label: 'Summer',
    kind: 'season',
    events: [{ id: 'butterfly', label: 'butterflies', dur: 12 }],
    when: 'On the site: June to August',
    alt: 'The star under a summer sky with the sun at the top right, small flowers on the star and tall flowers in long grass below, all swaying in a breeze, bees visiting them, and now and then butterflies landing',
    shows: (d) => d.getMonth() >= 5 && d.getMonth() <= 7,
};
