// The edge glint: a thin ribbon along each piece's outline, over its glass and relief, lit only where a
// bright spot with a fading tail runs along it. glintU[k] is how far round piece k the spot is (0 to 1.3, so the
// tail runs off the end); the ribbon is hidden otherwise. One quad per edge: where two overlap at a corner it
// flares, like a facet catching the light.
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshStandardMaterial } from 'three';
import { LAYER_GAP, LAYERS, PIECES, outline } from './pieces.ts';
import type { Pane } from './panes.ts';

/** The ribbons, hung on their panes and hidden, with the light's place on each (glintU) and its strength (glintAmp). */
export const makeGlint = (panes: readonly Pane[]) => {
    const glintU = PIECES.map(() => ({ value: -1 })),
        glintAmp = { value: 0 };
    const glints = PIECES.map(([d], k) => {
        const m = panes[k],
            pts = outline(d);
        pts.push(pts[0]);
        const len = [0];
        for (let i = 1; i < pts.length; i++)
            len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        const L = len[len.length - 1],
            HW = 8,
            Z = (LAYERS + 0.5) * LAYER_GAP,
            pos: number[] = [],
            ag: number[] = [],
            idx: number[] = [];
        for (let i = 0; i < pts.length - 1; i++) {
            const [x0, y0] = pts[i],
                [x1, y1] = pts[i + 1],
                sl = Math.hypot(x1 - x0, y1 - y0) || 1,
                nx = (-(y1 - y0) / sl) * HW,
                ny = ((x1 - x0) / sl) * HW,
                b = pos.length / 3;
            [
                [x0 + nx, y0 + ny, len[i], 1],
                [x0 - nx, y0 - ny, len[i], -1],
                [x1 + nx, y1 + ny, len[i + 1], 1],
                [x1 - nx, y1 - ny, len[i + 1], -1],
            ].forEach(([x, y, l, sd]) => {
                pos.push(x - m.cx, m.cy - y, Z);
                ag.push(l / L, sd);
            });
            idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
        const geo = new BufferGeometry();
        geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
        geo.setAttribute('aG', new BufferAttribute(new Float32Array(ag), 2));
        geo.setIndex(idx);
        const mat = new MeshStandardMaterial({
            transparent: true,
            depthTest: false,
            depthWrite: false,
            side: DoubleSide,
        });
        mat.onBeforeCompile = (sh) => {
            sh.uniforms.uHead = glintU[k];
            sh.uniforms.uAmp = glintAmp;
            sh.vertexShader =
                'attribute vec2 aG;\nvarying vec2 vG;\n' +
                sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aG;');
            // A vivid blue glow with a thin white core at the head: the edges it runs along are the white glass cut lines,
            // so a white glint alone vanishes into them.
            sh.fragmentShader =
                'varying vec2 vG;\nuniform float uHead;\nuniform float uAmp;\n' +
                sh.fragmentShader.replace(
                    '#include <dithering_fragment>',
                    'float dd = uHead - vG.x;\nfloat g = dd >= 0.0 ? exp(-dd / 0.11) : exp(dd / 0.005);\nfloat flare = exp(-abs(dd) / 0.006);\nfloat across = 1.0 - vG.y * vG.y;\nfloat core = pow(across, 10.0) * smoothstep(0.3, 1.0, g) + flare * pow(across, 2.0);\n' +
                        'gl_FragColor = vec4(mix(vec3(0.05, 0.45, 1.0), vec3(1.0), clamp(core * 1.4, 0.0, 1.0)), clamp(uAmp * (g * pow(across, 1.3) * 1.3 + flare * sqrt(across)), 0.0, 1.0));',
                );
        };
        const gm = new Mesh(geo, mat);
        gm.renderOrder = 60;
        gm.frustumCulled = false;
        gm.visible = false;
        m.mesh.add(gm);
        return gm;
    });
    return { glints, glintU, glintAmp };
};
