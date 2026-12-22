// A pale sun in a soft sky.
import type { World } from '../world.ts';
import { fillGlow } from './backdrop.ts';

/** The sun, its middle at (star pixels) and r across from there, in a haze of this colour ('r,g,b'), this strong (0 to 1). */
export const drawPaleSun = (
    world: World,
    [sx, sy]: readonly [x: number, y: number],
    r: number,
    haze: string,
    strong: number,
) => {
    const { bc, X, Y, s, t } = world,
        x = X(sx),
        y = Y(sy),
        R = r * s,
        far = R * 7 * (1 + 0.02 * Math.sin(t * 0.6)),
        glow = bc.createRadialGradient(x, y, R * 0.5, x, y, far);
    glow.addColorStop(0, `rgba(${haze},${0.85 * strong})`);
    glow.addColorStop(0.2, `rgba(${haze},${0.42 * strong})`);
    glow.addColorStop(0.55, `rgba(${haze},${0.12 * strong})`);
    glow.addColorStop(1, `rgba(${haze},0)`);
    bc.fillStyle = glow;
    fillGlow(bc, world, x, y, far);
    const disc = bc.createRadialGradient(x, y, 0, x, y, R);
    disc.addColorStop(0, `rgba(255,255,252,${strong})`);
    disc.addColorStop(0.72, `rgba(255,254,244,${0.95 * strong})`);
    disc.addColorStop(1, `rgba(${haze},0)`);
    bc.fillStyle = disc;
    fillGlow(bc, world, x, y, R);
};
