// The edge glint: round the middle star first, then round the five arms together (the arms' outlines start at matching
// corners, so it runs round them in step), with a slight turn as if the star catches the light.
import { easeInOut, smooth } from '../../../lib/util.ts';
import { makeGlint } from '../glint.ts';
import type { Pane } from '../panes.ts';
import { shower } from './types.ts';
import type { Move } from './types.ts';

export const glint = (panes: readonly Pane[]): Move => {
    const { glints, glintU, glintAmp } = makeGlint(panes),
        showing = shower(glints),
        dur = 3.3;
    return {
        dur,
        turn(root, { u }) {
            root.rotation.y += 0.05 * Math.sin(Math.PI * u);
        },
        show(m) {
            const s = m?.s ?? 0;
            glintAmp.value = m ? smooth(s / 0.15) * (1 - smooth((s - (dur - 0.25)) / 0.25)) : 0;
            glintU.forEach((g, i) => {
                g.value = -1;
                if (!m) return;
                if (i === 0 && s < 1.6) g.value = 1.3 * easeInOut(s / 1.6);
                if (i > 0 && s > 1.1 && s < 3.1) g.value = 1.3 * easeInOut((s - 1.1) / 2);
            });
            showing((i) => glintU[i].value > -0.5);
        },
    };
};
