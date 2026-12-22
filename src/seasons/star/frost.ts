// The star's frosted glass: what is behind the star, blurred, for its panes to show in their glass (see FROST in ../shaders.ts).
import { CanvasTexture, LinearFilter } from 'three';
import type { World } from '../world.ts';
import { starCanvas } from './guise.ts';
import { PIECES } from './pieces.ts';
import type { StarUniforms } from './uniforms.ts';

// Blurred at a quarter of the size (it is blurred anyway): a full-size blur every frame is the costliest thing here.
const SMALLER = 4;
// How far a pane turned away from us bends what is behind it (star pixels, were it edge on).
const BEND = 44;

/** Makes the function that readies it, from the back layer as it is now. again: whether to blur afresh, or the last will do. */
export const makeFrost = (world: World, U: StarUniforms) => {
    const { bc, dpr, s, X, Y } = world,
        back = bc.canvas,
        blurred = document.createElement('canvas');
    blurred.width = Math.ceil(back.width / SMALLER);
    blurred.height = Math.ceil(back.height / SMALLER);
    const g = blurred.getContext('2d')!,
        k = dpr / SMALLER,
        tex = new CanvasTexture(blurred),
        shape = starCanvas();
    tex.minFilter = tex.magFilter = LinearFilter;
    tex.generateMipmaps = false;
    PIECES.forEach(([d]) => shape.g.fill(new Path2D(d)));
    U.uFrost.value = tex;
    U.uShape.value = shape.tex;
    U.uFrostAt.value.set(1 / back.width, 1 / back.height, BEND * s * dpr);
    // What it was last blurred for.
    let scene: World['scene'] | null = null,
        quality = -1;
    return (again: boolean) => {
        if (!again && scene === world.scene && quality === world.quality) return;
        ({ scene, quality } = world);
        g.clearRect(0, 0, blurred.width, blurred.height);
        // (Not at the lowest quality: there it is only the white of the glass, over what is behind as it is.)
        if (quality > 0) {
            g.filter = `blur(${Math.max(1, Math.round((9 * dpr) / SMALLER))}px)`;
            g.drawImage(back, 0, 0, blurred.width, blurred.height);
            g.filter = 'none';
        }
        if (scene.night) {
            const sheen = g.createLinearGradient(k * X(60), k * Y(60), k * X(740), k * Y(740));
            sheen.addColorStop(0, 'rgba(255,255,255,0.2)');
            sheen.addColorStop(0.3, 'rgba(255,255,255,0.07)');
            sheen.addColorStop(0.42, 'rgba(255,255,255,0.13)');
            sheen.addColorStop(0.5, 'rgba(255,255,255,0.03)');
            sheen.addColorStop(1, 'rgba(255,255,255,0.06)');
            g.fillStyle = sheen;
        } else g.fillStyle = 'rgba(255,255,255,0.16)';
        g.fillRect(0, 0, blurred.width, blurred.height);
        tex.needsUpdate = true;
    };
};
