// Easter, early in the morning: a low sun behind the star, spring flowers either side, and painted eggs in the grass.
import { gregorianEaster } from 'date-easter';
import { fillGlow } from '../elements/backdrop.ts';
import { grassBefore, standEggs, WOBBLING } from '../elements/eggs.ts';
import { SPRING_GRASS } from '../elements/ground.ts';
import { bulb, drawTufts, plantMeadow, SPRING_GREENS } from '../elements/meadow.ts';
import type { Meadow } from '../elements/meadow.ts';
import { drawStems } from '../elements/stems.ts';
import type { Scene } from '../types.ts';

const MEADOW: Meadow = {
    drifts: [
        {
            u: -0.7,
            depth: 0,
            wide: 0.15,
            deep: 0.42,
            tall: 122,
            kinds: ['daffodil', 'daffodil', 'crocus', 'daffodil', 'crocus', 'daffodil', 'crocus', 'daffodil', 'crocus'],
            tufts: 4,
        },
        {
            u: 0.73,
            depth: 0.02,
            wide: 0.14,
            deep: 0.42,
            tall: 116,
            kinds: ['daffodil', 'tulip', 'crocus', 'daffodil', 'crocus', 'tulip', 'crocus', 'crocus'],
            tufts: 4,
        },
    ],
    greens: SPRING_GREENS,
    // (Pastel tulips, for the day.)
    grown: (kind) => ({ ...bulb(kind), ...(kind === 'tulip' && { col: '#f7a3c0' }) }),
};
/** Where the sun is (star pixels). */
const SUN = [110, 590] as const;

export const easter: Scene = {
    id: 'easter',
    label: 'Easter',
    kind: 'occasion',
    turf: SPRING_GRASS,
    // Lilac, going to rose and primrose where the sun is coming up.
    daySky: [
        [0, '#a9b9e2'],
        [0.35, '#cdc9e8'],
        [0.6, '#f3d3d8'],
        [0.8, '#fbe3c4'],
        [1, '#f6eed8'],
    ],
    sunlight: { at: SUN, reach: 400, colour: '#ffe0a8', edges: 1, warmth: 0.65 },
    keyFrom: [-900, 420, 520],
    propsOver: true,
    events: [{ id: 'wobble', label: 'egg wobble', dur: WOBBLING }],
    when: 'On the site: Good Friday to Easter Monday, worked out each year',
    alt: 'The star early on a spring morning, a low sun behind it catching its edges, daffodils, tulips and crocuses on either side, and painted eggs lying in the grass that now and then wobble, one after another',
    shows: (d) => {
        // Good Friday to Easter Monday.
        const { month, day } = gregorianEaster(d.getFullYear());
        const diff = Math.round(
            (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
                new Date(d.getFullYear(), month - 1, day).getTime()) /
                86400000,
        );
        return diff >= -2 && diff <= 1;
    },

    reset(world) {
        plantMeadow(world, MEADOW);
    },

    props({ s }, stand) {
        standEggs(stand, s);
    },

    sun(world) {
        const { bc, X, Y, s, t, w } = world,
            x = X(SUN[0]),
            y = Y(SUN[1]),
            far = Math.max(560 * s, w * 0.42) * (1 + 0.015 * Math.sin(t * 0.6)),
            g = bc.createRadialGradient(x, y, 0, x, y, far);
        g.addColorStop(0, 'rgba(255,253,240,1)');
        g.addColorStop((50 * s) / far, 'rgba(255,250,226,0.98)');
        g.addColorStop((62 * s) / far, 'rgba(255,238,190,0.72)');
        g.addColorStop(0.34, 'rgba(255,224,170,0.34)');
        g.addColorStop(1, 'rgba(255,214,170,0)');
        bc.fillStyle = g;
        fillGlow(bc, world, x, y, far);
    },
    onStar(world) {
        grassBefore(world);
        drawTufts(world);
        drawStems(world);
    },
};
