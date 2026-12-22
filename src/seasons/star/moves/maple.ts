// As a maple leaf: on Canada Day the star pops into one as it comes in, sways, and after a while bursts and is itself again. (Only as that
// scene's event: see scenes/canada.ts.)
import type { Group } from 'three';
import { clamp01, envelope } from '../../../lib/util.ts';
import { makeGuise } from '../guise.ts';
import { makeLeaf } from '../leaf.ts';
import type { Pane } from '../panes.ts';
import type { StarUniforms } from '../uniforms.ts';
import type { Move } from './types.ts';

// When (seconds) it pops into a leaf, and back out of one; how long it gathers itself before each, and springs after; and how
// quickly the one gives way to the other.
const IN = 0.9,
    OUT = 21,
    GATHER = 0.6,
    SPRING = 0.75,
    SWAP = 0.09;
/** All of it. */
export const MAPLE = OUT + 1.6;
/** How far the star is a leaf (0 to 1), so long into it. */
export const leafness = (s: number) => clamp01((s - IN) / SWAP) - clamp01((s - OUT) / SWAP);

/** How big it is about a pop at a time: it swells (or shrinks) by so much first, trembling, then what comes out of it springs up. */
const popped = (s: number, at: number, by: number) => {
    if (s < at - GATHER || s > at + SPRING) return 1;
    if (s < at) {
        const u = (s - at + GATHER) / GATHER;
        return 1 + by * u * u + 0.012 * u * Math.sin(s * 70);
    }
    const u = (s - at) / SPRING;
    return 1 - 0.55 * Math.exp(-u * 6) * Math.cos(u * 11);
};

export const maple = (panes: readonly Pane[], U: StarUniforms, root: Group) => {
    const guise = makeGuise(panes),
        { mesh, u } = makeLeaf(guise.tex, U),
        show = guise.swap(mesh);
    root.add(mesh);
    return {
        dur: MAPLE,
        turn(star, { s }) {
            // As a leaf it sways, as if hung by its stalk.
            const k = envelope((s - IN) / (OUT - IN), 0.12, 0.08);
            star.rotation.y += 0.34 * k * Math.sin(s * 1.05);
            star.rotation.z += 0.05 * k * Math.sin(s * 1.5 + 0.6);
            star.scale.setScalar(popped(s, IN, -0.1) * popped(s, OUT, 0.13));
        },
        show(m) {
            // (Its scene leaving early, it goes back as that fades.)
            const k = m ? leafness(m.s) * m.pres : 0;
            show(k > 0);
            // (The red runs ahead of the bending, and stays behind it going back.)
            u.uBend.value = clamp01(k * 1.25 - 0.25);
            u.uRed.value = clamp01(k * 1.25);
            if (m) u.uTime.value = m.s;
        },
    } satisfies Move;
};
