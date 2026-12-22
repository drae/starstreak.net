// What the star's shaders (see ../shaders.ts) are given, shared by all its sheets: time, wind, the ripple, the tide, the
// splatter, the spotlight.
import { CanvasTexture, LinearFilter, Vector2, Vector3, Vector4 } from 'three';
import type { Texture } from 'three';

export type StarUniforms = ReturnType<typeof makeUniforms>;

export const makeUniforms = () => {
    // (Sent to the GPU every frame, so without smaller copies.)
    const glow = new CanvasTexture(document.createElement('canvas'));
    glow.generateMipmaps = false;
    glow.minFilter = LinearFilter;
    return {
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
        // The frosted glass (see frost.ts): what is behind the star, blurred; one over the page's size (its pixels), and how far a
        // turned pane bends it; how much of it there is (0 to 1); and the star's shape.
        uFrost: { value: new CanvasTexture(document.createElement('canvas')) as Texture },
        uFrostAt: { value: new Vector3() },
        uFrosted: { value: 0 },
        uShape: { value: new CanvasTexture(document.createElement('canvas')) as Texture },
        // The scene's sun on the star (see SUNLIT in ../shaders.ts): where it is (star pixels) and how far its light carries; its
        // colour; and how much it catches the edges and warms the rest (0 to 1).
        uSunAt: { value: new Vector3(0, 0, 1) },
        uSunCol: { value: new Vector3() },
        uSunny: { value: new Vector2() },
        // The same for a light near it that comes and goes (see World.lamp), and how bright it is (0 to 1).
        uLampAt: { value: new Vector3(0, 0, 1) },
        uLampCol: { value: new Vector3() },
        uLamp: { value: 0 },
        uLampGlass: { value: 0 },
        // How much each fills dark glass at night with its colour (0 to 1).
        uSunGlass: { value: 0 },
        // A rainbow across it (see World.bow): its middle, radius and width (star pixels), and how much of it there is (0 to 1).
        uBow: { value: new Vector4(0, 0, 0, 1) },
        uBowA: { value: 0 },
        // The small lights on it (see World.glow): a picture of the star, black but for the colour each throws round it; and how much of
        // that there is (0 to 1).
        uGlow: { value: glow },
        uGlowA: { value: 0 },
        // How much frost there is on it (0 to 1).
        uRime: { value: 0 },
        // The splatter's map (loaded later, see splatter.ts; a blank stand-in until then).
        uSpT: { value: new CanvasTexture(document.createElement('canvas')) as Texture },
    };
};
