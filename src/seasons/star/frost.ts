// The star's frosted glass: what is behind the star, blurred, inside its pieces.
import type { World } from '../world.ts';
import { PIECES } from './pieces.ts';

// Blurred at a quarter of the size (it is blurred anyway): a full-size blur every frame is the costliest thing here.
const SMALLER = 4;

/** Makes the function that draws it over the back layer, this strong (0 to 1); again: whether to blur afresh, or may use the
 * last. */
export const makeFrost = (world: World) => {
    const { bc, dpr, proj, X, Y } = world,
        back = bc.canvas,
        blurred = document.createElement('canvas'),
        outline = new Path2D();
    blurred.width = Math.ceil(back.width / SMALLER);
    blurred.height = Math.ceil(back.height / SMALLER);
    PIECES.forEach(([d]) => outline.addPath(new Path2D(d)));
    const g = blurred.getContext('2d')!;
    let drawn = false;
    return (strength: number, again: boolean) => {
        // (Not at the lowest quality.)
        const blur = world.quality > 0;
        if (blur && (again || !drawn)) {
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.clearRect(0, 0, blurred.width, blurred.height);
            g.filter = `blur(${Math.max(1, Math.round((9 * dpr) / SMALLER))}px)`;
            g.drawImage(back, 0, 0, blurred.width, blurred.height);
            g.filter = 'none';
            drawn = true;
        }
        bc.save();
        // The outline follows the star wherever it is (pushed by a gust, tilting): mapped through the centre piece.
        const [ox, oy] = proj(0, 0, 0, 0),
            [ax, ay] = proj(0, 100, 0, 0),
            [bx, by] = proj(0, 0, 100, 0);
        bc.setTransform(
            (dpr * (ax - ox)) / 100,
            (dpr * (ay - oy)) / 100,
            (dpr * (bx - ox)) / 100,
            (dpr * (by - oy)) / 100,
            dpr * ox,
            dpr * oy,
        );
        bc.clip(outline);
        bc.setTransform(1, 0, 0, 1, 0, 0);
        bc.globalAlpha = strength;
        bc.imageSmoothingQuality = 'high';
        if (blur) bc.drawImage(blurred, 0, 0, back.width, back.height);
        if (world.scene.night) {
            const sheen = bc.createLinearGradient(dpr * X(60), dpr * Y(60), dpr * X(740), dpr * Y(740));
            sheen.addColorStop(0, 'rgba(255,255,255,0.2)');
            sheen.addColorStop(0.3, 'rgba(255,255,255,0.07)');
            sheen.addColorStop(0.42, 'rgba(255,255,255,0.13)');
            sheen.addColorStop(0.5, 'rgba(255,255,255,0.03)');
            sheen.addColorStop(1, 'rgba(255,255,255,0.06)');
            bc.fillStyle = sheen;
        } else bc.fillStyle = 'rgba(255,255,255,0.16)';
        bc.fillRect(0, 0, back.width, back.height);
        bc.restore();
    };
};
