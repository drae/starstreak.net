// Easter.
import type { Scene } from '../types.ts';
import { gregorianEaster } from 'date-easter';

// The painted eggs: [shell, pattern].
export const EGGS: readonly (readonly [string, string])[] = [
    ['#ffd6e7', '#ff8fbf'],
    ['#d6f0ff', '#5aa9e6'],
    ['#fff1b8', '#f0b429'],
    ['#dcf5d2', '#58b56e'],
];

export const easter: Scene = {
    id: 'easter',
    label: 'Easter',
    kind: 'occasion',
    tint: ['#b98cff', 0.18],
    events: [{ id: 'wiggle', label: 'ear wiggle', dur: 2.4 }],
    when: 'On the site: Good Friday to Easter Monday, worked out each year',
    alt: 'The star with bunny ears, and two painted eggs in the grass below',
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
};
