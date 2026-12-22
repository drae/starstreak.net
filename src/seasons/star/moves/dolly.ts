// The dolly round: the relief rises and the star swings round to a three-quarter view, coming a little closer, drifting a
// little further while there, and back; seen from a touch above.
import { envelope } from '../../../lib/util.ts';
import type { Move } from './types.ts';

export const dolly = (): Move => {
    let round = 0;
    return {
        dur: 5,
        pose(pose, { u }) {
            round = envelope(u, 0.28, 0.28);
            pose.raised = Math.max(pose.raised, 0.85 * round);
            pose.deep = round;
            pose.near = 60 * round;
        },
        turn(root, { u }) {
            root.rotation.y += -0.75 * round - 0.12 * Math.sin(Math.PI * u) * round;
            root.rotation.x += -0.14 * round;
        },
    };
};
