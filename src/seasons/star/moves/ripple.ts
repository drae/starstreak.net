// The ripple: a ring running out from the middle of the star to its tips, pushing the paint outward as it passes.
import { smooth } from '../../../lib/util.ts';
import type { StarUniforms } from '../uniforms.ts';
import type { Move } from './types.ts';

export const ripple = (U: StarUniforms): Move => {
    const at = (u: number) => -40 + 720 * u;
    return {
        dur: 3,
        pose(pose, { u }) {
            const wave = smooth(u / 0.1) * (1 - smooth((u - 0.75) / 0.25)),
                r = at(u);
            pose.wave = pose.unfrost = wave;
            pose.ringAt = (x, y) => wave * Math.exp(-(((Math.hypot(x - 397, y - 400) - r) / 70) ** 2));
        },
        // (How strong it is and where its middle is: see pose.ts, once the star is where it will be.)
        show(m) {
            U.uRip.value = m ? at(m.u) : -999;
        },
    };
};
