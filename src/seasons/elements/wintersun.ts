// The winter sun, behind thin cloud (Winter's, and Christmas's).
import type { World } from '../world.ts';
import { fillGlow } from './backdrop.ts';

/** Where it is (star pixels). */
export const WINTER_SUN = [92, 66] as const;

/** Pale and small, through thin cloud: more light than sun. */
export const drawWinterSun = (world: World) => {
    const { bc, X, Y, s, w } = world,
        x = X(WINTER_SUN[0]),
        y = Y(WINTER_SUN[1]),
        far = Math.max(480 * s, w * 0.36),
        g = bc.createRadialGradient(x, y, 0, x, y, far);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop((34 * s) / far, 'rgba(255,255,253,0.9)');
    g.addColorStop((48 * s) / far, 'rgba(252,253,255,0.6)');
    g.addColorStop(0.35, 'rgba(248,251,255,0.26)');
    g.addColorStop(1, 'rgba(246,250,255,0)');
    bc.fillStyle = g;
    fillGlow(bc, world, x, y, far);
};
