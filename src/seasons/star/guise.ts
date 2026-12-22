// For the star turning into something else for a while: its picture on another mesh, shown in its panes' place.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import type { Mesh } from 'three';
import { shower } from './moves/types.ts';
import type { Pane } from './panes.ts';
import { SH, SW } from './pieces.ts';

/** A canvas the size of the star, and it as a texture. */
export const starCanvas = () => {
    const c = document.createElement('canvas');
    c.width = SW;
    c.height = SH;
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.magFilter = LinearFilter;
    tex.anisotropy = 4;
    return { g: c.getContext('2d')!, tex };
};

/** The star's picture (for the mesh to show), and what puts the mesh in the panes' place, or takes it away again. */
export const makeGuise = (panes: readonly Pane[]) => {
    const { g, tex } = starCanvas();
    return {
        tex,
        swap(mesh: Mesh) {
            const showing = shower([mesh]);
            let on = false;
            return (now: boolean) => {
                if (now !== on) {
                    on = now;
                    if (on) {
                        // Its glass and paint as they are now, tinted for the scene.
                        g.clearRect(0, 0, SW, SH);
                        panes.forEach((p) => g.drawImage(p.art, p.x0, p.y0));
                        tex.needsUpdate = true;
                    }
                    panes.forEach((p) => (p.mesh.visible = !on));
                }
                showing(() => on);
            };
        },
    };
};
