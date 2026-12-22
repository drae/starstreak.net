// A low granite cenotaph on the sand, in 3D, as dawn services gather round. On its step a big wreath of
// poppies, and either side of that the hats of the two countries' soldiers: Australia's slouch hat and New Zealand's lemon
// squeezer.
import {
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    CylinderGeometry,
    DoubleSide,
    Group,
    Mesh,
    MirroredRepeatWrapping,
    PlaneGeometry,
    SphereGeometry,
    TorusGeometry,
    Vector3,
} from 'three';
import type { Object3D } from 'three';
import { clamp01, lerp, pick, rand, smooth } from '../../lib/util.ts';
import { bake, canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';

/** Where the middle of it stands: across the ground's patch and down it (each -1 to 1). */
export const CENOTAPH = { u: -0.6, depth: 0.1 } as const;
// How far it is turned towards the middle, and leans back. (It is seen from above, but by a camera that keeps its uprights
// upright: standing straight, it would look about to topple towards us.)
const TURN = 0.22,
    LEAN = -0.13;

/** Granite: dark, finely flecked. */
const paintStone = (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = '#c4c8d0';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) {
        g.fillStyle = pick([
            'rgba(255,255,255,0.4)',
            'rgba(40,46,60,0.32)',
            'rgba(120,130,150,0.4)',
            'rgba(232,214,206,0.3)',
        ]);
        g.fillRect(rand(0, W), rand(0, H), rand(0.8, 2.6), rand(0.8, 2.6));
    }
};

/** One stone, its faces a little uneven and its edges worn round. */
const makeStone = (w: number, h: number, d: number) => {
    const geo = new BoxGeometry(w, h, d, Math.ceil(w / 7), Math.ceil(h / 7), Math.ceil(d / 9)),
        p = geo.attributes.position,
        uv = geo.attributes.uv,
        half = [w / 2, h / 2, d / 2],
        [px, py] = [rand(0, 9), rand(0, 9)],
        R = 2.2,
        v = new Vector3();
    for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        // (Drawn in towards a smaller box, then out by the radius of its rounded edges.)
        const inner = new Vector3(...half.map((hf, a) => Math.max(-hf + R, Math.min(hf - R, v.getComponent(a))))),
            off = v.clone().sub(inner),
            bump = 0.9 * Math.sin(v.x * 0.16 + px) * Math.sin(v.y * 0.21 + py) + 0.5 * Math.sin(v.x * 0.37 + v.y * 0.3);
        if (off.lengthSq() > 0) inner.addScaledVector(off.normalize(), R + bump * 0.05);
        p.setXYZ(i, inner.x, inner.y, inner.z);
        // (Each its own part of the picture.)
        uv.setXY(i, px / 9 + uv.getX(i) * (Math.max(w, d) / 260), py / 9 + uv.getY(i) * (h / 260));
    }
    geo.computeVertexNormals();
    return geo;
};

// Its steps' tops, and how far the lower one comes forward (star pixels, from the middle of it on the sand).
const LOWER = 24,
    UPPER = 46,
    LEDGE = 64;
const makeCenotaph = () => {
    const all = new Group(),
        rough = canvasTex(512, 512, paintStone),
        stones = ['#969aa4', '#a4a7af', '#8c919c'].map((col) =>
            std(col, { map: rough, bumpMap: rough, bumpScale: 1.6, roughness: 0.72 }),
        ),
        // A stone from one height to another, narrowing by so much (times) to its top.
        add = (y0: number, y1: number, w: number, d: number, col: number, z = -20, narrow = 1) => {
            const geo = makeStone(w, y1 - y0, d),
                p = geo.attributes.position;
            for (let i = 0; i < p.count; i++) {
                const k = lerp(1, narrow, p.getY(i) / (y1 - y0) + 0.5);
                p.setX(i, p.getX(i) * k);
                p.setZ(i, p.getZ(i) * k);
            }
            geo.computeVertexNormals();
            const m = new Mesh(geo, stones[col]);
            m.position.set(0, (y0 + y1) / 2, z);
            all.add(m);
        };
    // (Mirrored where it repeats, so no seam shows.)
    rough.wrapS = rough.wrapT = MirroredRepeatWrapping;
    // (It goes down into the sand.)
    add(-14, LOWER, 280, 188, 0, 0);
    add(LOWER, UPPER, 196, 104, 1);
    add(UPPER, 136, 158, 80, 2);
    // (A low coping finishes it: with a shaft on top it loomed over the star.)
    add(136, 149, 170, 90, 1, -20, 0.94);
    return bake(all);
};

/** A wreath, facing z, its middle at 0, 0, 0: poppies thick all over a fat ring, dark leaves showing between and round them. */
const RING = 27,
    FAT = 8;
const makeWreath = () => {
    const wreath = new Group(),
        greens = ['#2d4a2b', '#3c5d34'].map((col) => std(col, { roughness: 0.85, side: DoubleSide })),
        reds = ['#b92822', '#cf4534', '#961d1a'].map((col) => std(col, { roughness: 0.7, side: DoubleSide })),
        black = std('#17131a', { roughness: 0.7 }),
        // A petal: broad, cupped, its edge turning out. (A poppy has four, one pair over the other.)
        petal = surface(
            8,
            6,
            (u, v) => {
                const a = (u - 0.5) * 2.1,
                    far = 7.4 * v * (1 - 0.1 * Math.cos(a * 5));
                return [
                    Math.sin(a) * far,
                    Math.cos(a) * far,
                    4.4 * v ** 1.7 - 0.9 * v ** 6 + 0.5 * v * Math.cos(a * 6),
                ];
            },
            true,
        ),
        heart = new SphereGeometry(2, 12, 8),
        leaf = surface(
            6,
            6,
            (u, v) => {
                const wide = 2.9 * Math.sin(Math.PI * v ** 0.8) * (u * 2 - 1);
                return [wide, v * 13, 1.6 * Math.sin(Math.PI * v) - Math.abs(wide) * 0.35];
            },
            true,
        ),
        // Sets something on the ring: so far round it, and round the thick of it (0: facing us, + outward), facing out from there.
        on = (o: Object3D, a: number, b: number, off: number) => {
            const spoke = new Group(),
                tilt = new Group();
            tilt.rotation.x = -b;
            tilt.position.set(0, RING + Math.sin(b) * (FAT + off), Math.cos(b) * (FAT + off));
            tilt.add(o);
            spoke.add(tilt);
            spoke.rotation.z = -a;
            wreath.add(spoke);
        };
    wreath.add(new Mesh(new TorusGeometry(RING, FAT, 12, 48), greens[0]));
    for (let i = 0; i < 44; i++) {
        const m = new Mesh(leaf, greens[i % 2]),
            out = i % 3 !== 0;
        m.rotation.set(0.35, 0, (out ? 0 : Math.PI) + rand(-0.9, 0.9));
        on(m, (i / 44) * TAU, out ? 0.95 : -0.9, -1);
    }
    [
        { n: 13, b: 0.72 },
        { n: 11, b: -0.12 },
        { n: 8, b: -0.95 },
    ].forEach(({ n, b }, row) => {
        for (let i = 0; i < n; i++) {
            const flower = new Group(),
                red = reds[(i + row) % 3];
            for (let k = 0; k < 4; k++) {
                const m = new Mesh(petal, red);
                m.rotation.z = (k * Math.PI) / 2;
                m.position.z = k % 2 ? 0.9 : 0;
                flower.add(m);
            }
            const mid = new Mesh(heart, black);
            mid.position.z = 1.6;
            flower.add(mid);
            flower.rotation.set(rand(-0.2, 0.2), rand(-0.2, 0.2), rand(0, TAU));
            on(flower, ((i + row * 0.5) / n) * TAU + rand(-0.05, 0.05), b, 0.6);
        }
    });
    return bake(wreath);
};

type Place = readonly [x: number, y: number, z: number];
/** A surface from its places at (u, v), each 0 to 1: u round it (or across it, open), v along. */
const surface = (nu: number, nv: number, at: (u: number, v: number) => Place, open = false) => {
    const pos: number[] = [],
        uv: number[] = [],
        index: number[] = [];
    for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
            pos.push(...at(i / nu, j / nv));
            uv.push((i / nu) * 3, j / nv);
            if (i === nu || j === nv) continue;
            const q = j * (nu + 1) + i;
            index.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1);
        }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    if (open) return geo;
    // (Where it closes on itself its two edges are lit as one.)
    const n = geo.attributes.normal;
    for (let j = 0; j <= nv; j++) {
        const a = j * (nu + 1),
            b = a + nu,
            m = new Vector3().fromBufferAttribute(n, a).add(new Vector3().fromBufferAttribute(n, b)).normalize();
        [a, b].forEach((q) => n.setXYZ(q, m.x, m.y, m.z));
    }
    return geo;
};
const TAU = Math.PI * 2;
// The crown's half-width at the brim, and how much longer it is front to back.
const CROWN = 17,
    OVAL = 1.18;

/** Felt, lightly mottled. */
const felt = (col: string) => {
    const nap = canvasTex(128, 128, (g, W, H) => {
        g.fillStyle = '#e8e4dc';
        g.fillRect(0, 0, W, H);
        for (let i = 0; i < 1500; i++) {
            g.fillStyle = Math.random() < 0.5 ? 'rgba(90,76,52,0.13)' : 'rgba(255,255,246,0.2)';
            g.fillRect(rand(0, W), rand(0, H), rand(1, 3), 1);
        }
    });
    return std(col, { map: nap, bumpMap: nap, bumpScale: 0.5, roughness: 1, side: DoubleSide, envMapIntensity: 0.6 });
};
/** The folded cloth round the crown, from a height up it to another, standing so far out of it. */
const band = (y0: number, y1: number, r: (y: number) => number, out: number, folds: number) =>
    surface(48, folds * 6, (u, v) => {
        const a = u * TAU,
            y = lerp(y0, y1, v),
            k = r(y) + out * (0.55 + 0.45 * Math.abs(Math.sin(v * Math.PI * folds))) * smooth(Math.min(v, 1 - v) * 9);
        return [Math.sin(a) * k, y, Math.cos(a) * k * OVAL];
    });

/** Australia's: a wide brim turned up on one side and pinned there with the badge of the rising sun, and a crown creased along
 * its top. (Its brim is round 0, 0, 0; its front towards z.) */
const makeSlouch = () => {
    const hat = new Group(),
        cloth = felt('#b39a6b'),
        TALL = 25,
        wide = (y: number) => CROWN * (1 - 0.16 * (y / TALL) ** 1.5),
        add = (geo: BufferGeometry, mat = cloth) => {
            const m = new Mesh(geo, mat);
            hat.add(m);
            return m;
        };
    // The crown, its top rounded over and creased from front to back.
    add(
        surface(56, 26, (u, v) => {
            const a = u * TAU,
                side = clamp01(v / 0.62),
                over = clamp01((v - 0.62) / 0.38),
                r = wide(side * TALL) * Math.cos((over * Math.PI) / 2) ** 0.75,
                x = Math.sin(a) * r,
                z = Math.cos(a) * r * OVAL,
                pinch = 1 - 0.22 * smooth(side) * smooth((Math.cos(a) - 0.2) / 0.8),
                y = side * TALL + 4.5 * Math.sin((over * Math.PI) / 2);
            return [x * pinch, y - 9 * over ** 0.6 * Math.exp(-((x / 5.5) ** 2)), z];
        }),
    );
    // The brim: turned up against the crown on its right-hand side (our left).
    add(
        surface(72, 10, (u, v) => {
            const a = u * TAU,
                off = Math.abs(((a - TAU * 0.75 + Math.PI * 3) % TAU) - Math.PI),
                up = 1.38 * (1 - smooth((off - 0.45) / 0.75)),
                far = v * 21,
                bow = up * smooth(v * 2.2) - 0.1 * (1 - up / 1.38) * Math.sin(v * Math.PI),
                r = CROWN * 0.97 + far * Math.cos(bow);
            return [
                Math.sin(a) * r,
                far * Math.sin(bow) + 1.4 * v * Math.cos(a) ** 2 * (1 - up / 1.38),
                Math.cos(a) * (CROWN * 0.97 * OVAL + far * Math.cos(bow)),
            ];
        }),
    );
    add(band(0.5, 10.5, wide, 1.7, 4), std('#d5c497', { roughness: 1, side: DoubleSide }));
    // The badge, on the turned-up side.
    const badge = new Group(),
        brass = std('#b98a35', { roughness: 0.35, metalness: 0.7 });
    for (let i = 0; i < 7; i++) {
        const ray = new Mesh(new BoxGeometry(1.5, 5.6, 0.7), brass);
        ray.geometry.translate(0, 3.2, 0);
        ray.rotation.z = ((i - 3) / 3) * 1.35;
        badge.add(ray);
    }
    const boss = new Mesh(new SphereGeometry(2, 12, 8), brass);
    boss.scale.z = 0.5;
    badge.add(boss);
    badge.position.set(-CROWN - 7.4, 9, 0);
    badge.rotation.set(0, -Math.PI / 2, 0);
    hat.add(badge);
    return hat;
};

/** New Zealand's: a tall crown pinched to a point by four dents, a red band, and a flat stiff brim. */
const makeSqueezer = () => {
    const hat = new Group(),
        cloth = felt('#9c8c60'),
        TALL = 39,
        wide = (y: number) => CROWN * Math.max(0, 1 - (y / TALL) ** 1.9 * 0.86),
        add = (geo: BufferGeometry, mat = cloth) => hat.add(new Mesh(geo, mat));
    add(
        surface(72, 26, (u, v) => {
            const a = u * TAU,
                top = clamp01((v - 0.86) / 0.14),
                y = clamp01(v / 0.86) * TALL,
                // (The dents are at the front, the back and the sides, with a ridge between each two.)
                dent = 0.42 * Math.cos(a * 2) ** 2 * smooth((y / TALL - 0.24) / 0.4),
                r = wide(y) * (1 - dent) * Math.sqrt(1 - top * top);
            return [Math.sin(a) * r, y + 1.6 * top, Math.cos(a) * r * lerp(OVAL, 1, y / TALL)];
        }),
    );
    add(
        surface(64, 6, (u, v) => {
            const a = u * TAU,
                far = v * 20;
            return [
                Math.sin(a) * (CROWN * 0.97 + far),
                -0.9 * Math.sin(v * Math.PI) + 0.6 * v,
                Math.cos(a) * (CROWN * 0.97 * OVAL + far),
            ];
        }),
    );
    add(band(0.4, 3.8, wide, 1.5, 1), std('#8d7d54', { roughness: 1, side: DoubleSide }));
    add(band(3.4, 8, wide, 1.8, 1), std('#a92a2c', { roughness: 0.95, side: DoubleSide }));
    add(band(7.6, 11, wide, 1.5, 1), std('#8d7d54', { roughness: 1, side: DoubleSide }));
    const badge = new Mesh(new CylinderGeometry(3, 3, 0.9, 16), std('#b98a35', { roughness: 0.35, metalness: 0.7 }));
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, 6, CROWN * OVAL + 1.6);
    hat.add(badge);
    return hat;
};

/** Stands it on the sand, the wreath and the hats on its step. */
export const standMemorial = ({ gx, grx, s, starX }: World, stand: Stand) => {
    const all = new Group(),
        soft = canvasTex(64, 64, (g, W) => {
            const r = g.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
            r.addColorStop(0, 'rgba(38,28,40,0.42)');
            r.addColorStop(0.6, 'rgba(38,28,40,0.2)');
            r.addColorStop(1, 'rgba(38,28,40,0)');
            g.fillStyle = r;
            g.fillRect(0, 0, W, W);
        }),
        shade = std(0xffffff, { map: soft, transparent: true, depthWrite: false });
    all.add(makeCenotaph());
    [
        { hat: makeSlouch(), x: -91, turn: 0.42 },
        { hat: makeSqueezer(), x: 91, turn: -0.5 },
    ].forEach(({ hat: parts, x, turn }) => {
        const hat = bake(parts);
        hat.scale.setScalar(1.12);
        hat.rotation.y = turn;
        hat.position.set(x, LOWER + 2.5, LEDGE - 3);
        // (Its shadow, on the step.)
        const under = new Mesh(new PlaneGeometry(108, 78), shade);
        under.rotation.x = -Math.PI / 2;
        under.position.set(x + 6, LOWER + 0.9, LEDGE - 6);
        all.add(under, hat);
    });
    // (Leaning back on the upper step.)
    const wreath = makeWreath();
    wreath.scale.setScalar(1.35);
    wreath.position.set(0, LOWER + 54, LEDGE - 18);
    wreath.rotation.x = -0.24;
    all.add(wreath);
    // (Each throws its shadow on the rest.)
    all.traverse((o) => {
        if (o instanceof Mesh && o.material !== shade) o.castShadow = o.receiveShadow = true;
    });
    all.rotation.y = TURN;
    const back = new Group();
    back.rotation.x = LEAN;
    back.add(all);
    const size = Math.min(1, grx / s / 600);
    back.scale.setScalar(size);
    stand(back, starX(gx + grx * CENOTAPH.u), { depth: CENOTAPH.depth });
};

/** Its shadow on the sand: long, towards us and to the left, away from the light low over the sea. */
export const memorialShadow = ({ bc, gx, grx, s, groundAt }: World) => {
    const k = s * Math.min(1, grx / s / 600),
        x = gx + grx * CENOTAPH.u,
        y = groundAt(x, CENOTAPH.depth);
    bc.fillStyle = 'rgba(48,40,66,0.044)';
    // (Soft: many faint coats, each wider and reaching further, though not on the side the light is.)
    const COATS = 16;
    for (let i = 0; i < COATS; i++) {
        const out = (i / (COATS - 1) - 0.4) * 30,
            at = (
                [
                    [-150, -26],
                    [120, -26],
                    [146, 0],
                    [128, 24],
                    [50, 46],
                    [-90, 50],
                    [-205, 42],
                    [-222, 20],
                ] as const
            ).map(([px, py]) => [
                x + (px + (px < 0 ? -out * 2.2 : out * 0.15)) * k,
                y + (py + (py > 0 ? out : -out) * 0.4) * k,
            ]);
        // (Through the middle of each side, rounding every corner.)
        bc.beginPath();
        at.forEach(([ax, ay], n) => {
            const [bx, by] = at[(n + 1) % at.length];
            if (n === 0) {
                const [zx, zy] = at[at.length - 1];
                bc.moveTo((zx + ax) / 2, (zy + ay) / 2);
            }
            bc.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
        });
        bc.fill();
    }
};
