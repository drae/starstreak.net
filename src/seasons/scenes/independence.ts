// Independence Day: the last of a hot summer's dusk over long grass, fireflies in it; and now and then, as fireworks go up in red,
// white and blue, the star turns into the Stars and Stripes for a while.
import { drawFireflies, resetFireflies } from '../elements/fireflies.ts';
import { drawFireworks, fireLight, fireOnGround, fireworksOf, resetFireworks } from '../elements/fireworks.ts';
import { rand } from '../../lib/util.ts';
import { FLAG } from '../star/moves/flag.ts';
import type { Scene } from '../types.ts';

// Firework colours (r,g,b).
const COLOURS = ['255,58,64', '255,250,244', '84,128,255'];

export const independence: Scene = {
    id: 'independence',
    label: 'Independence Day',
    kind: 'occasion',
    // The last of the dusk, low behind it.
    sunlight: { at: [397, 900], reach: 240, colour: '#ff9c62', edges: 0.8, warmth: 0.3, glass: 0.6 },
    night: true,
    nightSky: [
        [0, '#0c1334'],
        [0.3, '#222b5c'],
        [0.55, '#5a406e'],
        [0.76, '#a85a62'],
        [0.9, '#d98a5c'],
        [1, '#d98a5c'],
    ],
    turf: {
        base: '#2c3a22',
        blobs: ['#24311d', '#36452a', '#3e4a2a'],
        sway: 0.8,
        grass: { n: 380, len: [12, 30], cols: ['#2f4422', '#3b5229', '#4a5c2e', '#5c6536'], wd: 1.2 },
    },
    events: [{ id: 'july4', label: 'fireworks, and the star in stars and stripes', dur: FLAG, move: 'stripes' }],
    when: 'On the site: 4 July',
    alt: 'The star at dusk on a warm summer evening over long grass, fireflies blinking, and now and then fireworks bursting in red, white and blue as the star turns into the Stars and Stripes, its middle star blue with fifty white stars and its arms striped red and white, and ripples like a flag',
    shows: (d) => d.getMonth() === 6 && d.getDate() === 4,

    reset(world) {
        resetFireflies(world);
        resetFireworks(world);
    },
    // (Before the ground, which they go up from behind.)
    sky(world) {
        const st = fireworksOf(world),
            on = world.on('july4');
        // Between shows none goes up, but any still in the air burn out.
        if (on < 0.05) st.next = world.t + 0.1;
        // (Red, white and blue by turns.)
        drawFireworks(world, [COLOURS[Math.floor(world.t / 0.3) % 3]], () => rand(0.18, 0.42), [
            'peony',
            'peony',
            'ring',
            'crackle',
        ]);
    },
    afterGround: (world) => fireOnGround(world, 0.24),
    behindEvents: fireLight,
    front: drawFireflies,
};
