// The King's Official Birthday: The Mall in June, lined with Union Flags; and now and then the Red Arrows come over the end of the
// road, their smoke glowing through the star's glass.
import { fillGlow } from '../elements/backdrop.ts';
import { drawFlypast, RED_ARROWS, standJets } from '../elements/flypast.ts';
import { lineMall } from '../elements/mall.ts';
import type { Scene } from '../types.ts';

// How long into the event the jets come over the horizon (seconds).
const WAIT = 2;

export const kingsday: Scene = {
    id: 'kingsday',
    label: "The King's Official Birthday",
    kind: 'occasion',
    // The sun, high on the left.
    sunlight: { at: [-190, -200], reach: 520, colour: '#fffbe6', edges: 1, warmth: 0.4 },
    // (The Mall's red road, faded by the sun.)
    turf: { base: '#b98f86', blobs: ['#ad8379', '#c49c92', '#b2887f'], sway: 0 },
    // (Deep enough for white smoke to show.)
    daySky: [
        [0, '#3f86cf'],
        [0.4, '#72abdf'],
        [0.82, '#c2dcee'],
        [1, '#eceadd'],
    ],
    events: [{ id: 'redarrows', label: 'a flypast in red, white and blue', dur: 25 }],
    when: 'On the site: the second Saturday in June',
    alt: 'The star over the red road of The Mall under a bright blue sky, big Union Flags hanging from white poles in a row down each side of it, away to the horizon; and now and then nine red jets come low over the end of the road, then fly over the star and away, trailing red, white and blue smoke that glows through its frosted glass',
    shows: (d) => d.getMonth() === 5 && d.getDay() === 6 && d.getDate() > 7 && d.getDate() < 15,

    props(world, stand) {
        lineMall(world, stand);
        standJets(stand, 'redarrows', RED_ARROWS, WAIT);
    },
    sun(world) {
        // High on the left, off the page: only its brightness.
        const { bc, w } = world,
            x = w * 0.05,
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
        const { ev } = world;
        if (ev?.name === 'redarrows') drawFlypast(world, { start: ev.start + WAIT, dur: ev.dur - WAIT }, RED_ARROWS);
    },
};
