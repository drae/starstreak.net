// Midsummer.
import type { Scene } from '../types.ts';

export const midsummer: Scene = {
    id: 'midsummer',
    label: 'Midsummer',
    kind: 'occasion',
    events: [{ id: 'seeds', label: 'dandelion seeds', dur: 12 }],
    when: 'On the site: 21 June, the longest day',
    alt: 'The star in the low gold light of a midsummer evening, ox-eye daisies opening on it, long grass below with daisies and dandelion clocks, fireflies blinking, and now and then a breeze that lifts the seeds off the clocks and floats them away',
    shows: (d) => d.getMonth() === 5 && d.getDate() === 21,
    // Ox-eye daisies on the star.
    blooms: [['daisy', '#fbfbf6', '#f2c230']],
};
