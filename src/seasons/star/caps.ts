// Upward edges with paint inside, and (less snow, in clumps) those of the bare glass, such as the top point's.
import { clamp01 } from '../../lib/util.ts';
import type { Cap } from '../world.ts';
import { edgeRuns } from './pieces.ts';
import type { EdgeRun } from './pieces.ts';

const up = (_: number, ny: number) => ny < -0.25;

export const makeCaps = (painted: (x: number, y: number) => boolean): Cap[] => {
    const edges: (EdgeRun & { bare?: boolean })[] = [
        ...edgeRuns(up, painted),
        ...edgeRuns(up, (x, y) => !painted(x, y)).map((e) => ({ ...e, bare: true })),
    ];
    return edges.map((e, ei) => {
        const n = Math.max(3, Math.round(e.len / 6)),
            flat = -e.ny,
            pts: Cap['pts'] = [];
        for (let i = 0; i <= n; i++) {
            const f = i / n;
            // Level edges hold an even blanket; slopes hold clumps with gaps; bare glass a thinner, broken line.
            const patch = e.bare
                ? flat > 0.7
                    ? 0.55 + 0.2 * Math.sin(i * 1.3 + ei * 2.7)
                    : 0.6 * clamp01(Math.sin(i * 0.6 + ei * 1.9) * 1.4 - 0.15)
                : flat > 0.7
                  ? 0.8 + 0.2 * Math.sin(i * 1.7 + ei * 3.1)
                  : clamp01(Math.sin(i * 0.55 + ei * 2.3) * 1.3 - 0.2) * (0.7 + 0.3 * Math.sin(i * 2.1 + ei));
            pts.push({
                x: e.a[0] + (e.b[0] - e.a[0]) * f,
                y: e.a[1] + (e.b[1] - e.a[1]) * f,
                w: patch * Math.pow(Math.sin(Math.PI * f), 0.35),
            });
        }
        return { ...e, flat, pts };
    });
};
