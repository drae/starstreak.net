// The spotlight: the star goes dark, and a pool of light wanders over it, a different way each time, lingering here and there;
// then it comes to the middle and widens until the whole star is lit again.
import { CatmullRomCurve3, Vector3 } from 'three';
import { easeInOut, lerp, rand, smooth } from '../../../lib/util.ts';
import type { Pane } from '../panes.ts';
import type { StarUniforms } from '../uniforms.ts';
import type { Move } from './types.ts';

// When the light comes up, sets off, is back in the middle and has widened over everything (seconds), and how wide it is as it
// wanders and at the end (star pixels).
const UP = 0.7,
    OFF = 1.1,
    BACK = 7,
    WIDE = 8.5,
    SMALL = 102,
    ALL = 640;

export const spotlight = (panes: readonly Pane[], U: StarUniforms): Move => {
    const arms = panes.slice(1).map(({ home }) => home),
        at = new Vector3();
    let path: CatmullRomCurve3 | null = null;
    // Out along each arm in turn, in any order, some nearer the tip than others; now and then back across the middle.
    const wander = () => {
        const near = (x: number, y: number, by: number) => new Vector3(x + rand(-by, by), y + rand(-by, by), 0),
            order = arms
                .map((arm) => ({ arm, by: Math.random() }))
                .sort((a, b) => a.by - b.by)
                .map(({ arm }) => arm),
            across = Math.floor(rand(1, 4)),
            stops = order.flatMap(({ x, y }, i) => {
                const out = rand(0.95, 1.6),
                    stop = near(x * out, y * out, 22);
                return i === across ? [near(0, 0, 45), stop] : [stop];
            });
        return new CatmullRomCurve3([...stops, new Vector3(0, -20, 0)], false, 'centripetal');
    };
    return {
        dur: WIDE,
        show(m) {
            if (!m) {
                path = null;
                U.uDark.value = 0;
                return;
            }
            path ??= wander();
            const { s } = m,
                stops = path.points.length - 1,
                on = stops * Math.min(1, Math.max(0, (s - OFF) / (BACK - OFF))),
                stop = Math.min(stops - 1, Math.floor(on)),
                // (Slowing at each stop, but not to a halt.)
                along = lerp(on - stop, smooth(on - stop), 0.75);
            path.getPoint((stop + along) / stops, at);
            const widen = easeInOut(Math.min(1, Math.max(0, (s - BACK + 0.3) / (WIDE - BACK + 0.3))));
            U.uDark.value = s < WIDE ? smooth(s / 0.8) : 0;
            U.uSpot.value.set(
                at.x + 5 * Math.sin(s * 2.7),
                at.y + 5 * Math.sin(s * 3.4 + 1),
                lerp(SMALL * (1 + 0.06 * Math.sin(s * 1.9)), ALL, widen),
            );
            U.uSpotA.value = smooth((s - UP) / 0.5);
        },
    };
};
