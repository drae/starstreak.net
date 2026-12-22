// St Patrick's Day.
import { drawClover, plantClover } from '../elements/clover.ts';
import type { Patch } from '../elements/clover.ts';
import { SPRING_SKY } from '../elements/daysky.ts';
import { drawGlints, glowGold, potAt, standPot } from '../elements/gold.ts';
import { SPRING_GRASS } from '../elements/ground.ts';
import { drawRainbow, rainbowOn } from '../elements/rainbow.ts';
import type { Scene } from '../types.ts';

// Shamrocks: a big patch on the left, smaller ones across the front, and more about the feet of the pot of gold.
const patches = (pot: number): readonly Patch[] => [
    [-0.58, 0.1, 0.25, 0.42, 36],
    [-0.12, 0.62, 0.13, 0.16, 13],
    [0.25, 0.25, 0.12, 0.2, 13],
    [pot - 0.2, 0.55, 0.11, 0.16, 14],
    [pot, 0.86, 0.14, 0.1, 17],
];

export const stpatrick: Scene = {
    id: 'stpatrick',
    label: "St Patrick's Day",
    kind: 'occasion',
    turf: SPRING_GRASS,
    daySky: SPRING_SKY,
    // (The sun is out of the picture: a rainbow is never on the same side as it.)
    sunlight: { at: [820, -60], reach: 520, colour: '#fff3c8', edges: 0.9, warmth: 0.5 },
    events: [{ id: 'rainbow', label: 'rainbow', dur: 13 }],
    when: 'On the site: 17 March',
    alt: 'The star in spring sunshine above patches of shamrocks in the grass, a pot of gold standing among them, and now and then a rainbow that sweeps past the star, whose glass and edges catch its colours, and comes down in the gold, which lights up',
    shows: (d) => d.getMonth() === 2 && d.getDate() === 17,

    keyFrom: [700, 620, 700],
    props: standPot,
    reset: (world) => plantClover(world, patches(potAt(world))),
    // (The gold always shines a little, and lights up when the rainbow comes down to it.)
    afterGround: (world) => glowGold(world, 0.22 + 0.78 * rainbowOn(world)),
    behindEvents: drawRainbow,
    ground(world) {
        drawClover(world);
        drawGlints(world, rainbowOn(world));
    },
};
