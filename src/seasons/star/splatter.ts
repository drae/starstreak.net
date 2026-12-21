// The splatter: the star is wiped clean in back-and-forth strokes, then it is painted as a splatter painting
// is, one colour at a time, lightest first (the darker paint
// sits on top, as in the relief), each colour a single flick of a brush across the star: every splat of that colour
// lands as the flick sweeps over it, fast, and spreads out from its middle in a moment. All worked out offline
// (scripts/make-splat.mjs): here it is only loaded, once the page is quiet.
import { CanvasTexture, Color, Mesh } from 'three';
import { rand } from '../../lib/util.ts';
import { SPLAT_DATA, SPLAT_MAP } from '../config.ts';
import { glowGeo, glowMat } from './glow.ts';
import { SH, SW } from './pieces.ts';
import type { Picture } from './picture.ts';
import type { StarUniforms } from './uniforms.ts';

/** What make-splat.mjs writes: how long it all takes (s), the colours, which way each one's flick goes, and the drops: where,
 * how big, when (0 to 1) and which colour. */
interface SplatData {
    len: number;
    colours: string[];
    flicks: [x: number, y: number][];
    drops: [x: number, y: number, R: number, t0: number, colour: number][];
}
/** A drop: where it lands (star pixels), its size, when (0 to 1), its colour, and which way it comes in from. */
interface Drop {
    x: number;
    y: number;
    R: number;
    t0: number;
    col: string;
    k: number;
    ox: number;
    oy: number;
}
/** How long the wipe takes, when the flicks start, and how long a blob is in the air (seconds). */
export const SPL_WIPE = 1.7,
    SPL_T0 = 1.9,
    SPL_FLY = 0.09;

export const makeSplatter = ({ piece }: Picture, U: StarUniforms) => {
    // The blobs in flight: a few discs reused, each coming in from in front of the star and off to one side and landing
    // where its splat starts (perspective shrinks it as it nears the glass). Shown at no strength on the first frame, so
    // the shader is built then.
    const blobs = Array.from({ length: 16 }, (_, i) => {
        const bu = { uTime: U.uTime, uCol: { value: new Color() }, uA: { value: 0 }, uSeed: { value: i * 1.7 } };
        const bm = new Mesh(
            glowGeo(
                [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0],
                [-1, -1, 1, -1, -1, 1, 1, 1],
                [0, 0, 0, 0],
                [0, 1, 2, 1, 3, 2],
            ),
            glowMat(
                'splatblob',
                bu,
                'uniform vec3 uCol;\nuniform float uA;\nuniform float uSeed;\n',
                `// A wet blob of paint, wobbling as it flies, with a small glint.
float an = atan(vG.y, vG.x), r = length(vG) / (0.88 + 0.06 * sin(3.0 * an + uTime * 17.0 + uSeed) + 0.04 * sin(5.0 * an - uTime * 23.0 + uSeed * 2.0));
vec2 hp = vG - vec2(-0.3, 0.32);
float a = smoothstep(1.0, 0.9, r) * uA, hl = exp(-dot(hp, hp) * 70.0);
gl_FragColor = vec4(mix(uCol, vec3(1.0), hl * 0.55), a);`,
            ),
        );
        bm.material.depthTest = false;
        bm.renderOrder = 80;
        bm.frustumCulled = false;
        bm.visible = false;
        return { m: bm, u: bu };
    });
    let loading = false;
    const splatter = {
        blobs,
        /** The drops (null until loaded), and how long they take to land, all told (seconds). */
        drops: null as Drop[] | null,
        len: 5,
        /** Loads the drops and the map, if they aren't already loading or loaded. */
        load() {
            if (loading) return;
            loading = true;
            const img = new Image();
            Promise.all([
                fetch(SPLAT_DATA).then((r): Promise<SplatData> => r.json()),
                new Promise<Event>((ok, no) => {
                    img.onload = ok;
                    img.onerror = no;
                    img.src = SPLAT_MAP;
                }),
            ])
                .then(([d]) => {
                    // (A new texture: the stand-in was made at another size, and a texture can't change size once on the GPU.)
                    const tx = new CanvasTexture(img);
                    tx.flipY = false;
                    U.uSpT.value = tx;
                    splatter.len = d.len;
                    splatter.drops = d.drops.map(([x, y, R, t0, j]) => {
                        const [fx, fy] = d.flicks[j],
                            k = piece[Math.min(SH - 1, y) * SW + Math.min(SW - 1, x)];
                        // In from the side the flick starts from, a little scattered.
                        return {
                            x,
                            y,
                            R,
                            t0,
                            col: d.colours[j],
                            k: k < 0 ? 0 : k,
                            ox: -fx + rand(-0.25, 0.25),
                            oy: fy + rand(-0.25, 0.25),
                        };
                    });
                })
                .catch(() => {
                    loading = false;
                });
        },
    };
    return splatter;
};
