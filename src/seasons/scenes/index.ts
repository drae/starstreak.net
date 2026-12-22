// Every scene. To add one: write its file in this folder, then list it below (and in DATE_ORDER, and in YEAR_ORDER for
// its place in the menu).
import { winter } from './winter.ts';
import { christmas } from './christmas.ts';
import { spring } from './spring.ts';
import { summer } from './summer.ts';
import { midsummer } from './midsummer.ts';
import { autumn } from './autumn.ts';
import { newyear } from './newyear.ts';
import { stdavid } from './stdavid.ts';
import { stpatrick } from './stpatrick.ts';
import { stgeorge } from './stgeorge.ts';
import { easter } from './easter.ts';
import { standrew } from './standrew.ts';
import { midwinter } from './midwinter.ts';
import { halloween } from './halloween.ts';
import { bonfire } from './bonfire.ts';
import { remembrance } from './remembrance.ts';
import { anzac } from './anzac.ts';
import { kingsday } from './kingsday.ts';
import { canada } from './canada.ts';
import { independence } from './independence.ts';
import { bastille } from './bastille.ts';
import { ukraine } from './ukraine.ts';
import type { Scene, SceneEvent } from '../types.ts';

/** All the scenes; a tour visits them in this order. */
export const SCENES: Record<string, Scene> = {
    winter,
    christmas,
    spring,
    summer,
    midsummer,
    autumn,
    newyear,
    stdavid,
    stpatrick,
    stgeorge,
    easter,
    standrew,
    midwinter,
    halloween,
    bonfire,
    remembrance,
    anzac,
    kingsday,
    canada,
    independence,
    bastille,
    ukraine,
};

/** The order the scenes are asked whether it is their day: special days before the seasons they fall in. */
const DATE_ORDER = [
    'newyear',
    'easter',
    'stdavid',
    'stpatrick',
    'stgeorge',
    'anzac',
    'halloween',
    'kingsday',
    'midsummer',
    'canada',
    'independence',
    'bastille',
    'ukraine',
    'bonfire',
    'remembrance',
    'standrew',
    'midwinter',
    'christmas',
    'winter',
    'spring',
    'summer',
    'autumn',
];

/** The scenes in the menu: through the year, from New Year to Christmas. */
export const YEAR_ORDER = [
    'newyear',
    'winter',
    'spring',
    'stdavid',
    'stpatrick',
    'easter',
    'stgeorge',
    'anzac',
    'summer',
    'kingsday',
    'midsummer',
    'canada',
    'independence',
    'bastille',
    'ukraine',
    'autumn',
    'halloween',
    'bonfire',
    'remembrance',
    'standrew',
    'christmas',
    'midwinter',
];

/** Every event, by id. */
export const EVENTS: Record<string, SceneEvent> = Object.fromEntries(
    Object.values(SCENES).flatMap((s) => s.events.map((e) => [e.id, e])),
);

/** The scene for a date. */
export function lookFor(d: Date): string {
    return DATE_ORDER.find((id) => SCENES[id].shows(d)) ?? 'autumn';
}

/** The menu's names for a run of events (a scene's in turn, or the star's moves): the item's title, a short line under
 * it saying what plays, and what the bar says while it runs. */
export function runLabel(id: string) {
    if (id === 'star')
        return {
            title: 'The star',
            sub: 'Tilts, taps, ripples, flips, spins, swings round, glints, sparks, drains and fills, goes under a spotlight, comes apart, flies apart',
            bar: "The star's moves",
        };
    const s = SCENES[id];
    const sub = s.events.map((e) => e.label).join(', then ');
    return { title: s.label, sub: sub[0].toUpperCase() + sub.slice(1), bar: s.label + ' events' };
}
