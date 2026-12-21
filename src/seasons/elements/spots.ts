// Places on the star's paint where things grow.
import { rand } from '../../lib/util.ts';
import type { World } from '../world.ts';

/** A place on the star, in star pixels, and the piece it is on. */
export interface Spot {
    sx: number;
    sy: number;
    k: number;
}

/** A random place on the paint, minGap or more from the others, or null if there is no room. */
export const randomPaint = (
    { painted, pieceAt, topY }: World,
    minGap: number,
    others: readonly Spot[],
): Spot | null => {
    for (let tries = 0; tries < 400; tries++) {
        const x = rand(40, 760),
            y = rand(40, 730);
        if (!painted(x, y) || !painted(x + 8, y) || !painted(x - 8, y) || !painted(x, y + 8)) continue;
        if (y < topY + 120 && Math.abs(x - 400) < 110) continue;
        if (others.some((o) => Math.hypot(o.sx - x, o.sy - y) < minGap)) continue;
        return { sx: x, sy: y, k: pieceAt(x, y)! };
    }
    return null;
};
