// Christmas, to Twelfth Night: fairy lights round the star's arms, presents in the snow under the tree, and a sleigh flying past.
import { today } from '../../lib/today.ts';
import { blizzard } from '../elements/blizzard.ts';
import { WINTER_SKY } from '../elements/daysky.ts';
import { SNOW } from '../elements/ground.ts';
import { drawLights, lightStar } from '../elements/lights.ts';
import { standPresents } from '../elements/presents.ts';
import { drawSleigh, standSleigh } from '../elements/sleigh.ts';
import { fallSnow, lieSnow, startSnow } from '../elements/snow.ts';
import { standDrift } from '../elements/snowprops.ts';
import { standTree } from '../elements/xmastree.ts';
import { drawWinterSun, WINTER_SUN } from '../elements/wintersun.ts';
import type { Scene } from '../types.ts';

/** How far on Christmas is, by the visitor's calendar: the presents wrapped, then on the day itself (from six, when
 * he has been) opened, and from Boxing Day to
 * Twelfth Night gone, the tree left on its own. (Wrapped, too, for anyone looking out of season.) */
const stage = (d: Date) => {
    const [month, day] = [d.getMonth(), d.getDate()];
    if (month === 11 && day === 25) return d.getHours() < 6 ? 'wrapped' : 'opened';
    return (month === 11 && day > 25) || (month === 0 && day <= 5) ? 'gone' : 'wrapped';
};

export const christmas: Scene = {
    id: 'christmas',
    label: 'Christmas',
    kind: 'season',
    turf: SNOW,
    daySky: WINTER_SKY,
    // (Less of both than in Winter: here the fairy lights are what lights it.)
    sunlight: { at: WINTER_SUN, reach: 420, colour: '#eef6ff', edges: 0.7, warmth: 0.25 },
    rime: 0.75,
    // (More from the side than most: it gives the presents a bright side and a dark one.)
    keyFrom: [-900, 620, 420],
    events: [{ id: 'sleigh', label: 'sleigh', dur: 7.5, skip: (d) => stage(d) !== 'wrapped' }, blizzard],
    when: '1st December–5th January',
    alt: 'The star in the snow under a pale sun, frost on its glass and fairy lights wound round its arms, colouring the glass about them, with a Christmas tree with baubles, lights and a gold star on the snowy ground below, presents under it (opened on Christmas Day, their paper all about, and after it gone), and until then a sleigh flying past behind it',
    // (To Twelfth Night; New Year comes first.)
    shows: (d) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 5),

    reset: (world) => startSnow(world),
    // (The tree stands in front of the star.)
    propsOver: true,
    props({ s }, stand) {
        standDrift(stand);
        standTree(stand);
        standSleigh(stand);
        const now = stage(today());
        if (now !== 'gone') standPresents(stand, s, now === 'opened');
    },
    sun: drawWinterSun,
    behindEvents(world) {
        drawSleigh(world);
        lightStar(world);
    },
    onStar(world) {
        lieSnow(world);
        drawLights(world);
    },
    particles: fallSnow,
};
