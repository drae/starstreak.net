// Small maths shared by the seasonal star and the /john card. Mostly three.js's MathUtils, d3's easing curves and d3's
// colour mixing (in plain sRGB, as canvas colours mix), under
// the short names the animation code uses; each clamps or not exactly as the code calling it expects.
// (Straight from three's MathUtils module, so a page using these doesn't pull in the rest of three.js.)
import { clamp, lerp as mathLerp, randFloat, smoothstep } from 'three/src/math/MathUtils.js';
import { easeBackOut, easeCubicInOut, easeCubicOut } from 'd3-ease';
import { interpolateRgb } from 'd3-interpolate';

/** A random number from a to b. */
export const rand = (a: number, b: number) => randFloat(a, b);
/** A random item of a list. */
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const clamp01 = (x: number) => clamp(x, 0, 1);
/** Smoothstep from 0 to 1, clamped. */
export const smooth = (x: number) => smoothstep(x, 0, 1);
export const lerp = (a: number, b: number, k: number) => mathLerp(a, b, k);
export const easeInOut = (x: number) => easeCubicInOut(x);
/** Cubic ease out, clamped to 0 to 1. */
export const easeOut = (x: number) => easeCubicOut(clamp01(x));
export const easeOutBack = (x: number) => easeBackOut(x);
/** 0 to 1 and back over an event (f from 0 to 1): up over the first part, down over the last. */
export const envelope = (f: number, up: number, down: number) =>
    f <= 0 || f >= 1 ? 0 : f < up ? smooth(f / up) : f > 1 - down ? smooth((1 - f) / down) : 1;

/** Colour a mixed k of the way to colour b (any CSS colours), as an rgb() string. */
export const mixColour = (a: string, b: string, k: number) => interpolateRgb(a, b)(k);
/** A colour lightened towards white (k > 0) or darkened towards black (k < 0). */
export const tone = (c: string, k: number) => mixColour(c, k < 0 ? '#000' : '#fff', Math.abs(k));
