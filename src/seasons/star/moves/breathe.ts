// Breathe: the relief rises, the star comes towards us and cups, its pieces hinged at the middle like petals, then settles
// back. Each arm faces a different way, so each takes the light differently.
import type { Pane } from '../panes.ts';
import { hinge } from './arms.ts';
import type { Move } from './types.ts';

export const breathe = (panes: readonly Pane[]): Move => {
    let breath = 0;
    return {
        dur: 2.8,
        pose(pose, { u }) {
            breath = Math.sin(Math.PI * u) ** 2;
            pose.breath = pose.unfrost = breath;
            pose.raised = Math.max(pose.raised, 0.8 * breath);
            pose.near = 90 * breath;
        },
        piece(p, i) {
            if (breath <= 0) return;
            if (i > 0) hinge(panes, p, 0.3 * breath);
            else p.mesh.position.z += 30 * breath;
        },
    };
};
