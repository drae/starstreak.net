// Settings for the seasonal star: what it loads, how it looks, how long things take.

export const SPLASH = '/splash.jpg';
// The paint splatter's data, made offline by scripts/make-splat.mjs from the splash and the pieces:
// a map of when each spot of paint lands, and the colours, flicks and larger drops.
export const SPLAT_MAP = '/splat.png',
    SPLAT_DATA = '/splat.json';
// How much of the white in the star shows: it is frosted glass, over a blurred copy of the sky behind it.
export const GLASS = 0.2,
    GLASS_NIGHT = 0.07;
// The sequence: the star alone first, then its scene fades in, stays a while and fades out again.
// Seconds: FIRST alone at the start, FADE in or out, HOLD on show, ALONE between showings; TOUR_* when touring every scene.
// Neither ends mid-animation: once HOLD is up the scene plays one more full round of its events (not when touring), then
// stays until all is still (SETTLE seconds of nothing playing), and the
// star alone plays one move of its own (MOVE_IN after the fade), then rests, and ALONE is only the least it stays.
// The star's moves (seconds), and the order the menu's run of them goes in (ending with its rise and flying apart).
export const MOVE_DUR = {
    flip: 3,
    ripple: 3,
    breathe: 2.8,
    tilt: 5,
    spin: 4.8,
    tap: 2.4,
    dolly: 5,
    explode: 6,
    glint: 3.3,
    tide: 10,
    constellation: 8,
    splat: 6.8,
};
export const STAR_RUN = [
    'tilt',
    'breathe',
    'tap',
    'ripple',
    'flip',
    'spin',
    'dolly',
    'glint',
    'tide',
    'constellation',
    'splat',
    'explode',
    'relief',
];
export const SEQ = { FIRST: 5, FADE: 0.9, HOLD: 90, ALONE: 8, TOUR_HOLD: 40, TOUR_ALONE: 5, SETTLE: 2.5, MOVE_IN: 1.5 };
// A bright rim along the glass edges (0 = none).
export const RIM = 0;

/** The night sky, top to bottom, where a scene has none of its own (its nightSky). */
export const NIGHT_SKY = [
    [0, '#081028'],
    [1, '#1c2b57'],
] as const;
