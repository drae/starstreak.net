// What the star's shaders (see ../shaders.ts) are given, shared by all its sheets: time, wind, the ripple, the tide, the
// splatter, the spotlight.
import { CanvasTexture, Vector2, Vector3 } from 'three';
import type { Texture } from 'three';

export type StarUniforms = ReturnType<typeof makeUniforms>;

export const makeUniforms = () => ({
    uTime: { value: 0 },
    uWind: { value: 0 },
    uHaze: { value: 0 },
    uRip: { value: 0 },
    uRipA: { value: 0 },
    uRipC: { value: new Vector2() },
    uScaleZ: { value: 1 },
    uTide: { value: 1e4 },
    uSlosh: { value: 0 },
    uTilt: { value: 0 },
    // Nothing of the star shows below this height (world y).
    uFloor: { value: -1e5 },
    // How much of the star shows (0 to 1).
    uShow: { value: 1 },
    uSpHide: { value: 2 },
    uWipe: { value: 2 },
    // The spotlight: how dark the star is outside it, where it is and how wide (x, y, radius), and how bright.
    uDark: { value: 0 },
    uSpot: { value: new Vector3() },
    uSpotA: { value: 0 },
    // The splatter's map (loaded later, see splatter.ts; a blank stand-in until then).
    uSpT: { value: new CanvasTexture(document.createElement('canvas')) as Texture },
});
