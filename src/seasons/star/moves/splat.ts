// The splatter: the paint is wiped off, the star stands bare a moment, then each colour is flicked back on in turn; the star
// gives a little at the bigger hits.
import type { Group } from 'three';
import { smooth } from '../../../lib/util.ts';
import type { Picture } from '../picture.ts';
import { makeSplatter } from '../splatter.ts';
import type { StarUniforms } from '../uniforms.ts';
import { shower } from './types.ts';
import type { Move } from './types.ts';

// How long the wipe takes, when the flicks start, and how long a blob is in the air (seconds).
const WIPE = 1.7,
    FLICKS = 1.9,
    FLIGHT = 0.09;

export const splat = (picture: Picture, U: StarUniforms, root: Group) => {
    const splatter = makeSplatter(picture, U),
        { blobs } = splatter,
        showing = shower(blobs.map((b) => b.m)),
        dur = 6.8;
    root.add(...blobs.map((b) => b.m));
    // How far through the flicks it is at s seconds (0 to 1; before them, below 0).
    const flicked = (s: number) => (s - FLICKS) / splatter.len;
    return {
        dur,
        /** Fetches its data, if it hasn't been. */
        load() {
            if (!splatter.drops) splatter.load();
        },
        ready() {
            this.load();
            return splatter.drops !== null;
        },
        turn(root, { s }) {
            let kx = 0,
                ky = 0;
            splatter.drops?.forEach((b) => {
                const d = (flicked(s) - b.t0) * splatter.len;
                if (d <= 0 || d >= 0.4) return;
                const f = Math.exp(-d / 0.07) * Math.min(1, b.R / 60) * 0.25;
                kx += (f * (b.y - 400)) / 400;
                ky += (f * (b.x - 397)) / 397;
            });
            root.rotation.x += 0.02 * kx;
            root.rotation.y += 0.02 * ky;
        },
        show(m) {
            // (2: all of the paint is on.)
            U.uWipe.value = U.uSpHide.value = 2;
            if (!m) {
                blobs.forEach((b) => {
                    b.u.uA.value = 0;
                });
                showing(() => false);
                return;
            }
            const { s } = m,
                over = s > dur - 0.05,
                fly = FLIGHT / splatter.len;
            // The wipe, then a moment's bare glass, then the flicks.
            if (s < WIPE) {
                U.uWipe.value = s / WIPE;
                U.uSpHide.value = -1;
            } else if (!over) U.uSpHide.value = flicked(s);
            let n = 0;
            splatter.drops?.forEach((b) => {
                const u = (flicked(s) - (b.t0 - fly)) / fly;
                if (u < 0 || u >= 1 || n >= blobs.length) return;
                const { m: blob, u: bu } = blobs[n++],
                    e = 1 - u;
                blob.position.set(b.x - 397 + b.ox * 700 * e, 378 - b.y + b.oy * 700 * e, 40 + 500 * e);
                blob.scale.setScalar(Math.max(4, b.R * 0.45));
                bu.uCol.value.set(b.col).convertLinearToSRGB();
                bu.uA.value = smooth(u / 0.2) * 0.95;
            });
            showing((i) => !over && i < n);
        },
    } satisfies Move & { load(): void };
};
