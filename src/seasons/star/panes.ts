// The star's panes: each piece's glass and paint, as a stack of sheets cut out by tone (its relief), and the tinting of them.
import {
    CanvasTexture,
    DoubleSide,
    Group,
    Mesh,
    MeshDepthMaterial,
    MeshStandardMaterial,
    PlaneGeometry,
    RGBADepthPacking,
    SRGBColorSpace,
    Vector2,
    Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp01 } from '../../lib/util.ts';
import { GLASS, GLASS_NIGHT, RIM } from '../config.ts';
import { FROST, NSHIFT, RIPFN, SUNLIT, TIDE, TIDE_HEAD, VSHIFT } from '../shaders.ts';
import { LAYER_GAP, LAYERS, PIECES, SH, SW, WALL_SLICES, outline } from './pieces.ts';
import type { Picture } from './picture.ts';
import type { StarUniforms } from './uniforms.ts';

/** A sheet of paint: its cut-out, and the picture (cv, drawn through g) and texture it shows. */
interface Layer {
    mask: HTMLCanvasElement;
    cv: HTMLCanvasElement;
    g: CanvasRenderingContext2D;
    tex: CanvasTexture;
}
export type Pane = ReturnType<typeof makePanes>[number];

export const makePanes = ({ px, piece, paint, cover, rim: edge }: Picture, U: StarUniforms) => {
    // Tone thresholds for the sheets, from how dark the paint is across the whole star.
    const darkAt = (i: number) => 1 - (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
    const darks: number[] = [];
    for (let i = 0; i < SW * SH; i += 3) if (paint[i] && cover[i] > 127) darks.push(darkAt(i));
    darks.sort((a, b) => a - b);
    const thr = [0, 0, ...[0.32, 0.58, 0.8].map((q) => darks[Math.floor(q * (darks.length - 1))] || 1)];
    return PIECES.map(([d, dx, dy, dz, rz], k) => {
        const pts = outline(d),
            xs = pts.map(([x]) => x),
            ys = pts.map(([, y]) => y);
        const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2),
            x1 = Math.min(SW, Math.ceil(Math.max(...xs)) + 2);
        const y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2),
            y1 = Math.min(SH, Math.ceil(Math.max(...ys)) + 2);
        const bw = x1 - x0,
            bh = y1 - y0;
        const cx = xs.reduce((a, b) => a + b, 0) / xs.length,
            cy = ys.reduce((a, b) => a + b, 0) / ys.length;
        // This piece's paint alone, cropped to its box; kept untinted in base, tinted per look in art.
        const base = document.createElement('canvas');
        base.width = bw;
        base.height = bh;
        const bg = base.getContext('2d')!;
        const img = bg.createImageData(bw, bh),
            imgN = bg.createImageData(bw, bh);
        for (let y = 0; y < bh; y++)
            for (let x = 0; x < bw; x++) {
                const i = (y + y0) * SW + (x + x0),
                    o = (y * bw + x) * 4;
                img.data[o] = px[i * 4];
                img.data[o + 1] = px[i * 4 + 1];
                img.data[o + 2] = px[i * 4 + 2];
                if (piece[i] !== k) {
                    img.data[o + 3] = 0;
                    continue;
                }
                const lum = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255,
                    pv = clamp01((0.93 - lum) / 0.08);
                const r = RIM * edge[i] * (1 - pv),
                    glass = GLASS + (0.9 - GLASS) * r,
                    glassN = GLASS_NIGHT + (0.8 - GLASS_NIGHT) * r;
                for (let c = 0; c < 3; c++) img.data[o + c] += (255 - img.data[o + c]) * r;
                img.data[o + 3] = cover[i] * (glass + (1 - glass) * pv);
                imgN.data[o] = img.data[o];
                imgN.data[o + 1] = img.data[o + 1];
                imgN.data[o + 2] = img.data[o + 2];
                imgN.data[o + 3] = cover[i] * (glassN + (1 - glassN) * pv);
            }
        bg.putImageData(img, 0, 0);
        const baseN = document.createElement('canvas');
        baseN.width = bw;
        baseN.height = bh;
        baseN.getContext('2d')!.putImageData(imgN, 0, 0);
        const art = document.createElement('canvas');
        art.width = bw;
        art.height = bh;
        const ag = art.getContext('2d')!;
        ag.drawImage(base, 0, 0);
        const tex = new CanvasTexture(art);
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = 4;
        // Sheet 0 is the whole piece (glass and paint); sheets 1..LAYERS hold paint at least as dark as their tone,
        // each with its own anti-aliased cut edge, so the relief has crisp, square edges with gaps between.
        const layers: Layer[] = [];
        for (let b = 1; b <= LAYERS; b++) {
            const mask = document.createElement('canvas');
            mask.width = bw;
            mask.height = bh;
            const mg = mask.getContext('2d')!,
                md = mg.createImageData(bw, bh);
            for (let y = 0; y < bh; y++)
                for (let x = 0; x < bw; x++) {
                    const i = (y + y0) * SW + (x + x0),
                        o = (y * bw + x) * 4;
                    if (piece[i] !== k) continue;
                    const d = darkAt(i),
                        pv = clamp01((d - 0.07) / 0.08);
                    md.data[o + 3] = cover[i] * pv * (b === 1 ? 1 : clamp01((d - thr[b]) / 0.035 + 0.5));
                }
            mg.putImageData(md, 0, 0);
            const cv = document.createElement('canvas');
            cv.width = bw;
            cv.height = bh;
            const lt = new CanvasTexture(cv);
            lt.colorSpace = SRGBColorSpace;
            lt.anisotropy = 4;
            layers.push({ mask, cv, g: cv.getContext('2d')!, tex: lt });
        }
        const mesh = new Group();
        const mats: MeshStandardMaterial[] = [],
            walls: MeshStandardMaterial[] = [];
        [{ tex }, ...layers].forEach((L, b) => {
            const geo = new PlaneGeometry(bw, bh, Math.ceil(bw / 16), Math.ceil(bh / 16));
            geo.translate(x0 + bw / 2 - cx, cy - (y0 + bh / 2), 0);
            // (Both materials: three.js draws a see-through, two-sided thing twice, back then front, looking its shader up again
            // each time, slow on phones. These are flat, so once looks the same.)
            const mat = new MeshStandardMaterial({
                map: L.tex,
                emissiveMap: L.tex,
                emissive: 0xffffff,
                transparent: true,
                alphaTest: 0.02,
                roughness: 0.5,
                metalness: 0,
                side: DoubleSide,
                forceSinglePass: true,
            });
            const uLayer = { value: b },
                uPC = { value: new Vector2(cx, cy) };
            mat.onBeforeCompile = (sh) => {
                sh.uniforms.uTime = U.uTime;
                sh.uniforms.uWind = U.uWind;
                sh.uniforms.uHaze = U.uHaze;
                sh.uniforms.uRip = U.uRip;
                sh.uniforms.uRipA = U.uRipA;
                sh.uniforms.uRipC = U.uRipC;
                sh.uniforms.uScaleZ = U.uScaleZ;
                sh.uniforms.uLayer = uLayer;
                sh.vertexShader =
                    'uniform float uTime;\nuniform float uWind;\nuniform float uHaze;\nuniform float uRip;\nuniform float uRipA;\nuniform vec2 uRipC;\nuniform float uScaleZ;\nuniform float uLayer;\n' +
                    RIPFN +
                    sh.vertexShader
                        .replace('#include <beginnormal_vertex>', NSHIFT)
                        .replace('#include <begin_vertex>', VSHIFT);
                sh.uniforms.uTide = U.uTide;
                sh.uniforms.uSlosh = U.uSlosh;
                sh.uniforms.uTilt = U.uTilt;
                sh.uniforms.uFloor = U.uFloor;
                sh.uniforms.uShow = U.uShow;
                sh.uniforms.uSpHide = U.uSpHide;
                sh.uniforms.uWipe = U.uWipe;
                sh.uniforms.uSpT = U.uSpT;
                sh.uniforms.uDark = U.uDark;
                sh.uniforms.uSpot = U.uSpot;
                sh.uniforms.uSpotA = U.uSpotA;
                sh.uniforms.uFrost = U.uFrost;
                sh.uniforms.uFrostAt = U.uFrostAt;
                sh.uniforms.uFrosted = U.uFrosted;
                sh.uniforms.uShape = U.uShape;
                sh.uniforms.uSunAt = U.uSunAt;
                sh.uniforms.uSunCol = U.uSunCol;
                sh.uniforms.uSunny = U.uSunny;
                sh.uniforms.uLampAt = U.uLampAt;
                sh.uniforms.uLampCol = U.uLampCol;
                sh.uniforms.uLamp = U.uLamp;
                sh.uniforms.uLampGlass = U.uLampGlass;
                sh.uniforms.uSunGlass = U.uSunGlass;
                sh.uniforms.uBow = U.uBow;
                sh.uniforms.uBowA = U.uBowA;
                sh.uniforms.uRime = U.uRime;
                sh.uniforms.uGlow = U.uGlow;
                sh.uniforms.uGlowA = U.uGlowA;
                sh.uniforms.uPC = uPC;
                sh.vertexShader =
                    'varying vec3 vTW;\nvarying vec2 vSP;\nuniform vec2 uPC;\n' +
                    sh.vertexShader.replace(
                        '#include <project_vertex>',
                        '#include <project_vertex>\nvTW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSP = vec2(position.x + uPC.x, uPC.y - position.y);',
                    );
                sh.fragmentShader =
                    TIDE_HEAD +
                    FROST +
                    SUNLIT +
                    sh.fragmentShader.replace(
                        '#include <dithering_fragment>',
                        '#include <dithering_fragment>\n' + TIDE,
                    );
            };
            const sheet = new Mesh(geo, mat);
            sheet.position.z = b * LAYER_GAP;
            sheet.renderOrder = b;
            sheet.receiveShadow = true;
            if (b > 0) {
                // Shadows in the shape of the cut-out, not of the sheet's rectangle.
                sheet.castShadow = true;
                sheet.customDepthMaterial = new MeshDepthMaterial({
                    depthPacking: RGBADepthPacking,
                    map: L.tex,
                    alphaTest: 0.5,
                });
                // Its shadow moves with it in the ripple.
                sheet.customDepthMaterial.onBeforeCompile = mat.onBeforeCompile;
            }
            mats.push(mat);
            mesh.add(sheet);
            // The step's side, below this sheet: copies of its cut-out, a shade darker, filling the gap (as one, bottom first).
            if (b > 0) {
                const wall = new MeshStandardMaterial({
                    map: L.tex,
                    color: 0xd6dde6,
                    emissive: 0xffffff,
                    emissiveMap: L.tex,
                    emissiveIntensity: 0.35,
                    transparent: true,
                    alphaTest: 0.35,
                    roughness: 0.7,
                    metalness: 0,
                    side: DoubleSide,
                    forceSinglePass: true,
                });
                wall.onBeforeCompile = mat.onBeforeCompile;
                const slices = new Mesh(
                    mergeGeometries(
                        Array.from({ length: WALL_SLICES - 1 }, (_, j) =>
                            geo.clone().translate(0, 0, (b - 1 + (j + 1) / WALL_SLICES) * LAYER_GAP),
                        ),
                    ),
                    wall,
                );
                slices.renderOrder = b - 0.5;
                mesh.add(slices);
                walls.push(wall);
            }
        });
        const home = new Vector3(cx - 397, 378 - cy, 0);
        mesh.position.copy(home);
        const tumble = new Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, (rz * Math.PI) / 180);
        return {
            mesh,
            mats,
            walls,
            layers,
            baseN,
            home,
            out: new Vector3(dx, -dy, dz),
            tumble,
            cx,
            cy,
            base,
            art,
            ag,
            tex,
            x0,
            y0,
        };
    });
};

// Tints the paint (tint: a colour and its strength) and fades to the clearer night glass (nightGlass, 0 to 1).
// shade: a colour multiplied into the glass with the night (a scene's nightShade), to sit it in a dark sky.
export const tintPanes = (
    panes: readonly Pane[],
    tint: readonly [string, number] | null,
    nightGlass: number,
    shade?: string,
) =>
    panes.forEach((m) => {
        const g = m.ag,
            n = nightGlass,
            src = n >= 0.5 ? m.baseN : m.base;
        g.globalCompositeOperation = 'copy';
        g.globalAlpha = n > 0 && n < 1 ? 1 - n : 1;
        g.drawImage(n >= 1 ? m.baseN : m.base, 0, 0);
        if (n > 0 && n < 1) {
            g.globalCompositeOperation = 'lighter';
            g.globalAlpha = n;
            g.drawImage(m.baseN, 0, 0);
        }
        g.globalAlpha = 1;
        if (tint) {
            g.globalCompositeOperation = 'color';
            g.globalAlpha = tint[1];
            g.fillStyle = tint[0];
            g.fillRect(0, 0, m.art.width, m.art.height);
            g.globalAlpha = 1;
            g.globalCompositeOperation = 'destination-in';
            g.drawImage(src, 0, 0);
        }
        if (shade && n > 0) {
            g.globalCompositeOperation = 'multiply';
            g.globalAlpha = n;
            g.fillStyle = shade;
            g.fillRect(0, 0, m.art.width, m.art.height);
            g.globalAlpha = 1;
            g.globalCompositeOperation = 'destination-in';
            g.drawImage(src, 0, 0);
        }
        g.globalCompositeOperation = 'source-over';
        m.tex.needsUpdate = true;
        m.layers.forEach((L) => {
            L.g.globalCompositeOperation = 'copy';
            L.g.drawImage(m.art, 0, 0);
            L.g.globalCompositeOperation = 'destination-in';
            L.g.drawImage(L.mask, 0, 0);
            L.g.globalCompositeOperation = 'source-over';
            L.tex.needsUpdate = true;
        });
    });
