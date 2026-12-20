// New Year.
import type { Scene } from './types.ts';

export const newyear: Scene = {
    id: 'newyear',
    label: 'New Year',
    kind: 'occasion',
    night: true,
    events: [{ id: 'message', label: 'firework message', dur: 8.5 }],
    when: 'On the site: 31 December and 1 January',
    alt: 'The star at night over snowy ground, where a snowman in a party hat stands by a snowdrift and a little tree with a single bauble, with fireworks bursting into the digits of the new year in an arc over its top',
    shows: (d) => (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() === 1),
    // Firework colours (r,g,b).
    fireworks: ['255,214,120', '255,246,220', '180,210,255', '255,170,90', '230,200,255'],
};
