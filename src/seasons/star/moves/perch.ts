// The dragon's perch (St David's Day: see ../../elements/dragon.ts): the star dips to the right as it lands on that arm, bobs under
// it, and springs back as it pushes off.
import { clamp01, smooth } from '../../../lib/util.ts';
import type { Move } from './types.ts';

/** When it touches down and when it pushes off, and how long it all takes (seconds). */
export const PERCH = { down: 4.2, off: 11.6, dur: 16.5 } as const;

export const perch = (): Move => ({
    dur: PERCH.dur,
    pose(pose, { since }) {
        const on = since - PERCH.down,
            gone = since - PERCH.off,
            swing = (a: number, much: number) => (a > 0 ? much * Math.sin(a * 7.5) * Math.exp(-a * 1.7) : 0),
            // (Its weight, and a push down as it springs.)
            weight = smooth(clamp01(on / 0.22)) * (1 - smooth(clamp01(gone / 0.3))),
            push = Math.exp(-(((gone + 0.05) / 0.13) ** 2));
        pose.rock = -0.026 * weight - 0.016 * push - swing(on, 0.03) + swing(gone - 0.15, 0.032);
    },
});
