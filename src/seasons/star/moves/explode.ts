// The exploded view: the star rises and turns, and its pieces part in depth as solid blocks of relief, then close up with a
// click and settle. (Spreading the paint layers apart too was tried: each layer holds all the paint at least as dark as its
// tone, so the dark splats repeat in every one and it read as smeared copies.)
import { envelope, smooth } from '../../../lib/util.ts';
import type { Move } from './types.ts';

export const explode = (): Move => {
    let apart = 0;
    return {
        dur: 6,
        pose(pose, { u, s }) {
            apart = smooth((s - 0.5) / 1.3) * (1 - smooth((s - 3.9) / 1.2));
            if (s > 5.1) apart -= 0.04 * Math.sin((s - 5.1) * 22) * Math.exp(-(s - 5.1) * 8);
            pose.raised = Math.max(pose.raised, envelope(u, 0.12, 0.12));
            pose.deep = Math.max(0, apart);
        },
        piece(p) {
            p.mesh.position.x += p.out.x * 0.45 * apart;
            p.mesh.position.y += p.out.y * 0.45 * apart;
            p.mesh.position.z += p.out.z * 0.9 * apart;
        },
        turn(root, { u }) {
            const e = envelope(u, 0.22, 0.25);
            root.rotation.y += 0.6 * e * (0.8 + 0.2 * Math.sin(Math.PI * u));
            root.rotation.x += -0.22 * e;
        },
    };
};
