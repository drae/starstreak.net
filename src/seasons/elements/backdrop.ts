// The still part of the sky, and big soft glows, painted no more than they need to be. (Some browsers, Firefox among them,
// can draw the page's 2D canvases on the CPU, where a gradient over the whole page costs several milliseconds a frame.)
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

type Stops = readonly (readonly [number, string])[];

// For each engine running it: the last still sky painted, and whose it is.
const state = new WeakMap<World, { c: HTMLCanvasElement; scene: Scene }>();

/** Paints a sky top to bottom, at the canvas's current alpha. skyline: the stop that is at the horizon, if one is. */
export function paintSky(c: CanvasRenderingContext2D, { w, h, gy, gry }: World, stops: Stops, skyline?: number) {
    const gr = c.createLinearGradient(0, 0, 0, h);
    const far = (gy - gry) / h,
        place = (at: number) => {
            if (skyline === undefined) return at;
            return at < skyline ? (at / skyline) * far : far + ((at - skyline) / (1 - skyline)) * (1 - far);
        };
    stops.forEach(([at, col]) => gr.addColorStop(place(at), col));
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
}

/** Lays a scene's sky, and what is still in it (its stillSky), over the whole back layer: painted once, then copied. Only for
 * a sky fully in: it covers whatever was there. */
export function layBackdrop(world: World, scene: Scene, stops: Stops) {
    const { bc, dpr } = world,
        { width, height } = bc.canvas;
    let kept = state.get(world);
    if (kept?.scene !== scene) {
        const c = kept?.c ?? document.createElement('canvas');
        // (Setting the size also clears it.)
        c.width = width;
        c.height = height;
        const g = c.getContext('2d', { alpha: false })!;
        g.scale(dpr, dpr);
        paintSky(g, world, stops, stops === scene.daySky ? scene.skyline : undefined);
        scene.stillSky?.(g, world);
        state.set(world, (kept = { c, scene }));
    }
    bc.save();
    bc.setTransform(1, 0, 0, 1, 0, 0);
    bc.drawImage(kept.c, 0, 0);
    bc.restore();
}

/** Fills the page with a round glow (the fill style now: a radial gradient that ends clear, at r from x, y), touching only the
 * part of the page it reaches. */
export function fillGlow(c: CanvasRenderingContext2D, { w, h }: World, x: number, y: number, r: number) {
    const x0 = Math.max(0, Math.floor(x - r)),
        y0 = Math.max(0, Math.floor(y - r)),
        x1 = Math.min(w, Math.ceil(x + r)),
        y1 = Math.min(h, Math.ceil(y + r));
    if (x1 > x0 && y1 > y0) c.fillRect(x0, y0, x1 - x0, y1 - y0);
}
