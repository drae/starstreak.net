// Things on the star as stickers on its glass: what is drawn on a pane is drawn through that pane's turn, so it tips and
// foreshortens with the glass, and fades as the pane turns away (and is gone from behind).
import { smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';

/** How a pane maps a step in star pixels to the screen: a, b, c, d of a 2D transform. */
type Turn = [number, number, number, number];

export const makeStickers = (panes: readonly { cx: number; cy: number }[], proj: World['proj']) => {
    // How each pane lay at rest (the first time it is asked), and how it has turned since: null where it hasn't at all, to
    // leave what is drawn on it be.
    let rest: Turn[] | null = null,
        turned: (Turn | null)[] = [];
    return {
        /** Each frame, once the star is where it will be. */
        update() {
            const now = panes.map((m, k): Turn => {
                const [ox, oy] = proj(k, m.cx, m.cy, 24),
                    [ax, ay] = proj(k, m.cx + 100, m.cy, 24),
                    [bx, by] = proj(k, m.cx, m.cy + 100, 24);
                return [(ax - ox) / 100, (ay - oy) / 100, (bx - ox) / 100, (by - oy) / 100];
            });
            const from = (rest ??= now);
            // Relative to rest: L times the inverse of the rest map.
            turned = now.map((L, k) => {
                const R = from[k];
                if (L.every((v, i) => v === R[i])) return null;
                const di = 1 / (R[0] * R[3] - R[1] * R[2]),
                    i0 = R[3] * di,
                    i1 = -R[1] * di,
                    i2 = -R[2] * di,
                    i3 = R[0] * di;
                return [L[0] * i0 + L[2] * i1, L[1] * i0 + L[3] * i1, L[0] * i2 + L[2] * i3, L[1] * i2 + L[3] * i3];
            });
        },
        /** See World.onGlass. */
        onGlass(g: CanvasRenderingContext2D, k: number) {
            const L = turned[k];
            if (!L) return 1;
            const det = L[0] * L[3] - L[1] * L[2];
            if (det < 0.04) return 0;
            g.transform(L[0], L[1], L[2], L[3], 0, 0);
            return det < 0.3 ? smooth(det / 0.3) : 1;
        },
    };
};
