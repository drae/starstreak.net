// The flip: the arms turn right over about their own length, one after another round the star. (It keeps the paint's own
// brightness: dimmed for it, the star just looked dark.)
import { Quaternion, Vector3 } from 'three';
import { clamp01, easeInOut, envelope } from '../../../lib/util.ts';
import type { Pane } from '../panes.ts';
import { clockwise } from './arms.ts';
import type { Move } from './types.ts';

export const flip = (panes: readonly Pane[]): Move => {
    const order = clockwise(panes),
        axis = new Vector3(),
        turn = new Quaternion();
    let s = 0;
    return {
        dur: 3,
        pose(pose, m) {
            s = m.s;
            pose.unfrost = envelope(m.u, 0.12, 0.2);
        },
        piece(p, i) {
            if (i === 0) return;
            const u = clamp01(s - 0.25 - order.indexOf(i) * 0.3);
            if (u <= 0 || u >= 1) return;
            turn.setFromAxisAngle(axis.set(p.out.x, p.out.y, 0).normalize(), 2 * Math.PI * easeInOut(u));
            p.mesh.quaternion.premultiply(turn);
            p.mesh.position.z += 60 * Math.sin(Math.PI * u);
        },
    };
};
