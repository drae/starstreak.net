// The red dragon of Wales, in 3D: a long low neck, a broad head with a jutting jaw and ridged horns, whips of spines down its back,
// wings whose fingers run on past their skin, and a barbed tail. It flies past behind the star, breathing fire over its left arm.
import {
    BufferAttribute,
    BufferGeometry,
    CatmullRomCurve3,
    DoubleSide,
    Group,
    Matrix4,
    Mesh,
    SphereGeometry,
    Vector3,
} from 'three';
import type { Material } from 'three';
import { clamp01, lerp, rand, smooth } from '../../lib/util.ts';
import { limb, skinOver, solid, spike } from '../geometry.ts';
import type { P3 } from '../geometry.ts';
import { bake, canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';

// ---- Shapes. The dragon's nose is towards x, y is up, and it is some 290 from nose to tail.

// ---- Its hide.

/** Red, deeper along the back, orange low on its sides and a pale plated belly; scaled all over. (Its belly at the top and bottom
 * edges, its back along the middle, its nose on the left.) */
const paintHide = (g: CanvasRenderingContext2D, W: number, H: number, limbs = false) => {
    const across = g.createLinearGradient(0, 0, 0, H);
    (
        [
            [0, '#e8c88a'],
            [0.1, '#dfae66'],
            [0.15, '#d9662c'],
            [0.27, '#cf2d1c'],
            [0.4, '#a81a17'],
            [0.5, '#6f1013'],
        ] as const
    ).forEach(([o, col]) => {
        across.addColorStop(o, col);
        across.addColorStop(1 - o, col);
    });
    // (On its limbs, red all round.)
    g.fillStyle = limbs ? '#b8231a' : across;
    g.fillRect(0, 0, W, H);
    // Dark saddles coming down from its back.
    for (let x = 14; x < W && !limbs; x += rand(30, 44)) {
        const wide = rand(8, 14),
            deep = H * rand(0.12, 0.22);
        g.fillStyle = `rgba(52,8,14,${rand(0.4, 0.62)})`;
        [-1, 1].forEach((dir) => {
            g.beginPath();
            g.moveTo(x - wide, H / 2);
            g.quadraticCurveTo(x - wide * 0.5, H / 2 + dir * deep * 0.5, x + rand(-3, 3), H / 2 + dir * deep);
            g.quadraticCurveTo(x + wide * 0.6, H / 2 + dir * deep * 0.5, x + wide, H / 2);
            g.fill();
        });
    }
    // Scales: rows of little arcs, each with a shadow under it and light on it.
    for (let row = 0, y = limbs ? 0 : H * 0.13; y < (limbs ? H : H * 0.87); y += 7, row++)
        for (let x = row % 2 ? 0 : 5; x < W; x += 10) {
            g.lineWidth = 1.4;
            g.strokeStyle = `rgba(46,4,10,${rand(0.2, 0.42)})`;
            g.beginPath();
            g.arc(x, y, 5, -1.3, 1.3);
            g.stroke();
            g.lineWidth = 1;
            g.strokeStyle = `rgba(255,170,110,${rand(0.05, 0.26)})`;
            g.beginPath();
            g.arc(x - 1.6, y, 5, -1.1, 1.1);
            g.stroke();
        }
    // The plates of its belly.
    for (let x = 0; x < W && !limbs; x += 13) {
        g.fillStyle = 'rgba(96,44,16,0.4)';
        g.fillRect(x, 0, 2.4, H * 0.125);
        g.fillRect(x, H * 0.875, 2.4, H * 0.125);
    }
};

// ---- Its wings, laid out flat: how far out they reach (o), and back from the shoulder (b).

type Flat = readonly [o: number, b: number];
const SHOULDER: Flat = [0, 0],
    ELBOW: Flat = [36, -20],
    WRIST: Flat = [72, -15],
    HIP: readonly [Flat, Flat] = [
        [2, 5],
        [5, 80],
    ],
    // The fingers' tips, from the front one back, and how far each bows forward.
    TIPS: readonly (readonly [...Flat, number])[] = [
        [188, 6, 0.17],
        [181, 46, 0.14],
        [160, 82, 0.12],
        [127, 108, 0.1],
        [88, 116, 0.07],
    ],
    // How far along its fingers the skin goes, and how much less between them.
    SKIN = 0.83,
    SCALLOP = 0.2;
const finger = (i: number, r: number): Flat => {
    const [to, tb, bow] = TIPS[i],
        [o0, b0] = WRIST,
        // (Bowed forward: square to its own line.)
        co = (o0 + to) / 2 + (tb - b0) * bow,
        cb = (b0 + tb) / 2 - (to - o0) * bow,
        q = 1 - r;
    return [q * q * o0 + 2 * q * r * co + r * r * to, q * q * b0 + 2 * q * r * cb + r * r * tb];
};
const mix2 = (p: Flat, q: Flat, k: number): Flat => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
const arm = (v: number) => (v < 0.5 ? mix2(WRIST, ELBOW, v * 2) : mix2(ELBOW, SHOULDER, v * 2 - 1));

/** The skin between the fingers: flat, with how much each point of it billows (0 to 1). */
const wingSkin = () => {
    const ACROSS = 7,
        ALONG = 9,
        flat: number[] = [],
        uv: number[] = [],
        idx: number[] = [];
    TIPS.forEach((_, i) => {
        const last = i === TIPS.length - 1,
            first = flat.length / 3;
        for (let j = 0; j <= ACROSS; j++)
            for (let k = 0; k <= ALONG; k++) {
                const v = j / ACROSS,
                    r = (k / ALONG) * ((last ? lerp(SKIN, 1, v) : SKIN) - SCALLOP * Math.sin(Math.PI * v) ** 0.9),
                    near = finger(i, r),
                    far = last ? mix2(HIP[0], HIP[1], r) : finger(i + 1, r);
                let [o, b] = mix2(near, far, v);
                if (last) {
                    // (Its near edge follows the arm.)
                    const at = arm(v),
                        straight = mix2(WRIST, HIP[0], v);
                    o += (at[0] - straight[0]) * (1 - r);
                    b += (at[1] - straight[1]) * (1 - r);
                }
                flat.push(o, Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, (k / ALONG) * 0.8)), b);
                uv.push((o + 6) / 200, 1 - (b + 40) / 165);
                if (j < ACROSS && k < ALONG) {
                    const p = first + j * (ALONG + 1) + k,
                        q = p + ALONG + 1;
                    idx.push(p, p + 1, q, p + 1, q + 1, q);
                }
            }
    });
    return { flat: new Float32Array(flat), uv: new Float32Array(uv), idx };
};
/** Painted like a moth's: glowing orange by the wrist, red, then dark at the edge, with broken dark bands across. */
const paintWing = (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.scale(W / 200, H / 165);
    g.translate(6, 40);
    const [wo, wb] = WRIST,
        hot = g.createRadialGradient(wo + 22, wb + 34, 4, wo, wb, 142);
    hot.addColorStop(0, '#e8792a');
    hot.addColorStop(0.32, '#d8431d');
    hot.addColorStop(0.62, '#b81f1a');
    hot.addColorStop(1, '#560b14');
    g.fillStyle = hot;
    g.fillRect(-10, -45, 220, 180);
    // Veins, branching off the way the fingers go.
    g.strokeStyle = 'rgba(110,16,16,0.4)';
    g.lineWidth = 0.55;
    for (let n = 0; n < 60; n++) {
        const a = rand(-0.35, 2.5),
            r0 = rand(12, 80),
            r1 = r0 + rand(14, 34);
        g.beginPath();
        g.moveTo(wo + Math.cos(a) * r0, wb + Math.sin(a) * r0);
        g.lineTo(wo + Math.cos(a + rand(-0.09, 0.09)) * r1, wb + Math.sin(a + rand(-0.09, 0.09)) * r1);
        g.stroke();
    }
    g.lineCap = 'round';
    // (Each blotch in a few coats, so its edge is soft.)
    [40, 58, 77, 97, 116].forEach((r, ring) => {
        for (let a = -0.4; a < 2.6; a += rand(0.13, 0.24)) {
            if (Math.random() < 0.15) continue;
            const long = rand(0.05, 0.14),
                rr = r + rand(-5, 5),
                wide = rand(4, 9) * (1 - ring * 0.06),
                dark = rand(0.13, 0.22);
            for (let coat = 0; coat < 5; coat++) {
                g.strokeStyle = `rgba(44,5,16,${dark})`;
                g.lineWidth = wide * (1 - coat * 0.17);
                g.beginPath();
                g.arc(wo, wb, rr, a + coat * 0.006, a + long - coat * 0.006);
                g.stroke();
            }
        }
    });
};
/** Its bones: the arm, the fingers (running on past the skin, as spikes) and a claw at the wrist. (As flat as the skin.) */
const wingBones = () => {
    const bones = new Group(),
        one = std(0xffffff),
        flat = ([o, b]: Flat, up = 0): P3 => [o, up, b];
    [
        limb(
            [
                [-7, -3, 3],
                flat(SHOULDER),
                flat(mix2(SHOULDER, ELBOW, 0.5), 1.5),
                flat(ELBOW),
                flat(mix2(ELBOW, WRIST, 0.5), 0.5),
                flat(WRIST),
            ],
            // (A round shoulder, a thick upper arm, and a knuckle at the end.)
            (u) => lerp(8.6, 3.1, u ** 0.6) * Math.min(1, 0.35 + u * 6) + 1.1 * Math.exp(-(((u - 0.55) / 0.07) ** 2)),
            26,
            10,
        ),
        ...TIPS.map((_, i) =>
            limb(
                [0, 0.25, 0.5, 0.75, 1].map((r) => flat(finger(i, r))),
                (u) => 2.1 * (1 - u) ** 0.65 + 0.12,
                16,
                6,
            ),
        ),
        spike(flat(WRIST), [WRIST[0] + 13, 3, WRIST[1] - 17], 2.6, 3),
        spike(flat(WRIST), [WRIST[0] + 3, 3, WRIST[1] - 16], 2.1, 3),
    ].forEach((geo) => bones.add(new Mesh(geo, one)));
    return (bake(bones).children[0] as Mesh).geometry;
};

/** How a wing is held: how high its arm is, how much more its hand is, how far it is folded, how it billows and trails. */
interface Beat {
    arm: number;
    hand: number;
    fold: number;
    billow: number;
    trail: number;
}
/** Puts a wing's points where they are at this point of its beat: folded about the wrist, then bent upwards along its length. */
const bendWing = (geo: BufferGeometry, flat: Float32Array, side: number, beat: Beat, skin: boolean) => {
    const pos = geo.attributes.position as BufferAttribute,
        STEP = 4,
        out = [0],
        up = [0];
    for (let n = 1; n <= 56; n++) {
        const o = n * STEP,
            a = beat.arm + beat.hand * smooth((o - 34) / 60) + beat.hand * 0.5 * smooth((o - 90) / 100);
        out.push(out[n - 1] + Math.cos(a) * STEP);
        up.push(up[n - 1] + Math.sin(a) * STEP);
    }
    for (let i = 0; i < pos.count; i++) {
        let o = flat[i * 3],
            b = flat[i * 3 + 2];
        const lift = flat[i * 3 + 1],
            hand = beat.fold * smooth((o - 40) / 34);
        if (hand > 0) {
            const c = Math.cos(hand),
                q = Math.sin(hand),
                [wo, wb] = WRIST,
                x = o - wo,
                y = b - wb;
            o = wo + x * c - y * q;
            b = wb + x * q + y * c;
        }
        const n = Math.min(55, Math.max(0, o / STEP)),
            n0 = Math.floor(n),
            y =
                lerp(up[n0], up[n0 + 1], n - n0) +
                (skin ? lift * beat.billow : lift) +
                beat.trail * Math.max(0, b / 100) ** 1.4 * smooth(o / 60);
        pos.setXYZ(i, -b, y, side * (o < 0 ? o : lerp(out[n0], out[n0 + 1], n - n0)));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
};

// ---- Its body: [along, height, half its height, half its width], from the back of its head to its tail.
const BODY = [
    [96, -5, 6.6, 7],
    [84, -8, 6, 6.4],
    [70, -7, 7, 7.2],
    [54, -1, 10.5, 10.5],
    [36, 4, 15.5, 14.5],
    [16, 4, 16, 14.5],
    [-4, 5, 13.5, 12.5],
    [-22, 6, 11, 10.5],
    [-42, 6, 7.8, 7.4],
    [-66, 4, 5.4, 5.2],
    [-94, 3, 3.8, 3.6],
    [-122, 4, 2.8, 2.7],
    [-152, 6, 2.1, 2.1],
] as const;
const RINGS = 64,
    AROUND = 18;
/** The same, evenly along it and smooth. */
const REST = (() => {
    const mid = new CatmullRomCurve3(BODY.map(([x, y]) => new Vector3(x, y, 0))),
        girth = new CatmullRomCurve3(BODY.map(([, , h, w], i) => new Vector3(i * 10, h, w)));
    return Array.from({ length: RINGS }, (_, i) => {
        const u = i / (RINGS - 1),
            m = mid.getPoint(u),
            g = girth.getPoint(u);
        return { x: m.x, y: m.y, tall: g.y, wide: g.z };
    });
})();

const makeHead = (hide: Material) => {
    const horn = std('#4b433d', { roughness: 0.6 }),
        bone = std('#f4ead0', { roughness: 0.45 }),
        jawSkin = std('#dfbd84', { roughness: 0.75 }),
        gum = std('#6d1620', { roughness: 0.5 }),
        tongueRed = std('#c8404a', { roughness: 0.4 }),
        brow = std('#7d1414'),
        amber = std('#ffc21c', { roughness: 0.2, emissive: '#c26a00', emissiveIntensity: 0.7 }),
        black = std('#0d0808', { roughness: 0.3 }),
        skull = new Group(),
        jaw = new Group(),
        put = (to: Group, geo: BufferGeometry, mat: Material) => {
            const m = new Mesh(geo, mat);
            to.add(m);
            return m;
        };
    put(
        skull,
        solid([
            [-6, 0, 0.5, 0.5, 0.5],
            [-5, 0, 6.5, 6.5, 6],
            [3, 2, 10, 9, 5],
            [11, 2, 11, 8.6, 3.6],
            [19, 0.5, 9.6, 6, 2.6],
            [29, -1, 9.2, 4.6, 2.2],
            [38, -1.5, 8.4, 4.6, 2],
            [45, -2.4, 5.8, 3.4, 1.6],
            [48, -3, 0.4, 0.4, 0.4],
        ]),
        hide,
    );
    // The roof of its mouth, and its upper teeth.
    put(
        skull,
        solid(
            [
                [2, -3, 6, 0.5, 1],
                [20, -2.8, 8, 0.5, 1],
                [38, -3.6, 7, 0.5, 1],
                [44, -4, 3, 0.4, 0.6],
            ],
            10,
        ),
        gum,
    );
    [-1, 1].forEach((sd) => {
        for (let i = 0; i < 7; i++) {
            const x = 14 + i * 4.6,
                z = sd * (9.2 - Math.max(0, i - 3) ** 1.5 * 0.55);
            put(skull, spike([x, -2.4, z], [x - 1, -6.4 - (i % 3) * 1.3 - (i === 5 ? 2.4 : 0), z * 0.98], 1.15), bone);
        }
        // Its eye, deep under a heavy slanting brow.
        const eye = put(skull, new SphereGeometry(3.9, 16, 12), amber),
            slit = put(skull, new SphereGeometry(1, 10, 8), black);
        eye.position.set(14, 5.2, sd * 8.6);
        slit.scale.set(0.8, 2.6, 0.7);
        slit.position.set(15.2, 4.7, sd * 12);
        put(
            skull,
            limb(
                [
                    [2, 11, sd * 8],
                    [10, 10.6, sd * 10.6],
                    [17, 7.6, sd * 11],
                    [25, 3.4, sd * 8],
                ],
                (u) => 3.1 * Math.sin(Math.PI * lerp(0.16, 0.97, u)) ** 0.8 + 0.2,
                12,
                8,
            ),
            brow,
        );
        // Nostrils.
        const nostril = put(skull, new SphereGeometry(1.5, 10, 8), black);
        nostril.scale.set(1.3, 0.8, 0.8);
        nostril.position.set(42, 1.3, sd * 3.9);
        // Two pairs of horns, ridged, waving back.
        const ridged = (r: number, n: number) => (u: number) =>
            r * (1 - u) ** 0.75 * (1 + 0.16 * Math.sin(u * n * Math.PI * 2)) + 0.12;
        put(
            skull,
            limb(
                [
                    [1, 8, sd * 5],
                    [-5, 19, sd * 8.5],
                    [-15, 24, sd * 10],
                    [-24, 32, sd * 9.5],
                    [-37, 34, sd * 14],
                ],
                ridged(3.4, 11),
                56,
                9,
            ),
            horn,
        );
        put(
            skull,
            limb(
                [
                    [-2, 3, sd * 9],
                    [-11, 5, sd * 15],
                    [-19, 2, sd * 18.5],
                    [-30, 6, sd * 23],
                ],
                ridged(2.2, 8),
                40,
                8,
            ),
            horn,
        );
        // Frills behind its jaw.
        [
            [-3, -3, 15, -13],
            [-1, -6, 13, -9],
        ].forEach(([x, y, z, back]) => put(skull, spike([x, y, sd * 6], [x + back, y - 3, sd * z], 1.7, 1.5), brow));
    });
    // A horn on its nose.
    put(
        skull,
        limb(
            [
                [34, 2, 0],
                [35, 6.5, 0],
                [31.5, 11.5, 0],
            ],
            (u) => 2 * (1 - u) + 0.1,
            8,
            8,
        ),
        horn,
    );

    // The jaw, deeper and wider than the snout, its teeth standing up outside it. (From its hinge.)
    put(
        jaw,
        solid([
            [-3, 0, 0.5, 0.5, 0.5],
            [0, 0, 8.6, 1.4, 4],
            [10, -0.6, 10.8, 1.2, 5.6],
            [22, -0.4, 11.4, 1, 6.6],
            [33, 0.6, 10.4, 1, 6.8],
            [42, 1.8, 7, 1, 5.2],
            [46, 2.4, 0.5, 0.4, 0.5],
        ]),
        jawSkin,
    );
    put(
        jaw,
        solid(
            [
                [2, 0.8, 7, 0.9, 0.5],
                [20, 0.6, 9.6, 0.9, 0.5],
                [34, 1.4, 8.4, 0.9, 0.5],
                [42, 2.3, 4, 0.7, 0.5],
            ],
            10,
        ),
        gum,
    );
    put(
        jaw,
        limb(
            [
                [6, 2, 0],
                [18, 4.4, 0],
                [30, 4, 0.6],
                [39, 6.4, 1.6],
            ],
            (u) => 2.9 * (1 - u) ** 0.6 + 0.2,
            10,
            8,
        ),
        tongueRed,
    );
    [-1, 1].forEach((sd) => {
        for (let i = 0; i < 9; i++) {
            const x = 9 + i * 4.1,
                z = sd * (10.8 - Math.max(0, i - 4) ** 1.6 * 0.72),
                tall = 4 + (i % 2) * 2 + (i === 7 ? 4.5 : 0);
            put(jaw, spike([x, 0.8, z], [x - 0.6, 0.8 + tall, z * 1.05], 1.25), bone);
        }
    });
    return { skull: bake(skull), jaw: bake(jaw) };
};

const makeDragon = () => {
    const model = new Group(),
        scaled = canvasTex(1024, 256, paintHide),
        hide = std(0xffffff, { map: scaled, roughness: 0.62, side: DoubleSide }),
        // (The head has the same hide, not stretched.)
        headTex = canvasTex(256, 256, paintHide),
        headHide = std(0xffffff, { map: headTex, roughness: 0.6, side: DoubleSide }),
        limbHide = std(0xffffff, { map: canvasTex(128, 128, (g, W, H) => paintHide(g, W, H, true)), roughness: 0.65 }),
        maroon = std('#8a1716', { roughness: 0.7 }),
        dark = std('#4a0f14', { roughness: 0.65 }),
        claw = std('#2b2422', { roughness: 0.45 }),
        wingTex = canvasTex(800, 660, paintWing),
        // (The light comes through it.)
        skinMat = std(0xffffff, {
            map: wingTex,
            emissive: 0xffffff,
            emissiveMap: wingTex,
            emissiveIntensity: 0.24,
            roughness: 0.7,
            side: DoubleSide,
        });

    const body = new Mesh(
        skinOver(RINGS, AROUND, () => [0, 0, 0]),
        hide,
    );
    // (Always drawn: its shape changes, and what is worked out for that would not.)
    body.frustumCulled = false;
    model.add(body);

    // What rides on its back and along its sides, by where along it (x).
    const riders: { obj: Group; ring: number; up: number; out: number; sway: number }[] = [],
        ringAt = (x: number) =>
            REST.reduce((best, r, i) => (Math.abs(r.x - x) < Math.abs(REST[best].x - x) ? i : best), 0),
        ride = (obj: Group, x: number, up = 0, out = 0, sway = 0) => {
            riders.push({ obj, ring: ringAt(x), up, out, sway });
            model.add(obj);
            return obj;
        };
    // Spines: whips, tallest over its shoulders.
    const whip = limb(
        [
            [0, -0.1, 0],
            [0.02, 0.35, 0],
            [-0.2, 0.68, 0],
            [-0.36, 0.86, 0],
            [-0.66, 1.02, 0],
        ],
        (u) => 0.125 * (1 - u) ** 1.25 + 0.006,
        14,
        7,
    );
    for (let i = 0; i < 21; i++) {
        const x = 91 - i * 10.2,
            tall = lerp(9, 31, Math.exp(-(((x - 32) / 44) ** 2))) * (i % 2 ? 0.8 : 1.08) * (x < -60 ? 0.62 : 1),
            m = new Mesh(whip, x > -30 && i % 2 ? maroon : dark),
            g = new Group();
        m.scale.set(tall * 1.05, tall, tall * 0.55);
        g.add(m);
        ride(g, x, 0.86, i > 2 && i < 12 ? (i % 2 ? 0.2 : -0.2) : 0, 0.05 + 0.002 * tall);
    }
    // Hind legs, trailing; forelegs, tucked under its chest.
    const legs = (sd: number) => {
        const hind = new Group(),
            fore = new Group();
        // (Thigh, knee and shin in one, rounded where it meets the body.)
        hind.add(
            new Mesh(
                limb(
                    [
                        [8, 7, -sd * 2],
                        [2, -1, sd * 2.5],
                        [-5, -10, sd * 5],
                        [-10, -14.5, sd * 6],
                        [-20, -13.5, sd * 6],
                        [-31, -15, sd * 5],
                    ],
                    (u) => lerp(8.6, 2.5, u ** 0.75) * Math.min(1, 0.5 + u * 3.5),
                    20,
                    12,
                ),
                limbHide,
            ),
            new Mesh(
                limb(
                    [
                        [-29, -14.8, sd * 5],
                        [-37, -17, sd * 5],
                        [-44, -15.5, sd * 5],
                    ],
                    (u) => lerp(2.7, 2.2, u),
                    6,
                    8,
                ),
                maroon,
            ),
            ...[-1, 0, 1].map(
                (k) =>
                    new Mesh(
                        spike([-43, -15.6, sd * 5 + k * 1.8], [-55, -18 - Math.abs(k), sd * 5 + k * 5], 1.7, 2.4),
                        claw,
                    ),
            ),
        );
        fore.add(
            new Mesh(
                limb(
                    [
                        [3, 7, -sd],
                        [-1, 0, sd * 2],
                        [-6, -9, sd * 3.5],
                        [-7.5, -13, sd * 4],
                        [0, -16, sd * 4],
                    ],
                    (u) => lerp(6, 2.4, u ** 0.75) * Math.min(1, 0.5 + u * 3.5),
                    18,
                    10,
                ),
                limbHide,
            ),
            new Mesh(
                limb(
                    [
                        [-1.5, -15.4, sd * 4],
                        [3, -17, sd * 3.6],
                        [7, -17.5, sd * 3],
                    ],
                    (u) => lerp(2.6, 2, u),
                    6,
                    8,
                ),
                maroon,
            ),
            ...[-1, 0, 1].map(
                (k) => new Mesh(spike([6.5, -17.5, sd * 3 + k * 1.4], [13, -23, sd * 3 + k * 3.6], 1.4, 1.6), claw),
            ),
        );
        ride(bake(hind) as Group, -12, -0.2, sd * 0.72);
        ride(bake(fore) as Group, 42, -0.45, sd * 0.66);
    };
    legs(-1);
    legs(1);
    // The barb on its tail.
    const barb = new Group(),
        flat = skinOver(2, 24, (i, a) => {
            const q = a * Math.PI * 2,
                point = Math.max(0, -Math.cos(q)),
                r = i ? 1 : 0;
            return [
                0.5 - r * (Math.cos(q) > 0 ? -7 * Math.abs(Math.sin(q)) - 1.5 * Math.cos(q) : point * 17),
                r * Math.sin(q) * 9.5 * (1 - point * 0.35),
                i ? 0 : 1.6,
            ];
        }),
        other = flat.clone().scale(1, 1, -1),
        barbRed = std('#a51a18', { side: DoubleSide });
    barb.add(new Mesh(flat, barbRed), new Mesh(other, barbRed));
    ride(barb, -152, 0, 0, 0);

    // The wings.
    const { flat: skinFlat, uv, idx } = wingSkin(),
        bones = wingBones(),
        bonesFlat = Float32Array.from(bones.attributes.position.array),
        wings = [-1, 1].map((side) => {
            const skin = new BufferGeometry(),
                bone = bones.clone(),
                wing = new Group();
            skin.setAttribute('position', new BufferAttribute(new Float32Array(skinFlat.length), 3));
            skin.setAttribute('uv', new BufferAttribute(uv, 2));
            skin.setIndex(idx);
            [new Mesh(skin, skinMat), new Mesh(bone, std('#7a1415', { roughness: 0.6, side: DoubleSide }))].forEach(
                (m) => {
                    m.frustumCulled = false;
                    wing.add(m);
                },
            );
            ride(wing, 34, 0.5, side * 0.62);
            return { side, skin, bone };
        });

    const { skull, jaw } = makeHead(headHide),
        head = new Group();
    jaw.position.set(0, -5, 0);
    head.add(skull, jaw);
    model.add(head);

    // Where its middle is at each ring, and which way it goes there.
    const spine = REST.map(() => ({ c: new Vector3(), along: new Vector3(), up: new Vector3(), side: new Vector3() })),
        UP = new Vector3(0, 1, 0),
        turned = new Matrix4(),
        v = new Vector3(),
        n = new Vector3();

    /** Poses it. t: seconds; beat: where it is in a wingbeat (radians); glide: how far its wings are held out instead (0 to 1);
     * open: how far its mouth is (radians). */
    const pose = (t: number, beat: number, glide: number, open: number) => {
        const flap = 1 - glide,
            down = Math.sin(beat);
        spine.forEach(({ c }, i) => {
            const { x, y } = REST[i],
                tail = Math.max(0, (-6 - x) / 146) ** 1.35,
                neck = Math.max(0, (x - 44) / 52) ** 1.4;
            c.set(
                x,
                y +
                    // (It rides up as its wings come down; its tail follows in a wave, its head keeps steady.)
                    3.4 * flap * down * (1 - neck) +
                    tail * (13 * Math.sin(t * 2.3 + x * 0.034) + 5 * flap * Math.sin(beat - 1.4)) +
                    neck * 3 * Math.sin(t * 1.5),
                tail * 19 * Math.sin(t * 1.55 + x * 0.027) + neck * 5 * Math.sin(t * 0.9 + 1),
            );
        });
        spine.forEach(({ along, up, side }, i) => {
            along.subVectors(spine[Math.max(0, i - 1)].c, spine[Math.min(RINGS - 1, i + 1)].c).normalize();
            side.crossVectors(along, UP).normalize();
            up.crossVectors(side, along);
        });
        const pos = body.geometry.attributes.position as BufferAttribute,
            nor = body.geometry.attributes.normal as BufferAttribute;
        spine.forEach(({ c, up, side }, i) => {
            const { tall, wide } = REST[i];
            for (let j = 0; j <= AROUND; j++) {
                const a = (j / AROUND) * Math.PI * 2,
                    h = -Math.cos(a),
                    w = Math.sin(a),
                    k = i * (AROUND + 1) + j;
                v.copy(c)
                    .addScaledVector(up, h * tall)
                    .addScaledVector(side, w * wide);
                n.set(0, 0, 0)
                    .addScaledVector(up, h / tall)
                    .addScaledVector(side, w / wide)
                    .normalize();
                pos.setXYZ(k, v.x, v.y, v.z);
                nor.setXYZ(k, n.x, n.y, n.z);
            }
        });
        pos.needsUpdate = nor.needsUpdate = true;
        riders.forEach(({ obj, ring, up: high, out, sway }, i) => {
            const { c, along, up, side } = spine[ring],
                { tall, wide } = REST[ring];
            obj.position
                .copy(c)
                .addScaledVector(up, high * tall)
                .addScaledVector(side, out * wide);
            obj.quaternion.setFromRotationMatrix(turned.makeBasis(along, up, side));
            if (sway) obj.rotateZ(sway * Math.sin(t * 4.2 - i * 0.7)).rotateX(-out * 1.1);
        });
        // The head looks a little ahead of where it is going, and towards us.
        const { c, along, up, side } = spine[0];
        head.position.copy(c);
        head.quaternion.setFromRotationMatrix(turned.makeBasis(along, up, side));
        head.rotateY(0.14 * Math.sin(t * 0.9 + 0.6) - 0.16).rotateZ(-0.05 + open * 0.24);
        jaw.rotation.z = -open;
        const wing: Beat = {
            arm: lerp(0.24 + 0.72 * Math.cos(beat), 0.36 + 0.03 * Math.sin(t * 2.1), glide),
            hand: lerp(0.5 * Math.cos(beat - 1.05) - 0.16, -0.2 + 0.05 * Math.sin(t * 2.6), glide),
            // (Folded somewhat on the way up.)
            fold: lerp(0.42 * Math.max(0, -Math.sin(beat - 0.3)), 0.06, glide),
            billow: lerp(9 * Math.sin(beat - 0.3), 7, glide),
            trail: lerp(15 * Math.sin(beat - 0.5), 4 + 1.5 * Math.sin(t * 7), glide),
        };
        wings.forEach((w) => {
            bendWing(w.skin, skinFlat, w.side, wing, true);
            bendWing(w.bone, bonesFlat, w.side, wing, false);
        });
    };
    /** A point so far out from the back of its throat, midway between its jaws. */
    const mouth = (to: Vector3, far: number) => {
        const a = jaw.rotation.z * 0.5;
        return head.localToWorld(to.set(9 + Math.cos(a) * far, -4 + Math.sin(a) * far, 0));
    };
    return { model, pose, mouth };
};

// ---- Its fire: puffs, each a picture for its age.

interface Puff {
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    life: number;
    r: number;
    turn: number;
}
const HEAT = [
    ['255,255,236', '255,226,120'],
    ['255,240,160', '255,176,44'],
    ['255,206,84', '252,122,24'],
    ['255,156,44', '222,66,16'],
    ['232,92,24', '150,34,18'],
    ['126,62,48', '84,58,56'],
] as const;
let puffs: HTMLCanvasElement[] | null = null;
const makePuffs = () =>
    HEAT.map(([hot, cool], i) => {
        const c = document.createElement('canvas');
        c.width = c.height = 96;
        const g = c.getContext('2d')!;
        // (Lumpy: a few soft blobs.)
        for (let k = 0; k < 7; k++) {
            const a = k * 2.4,
                d = k ? rand(4, 12) + i * 1.6 : 0,
                r = rand(24, 29) - i * 0.6,
                x = 48 + Math.cos(a) * d,
                y = 48 + Math.sin(a) * d,
                blob = g.createRadialGradient(x, y, 0, x, y, r),
                much = [0.42, 0.4, 0.38, 0.36, 0.26, 0.11][i];
            blob.addColorStop(0, `rgba(${hot},${much})`);
            blob.addColorStop(0.5, `rgba(${cool},${much * 0.62})`);
            blob.addColorStop(1, `rgba(${cool},0)`);
            g.fillStyle = blob;
            g.fillRect(0, 0, 96, 96);
        }
        return c;
    });

interface Flight {
    dragon: ReturnType<typeof makeDragon>;
    puffs: Puff[];
    due: number;
}
// For each engine running it: its dragon.
const state = new WeakMap<World, Flight>();
let waiting: Flight | null = null;

/** The dragon, there only during its event. (flyDragon moves it.) */
export const standDragon = (stand: Stand) => {
    const own: Flight = { dragon: makeDragon(), puffs: [], due: 0 };
    waiting = own;
    own.dragon.pose(0, 0, 0, 0.3);
    stand(own.dragon.model, 397, {
        depth: 0,
        behind: true,
        step(world) {
            own.dragon.model.visible = world.ev?.name === 'dragon';
        },
    });
};

/** Its flight, f 0 to 1: a few strong beats as it comes in from the right, a glide as it swoops over the top point and, clear of
 * it, breathes fire over the left arm, then beating again as it climbs away to the left. */
const flight = (f: number, { w, H0 }: World) => {
    const part = (a: number, b: number) => smooth((f - a) / (b - a)),
        x = (v: number) => w + 330 - (w + 660) * (v - 0.05 * Math.sin(Math.PI * 2 * v)),
        y = (v: number) => H0 * 0.3 - H0 * 0.15 * v + H0 * 0.07 * Math.exp(-(((v - 0.55) / 0.15) ** 2));
    return {
        x: x(f),
        y: y(f),
        vx: (x(f + 0.005) - x(f - 0.005)) / 0.01,
        vy: (y(f + 0.005) - y(f - 0.005)) / 0.01,
        glide: part(0.34, 0.43) * (1 - part(0.74, 0.84)),
        fire: f > 0.47 && f < 0.76 ? Math.min(1, 1.9 * Math.sin((Math.PI * (f - 0.47)) / 0.29)) : 0,
    };
};
const BEAT = 5.4,
    BIG = 1.9;
const at = new Vector3(),
    ahead = new Vector3();

/** The dragon's flight, during its event: moves it, and draws its fire. (Behind the star.) */
export const flyDragon = (world: World) => {
    let own = state.get(world);
    if (waiting) {
        state.set(world, (own = waiting));
        waiting = null;
    }
    if (!own) return;
    const { bc, ev, t, dt, s, X, Y, starX, starY } = world,
        { dragon, puffs: all } = own;
    if (ev?.name === 'dragon') {
        const f = (t - ev.start) / ev.dur,
            { x, y, vx, vy, glide, fire } = flight(f, world),
            { model } = dragon,
            pitch = -Math.atan2(vy, -vx) * 0.8 + 0.05 * (1 - glide),
            open = 0.24 + 0.05 * Math.sin(t * 2) + 0.5 * fire;
        // (Slower beats as it settles into the glide: it is the wings' own time, not the clock's.)
        dragon.pose(t, (t - ev.start) * BEAT, glide, open);
        model.position.set(starX(x) - 397, 378 - starY(y), 0);
        model.scale.setScalar(BIG);
        // Heading left and somewhat towards us, its back tipped our way, most of all as it glides.
        model.rotation.order = 'YZX';
        model.rotation.set(-0.3 - 0.2 * glide, Math.PI + 0.42 - 0.1 * glide, pitch);
        model.updateWorldMatrix(true, true);
        if (fire > 0) {
            dragon.mouth(at, 0);
            dragon.mouth(ahead, 40);
            const mx = X(at.x + 397),
                my = Y(378 - at.y),
                speed = 1080 * s,
                // (Straight out between its jaws.)
                way = Math.atan2(at.y - ahead.y, ahead.x - at.x);
            for (own.due += dt * 170 * Math.max(0.6, fire); own.due > 0; own.due--) {
                const a = way + rand(-0.08, 0.08),
                    v = speed * rand(0.8, 1.1),
                    out = [Math.cos(a) * v + (vx / ev.dur) * 0.7, Math.sin(a) * v],
                    // (Some time during this frame, so that they make a stream and not a clump for each.)
                    ago = rand(0, dt);
                all.push({
                    x: mx + rand(-2, 2) * s + out[0] * (ago - dt),
                    y: my + rand(-2, 2) * s + out[1] * (ago - dt),
                    vx: out[0],
                    vy: out[1],
                    age: ago - dt,
                    life: rand(0.5, 0.95),
                    r: rand(0.75, 1.25),
                    turn: rand(-0.5, 0.5),
                });
            }
            // It lights the star, flickering.
            world.lamp = {
                at: [starX(mx) - 150, starY(my) + 20],
                reach: 230,
                colour: [1, 0.56, 0.2],
                much: fire * (0.86 + 0.1 * Math.sin(t * 31) * Math.sin(t * 19) + 0.04 * Math.sin(t * 53)),
            };
        }
    } else own.due = 0;
    if (!all.length) return;
    const pics = (puffs ??= makePuffs());
    all.forEach((p) => {
        p.age += dt;
        const drag = Math.exp(-dt * 1.9);
        p.vx *= drag;
        p.vy = p.vy * drag - 95 * s * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
    });
    own.puffs = all.filter((p) => p.age < p.life);
    // (The oldest first: the hottest, by its mouth, on top.)
    own.puffs.forEach((p) => {
        const k = clamp01(p.age / p.life),
            r = (6.5 + 66 * k ** 0.95) * p.r * s,
            pic = pics[Math.min(HEAT.length - 1, Math.floor(k * HEAT.length))];
        bc.save();
        bc.globalAlpha = Math.min(1, (1 - k) * 3);
        bc.translate(p.x, p.y);
        // (Long tongues of it at first, going the way it goes, then rolling clouds.)
        bc.rotate(Math.atan2(p.vy, p.vx) + p.turn * (0.3 + 3 * k));
        bc.scale(lerp(2.1, 1.05, Math.min(1, k * 1.6)), 1);
        bc.drawImage(pic, -r, -r, r * 2, r * 2);
        bc.restore();
    });
};
