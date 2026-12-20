// Bonfire Night.
import type { Scene } from './types.ts';

export const bonfire: Scene = {
    id: 'bonfire',
    label: 'Bonfire Night',
    kind: 'occasion',
    night: true,
    events: [{ id: 'finale', label: 'finale', dur: 4.5 }],
    when: 'On the site: 5 November',
    alt: 'The star at night above a bonfire, with fireworks and embers rising',
    shows: (d) => d.getMonth() === 10 && d.getDate() === 5,
    // Firework colours (r,g,b).
    fireworks: ['255,90,80', '255,170,70', '80,220,190', '200,120,255', '255,230,90', '110,170,255'],
};
