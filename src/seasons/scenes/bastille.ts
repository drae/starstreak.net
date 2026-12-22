// Bastille Day: rows of lavender under a bright Provencal sky, and a flypast in blue, white and red.
import { fillGlow } from '../elements/backdrop.ts';
import { drawFlypast, PATROUILLE, standJets } from '../elements/flypast.ts';
import { drawLavender, plantLavender } from '../elements/lavender.ts';
import type { Scene } from '../types.ts';

export const bastille: Scene = {
    id: 'bastille',
    label: 'Bastille Day',
    kind: 'occasion',
    // The sun, high on the right.
    sunlight: { at: [980, -200], reach: 520, colour: '#fffbe6', edges: 1, warmth: 0.4 },
    // (Dry, pale earth.)
    turf: { base: '#cdb394', blobs: ['#bf9f7c', '#d9c4a4', '#b9a07a', '#a9ad78'], sway: 0 },
    // (Deep enough for white smoke to show.)
    daySky: [
        [0, '#2f7fd0'],
        [0.4, '#5fa3e0'],
        [0.82, '#b9d8ee'],
        [1, '#e9ecdf'],
    ],
    events: [{ id: 'flypast', label: 'blue, white and red smoke', dur: 25 }],
    when: 'On the site: 14 July',
    alt: 'The star under a bright blue sky over rows of lavender, and now and then three jets that come low over the horizon from far off, then fly over the left arm of the star, its tip and its right arm, trailing blue, white and red smoke',
    shows: (d) => d.getMonth() === 6 && d.getDate() === 14,

    props: (_, stand) => standJets(stand, 'flypast', PATROUILLE),
    reset: plantLavender,
    sun(world) {
        // High on the right, off the page: only its brightness.
        const { bc, w } = world,
            x = w * 0.96,
            y = -30,
            r = Math.max(260, w * 0.36),
            glow = bc.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, 'rgba(255,252,232,0.9)');
        glow.addColorStop(0.3, 'rgba(255,248,220,0.4)');
        glow.addColorStop(1, 'rgba(255,248,220,0)');
        bc.fillStyle = glow;
        fillGlow(bc, world, x, y, r);
    },
    sky(world) {
        if (world.ev?.name === 'flypast') drawFlypast(world, world.ev, PATROUILLE);
    },
    afterGround: drawLavender,
};
