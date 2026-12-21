// Winter.
import { blizzard } from '../elements/blizzard.ts';
import { WINTER_SKY } from '../elements/daysky.ts';
import { SNOW } from '../elements/ground.ts';
import { fallSnow, lieSnow, startSnow } from '../elements/snow.ts';
import { standDrift, standSnowman } from '../elements/snowprops.ts';
import type { Scene } from '../types.ts';

export const winter: Scene = {
    id: 'winter',
    label: 'Winter',
    kind: 'season',
    turf: SNOW,
    daySky: WINTER_SKY,
    events: [blizzard],
    when: 'On the site: 27 to 30 December, and 2 January to February',
    alt: 'The star with snow settling on its edges above a patch of snowy ground with drifts and a snowman, and now and then a blizzard',
    // (Christmas and New Year come first.)
    shows: (d) => d.getMonth() === 11 || d.getMonth() <= 1,

    reset: (world) => startSnow(world),
    props(_, stand) {
        standDrift(stand);
        standSnowman(stand);
    },
    onStar: lieSnow,
    particles: fallSnow,
};
