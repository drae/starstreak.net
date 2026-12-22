// Tilt: the relief's slow turn and lean, on its own: the star turns one way, through to the other, and settles.
import { envelope } from '../../../lib/util.ts';
import type { Move } from './types.ts';

export const tilt = (): Move => {
    let env = 0,
        ry = 0;
    return {
        dur: 5,
        pose(pose, { u, dt }) {
            const was = ry;
            env = envelope(u, 0.25, 0.3);
            ry = env * Math.sin(2 * Math.PI * u) * 0.34;
            pose.unfrost = env;
            pose.tiltV = (ry - was) / Math.max(dt, 0.001);
        },
        turn(root, { u }) {
            root.rotation.y += ry;
            root.rotation.x += env * (Math.sin(Math.PI * u) * 0.12 - 0.05);
        },
        show(m) {
            if (!m) ry = 0;
        },
    };
};
