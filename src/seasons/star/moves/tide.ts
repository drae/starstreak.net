// The tidal fill: the paint drains slowly out from the top, the star stands empty a moment, then it fills back up from the
// bottom in surges, the surface tipping from side to side and settling as it rises.
import { clamp01, easeInOut, smooth } from '../../../lib/util.ts';
import type { StarUniforms } from '../uniforms.ts';
import type { Move } from './types.ts';

// The paint's surface when full and empty (star pixels from the middle, up), and well above the star, when there is no tide.
const TOP = 300,
    BOTTOM = -330,
    NONE = 1e4;
// The slosh, in radians a second: 1.7 s a swing.
const SLOSH = (2 * Math.PI) / 1.7;

export const tide = (U: StarUniforms): Move => {
    const dur = 10;
    return {
        dur,
        show(m) {
            if (!m) {
                U.uTide.value = NONE;
                U.uSlosh.value = U.uTilt.value = 0;
                return;
            }
            const { s } = m;
            if (s < 4.4) {
                const d = clamp01((s - 0.4) / 4.0);
                U.uTide.value = TOP - (TOP - BOTTOM) * (0.75 * d + 0.25 * easeInOut(d));
            } else if (s < 5.3) U.uTide.value = BOTTOM - 20;
            else {
                const f = clamp01((s - 5.3) / 3.9),
                    g = f + 0.035 * Math.sin(f * Math.PI * 4);
                U.uTide.value = BOTTOM + (TOP + 40 - BOTTOM) * (0.75 * g + 0.25 * easeInOut(clamp01(g)));
            }
            // The tip: a gentle slosh as it starts to drain, a bigger one as it pours back in, dying away as it fills.
            const amp =
                s < 5.3
                    ? 0.13 * smooth((s - 0.3) / 1.0) * (1 - 0.4 * smooth((s - 3.5) / 1.5))
                    : 0.32 * smooth((s - 5.3) / 0.5) * Math.exp(-Math.max(0, s - 6.4) * 0.55);
            U.uTilt.value = amp * Math.sin(SLOSH * s);
            U.uSlosh.value =
                s < 5.3 ? 0.5 * smooth((s - 0.3) / 1.0) : 0.5 + 0.7 * Math.exp(-Math.max(0, s - 5.6) * 0.6);
            if (s > dur - 0.05) U.uTide.value = NONE;
        },
    };
};
