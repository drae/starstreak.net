// Christmas.
import type { Scene } from './types.ts';
import { blizzard } from './shared/blizzard.ts';

export const christmas: Scene = {
    id: 'christmas',
    label: 'Christmas',
    kind: 'season',
    events: [{ id: 'sleigh', label: 'sleigh', dur: 7.5 }, blizzard],
    when: 'On the site: 1 to 26 December; the presents are gone on Boxing Day',
    alt: 'The star in the snow wearing a floppy Santa hat, presents on the snowy ground below, and a sleigh flying past behind it',
    shows: (d) => d.getMonth() === 11 && d.getDate() <= 26,
};
