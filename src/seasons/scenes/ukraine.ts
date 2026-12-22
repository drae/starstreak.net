// Ukraine's Independence Day: its flags flying over tall sunflowers at sunset, the sky blue over gold as they are, a breeze rolling
// over them.
import { drawSunflowers, plantSunflowers } from '../elements/sunflowers.ts';
import { standFlags } from '../elements/flags.ts';
import { fillGlow } from '../elements/backdrop.ts';
import type { Scene } from '../types.ts';

export const ukraine: Scene = {
    id: 'ukraine',
    label: "Ukraine's Independence Day",
    kind: 'occasion',
    // The sun going down between its legs.
    sunlight: { at: [397, 712], reach: 300, colour: '#ffdf8c', edges: 1, warmth: 0.6 },
    turf: {
        base: '#8fae48',
        blobs: ['#7c9c3c', '#a9ba4c', '#c9b944'],
        sway: 0.8,
        grass: { n: 260, len: [6, 15], cols: ['#5f8a34', '#7aa042', '#94b04e'], wd: 1.1 },
    },
    // (Blue above and gold below, as the flag, by way of a pale peach.)
    daySky: [
        [0, '#4f80bd'],
        [0.3, '#7ba3cf'],
        [0.45, '#b0c7d6'],
        [0.53, '#ecdcbc'],
        [0.6, '#f7d88e'],
        [0.78, '#f3d79a'],
        [1, '#f1deb4'],
    ],
    skyline: 0.6,
    events: [{ id: 'rolling', label: 'a breeze through the sunflowers', dur: 14 }],
    when: 'On the site: 24 August',
    alt: 'The star above a patch of tall sunflowers at sunset, the sky soft blue above and gold below, two big blue and yellow flags of Ukraine flying from poles among them on the left, one of them behind the star, and now and then a breeze that rolls across them in waves',
    shows: (d) => d.getMonth() === 7 && d.getDate() === 24,

    props: standFlags,
    propsOver: true,
    reset: plantSunflowers,
    // Going down behind the sunflowers, between the star's legs.
    sun(world) {
        const { bc, X, Y, s, t } = world,
            x = X(397),
            y = Y(712),
            R = 62 * s,
            far = R * 7 * (1 + 0.02 * Math.sin(t * 0.6)),
            haze = bc.createRadialGradient(x, y, R * 0.5, x, y, far);
        haze.addColorStop(0, 'rgba(255,240,190,0.7)');
        haze.addColorStop(0.2, 'rgba(255,222,140,0.32)');
        haze.addColorStop(0.55, 'rgba(255,200,104,0.1)');
        haze.addColorStop(1, 'rgba(255,190,80,0)');
        bc.fillStyle = haze;
        fillGlow(bc, world, x, y, far);
        const disc = bc.createRadialGradient(x, y, 0, x, y, R);
        disc.addColorStop(0, '#fffdf0');
        disc.addColorStop(0.75, '#fff0b8');
        disc.addColorStop(0.95, 'rgba(255,222,130,0.95)');
        disc.addColorStop(1, 'rgba(255,222,130,0)');
        bc.fillStyle = disc;
        bc.beginPath();
        bc.arc(x, y, R, 0, Math.PI * 2);
        bc.fill();
    },
    behindEvents: (world) => drawSunflowers(world, false),
    onStar: (world) => drawSunflowers(world, true),
};
