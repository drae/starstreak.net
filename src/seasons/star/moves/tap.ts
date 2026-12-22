// The tap: one arm tips its end towards us and back, and the tap runs on round the star clockwise, arm to arm, quicker each
// time round, then stops and the star gives a small wobble.
import { Vector3 } from 'three';
import { smooth } from '../../../lib/util.ts';
import type { Pane } from '../panes.ts';
import { clockwise, hinge } from './arms.ts';
import type { Move } from './types.ts';

export const tap = (panes: readonly Pane[]): Move => {
    const order = clockwise(panes),
        away = new Vector3();
    // Which arm the tap is on (counting on, round and round), and how much of it there is.
    let at = 0,
        strength = 0;
    return {
        dur: 2.4,
        pose(pose, { since }) {
            at = 2.2 * since + 1.6 * since * since;
            strength = smooth(since / 0.15) * (1 - smooth((since - 1.6) / 0.3));
            const a = since - 1.75;
            if (a > 0) pose.rock = 0.03 * Math.sin(a * 14) * Math.exp(-a * 4);
        },
        piece(p, i) {
            if (i === 0 || strength <= 0) return;
            const d = (((at - order.indexOf(i)) % 5) + 5) % 5,
                b = strength * Math.exp(-((Math.min(d, 5 - d) / 0.45) ** 2));
            if (b <= 0.001) return;
            hinge(panes, p, 0.55 * b);
            p.mesh.position.addScaledVector(away.set(p.out.x, p.out.y, 0).normalize(), 32 * b);
            p.mesh.position.z += 40 * b;
            p.mats.forEach((m) => {
                m.emissiveIntensity += 0.3 * b;
            });
        },
    };
};
