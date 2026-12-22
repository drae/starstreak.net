// The constellation: the star's body turns to a starry sky, then the bright stars come out one by one, then the lines.
import type { Group } from 'three';
import { clamp01, easeInOut, smooth } from '../../../lib/util.ts';
import { makeConstellation } from '../constellation.ts';
import type { Pane } from '../panes.ts';
import type { Picture } from '../picture.ts';
import type { StarUniforms } from '../uniforms.ts';
import { shower } from './types.ts';
import type { Move } from './types.ts';

// How far the star has turned to its starry body.
const body = (s: number) => smooth(s / 1.2) * (1 - smooth((s - 6.5) / 1.3));

export const constellation = (panes: readonly Pane[], picture: Picture, U: StarUniforms, root: Group): Move => {
    const { CU, conG, conPane } = makeConstellation(panes, picture, U),
        showing = shower([conG, ...conPane]);
    root.add(conG);
    return {
        dur: 8,
        pose(pose, { s }) {
            pose.unfrost = body(s);
        },
        show(m) {
            showing(() => m !== null);
            if (!m) return;
            const { s } = m;
            CU.uBody.value = body(s);
            CU.uDots.value = 3 * clamp01((s - 0.9) / 1.5) + 0.001;
            CU.uDraw.value = 2 * easeInOut(clamp01((s - 1.5) / 2.0));
            CU.uAmp.value = smooth((s - 0.8) / 0.3) * (1 - smooth((s - 6.2) / 1.2));
        },
    };
};
