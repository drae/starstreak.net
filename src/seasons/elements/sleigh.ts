// Christmas's sleigh, in 3D, flying past behind the star: Santa and his sack, two pairs of reindeer, and the one with the red nose
// out in front.
import {
    BoxGeometry,
    CatmullRomCurve3,
    ExtrudeGeometry,
    Group,
    LatheGeometry,
    Mesh,
    Object3D,
    Shape,
    SphereGeometry,
    Sprite,
    SpriteMaterial,
    TorusGeometry,
    Vector2,
    Vector3,
} from 'three';
import type { BufferGeometry, Material } from 'three';
import { rand } from '../../lib/util.ts';
import { fluff, limb, solid, spike } from '../geometry.ts';
import type { P3 } from '../geometry.ts';
import { bake, canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';

// Everything heads towards x, with y up; the sleigh is about 75 long, and all of it 230.

/** Adds shapes to a group. */
const adder =
    (to: Object3D) =>
    (geo: BufferGeometry, mat: Material, at: P3 = [0, 0, 0], turn: P3 = [0, 0, 0], size: P3 = [1, 1, 1]) => {
        const m = new Mesh(geo, mat);
        m.position.set(...at);
        m.rotation.set(...turn);
        m.scale.set(...size);
        to.add(m);
        return m;
    };
const ball = (r: number, around = 16) => new SphereGeometry(r, around, Math.ceil(around * 0.7));
/** The same thickness all along. */
const cord = (points: readonly P3[], r: number, rings = 20) => limb(points, () => r, rings, 6);

// What more than one of them is made of.
const makePaints = () => ({
    red: std('#c4161f', { roughness: 0.3 }),
    cloth: std('#c9202a', { roughness: 0.85 }),
    gold: std('#e3b03c', { roughness: 0.3, metalness: 0.55 }),
    white: std('#fbf8f1', { roughness: 1, emissive: '#1d1d1f' }),
    black: std('#1d1a1c', { roughness: 0.45 }),
    leather: std('#6d2a1c', { roughness: 0.7 }),
});
type Paints = ReturnType<typeof makePaints>;

// ---- The reindeer.

/** One of them, standing with its feet at 0: all but its legs in one piece, and those at its hips and shoulders. */
const makeReindeer = (paints: Paints) => {
    const still = new Group(),
        add = adder(still),
        // Its coat: dark along the back, tan on its sides, and cream underneath and behind.
        coat = std(0xffffff, {
            roughness: 0.95,
            map: canvasTex(128, 128, (g, W, H) => {
                const across = g.createLinearGradient(0, 0, 0, H);
                (
                    [
                        [0, '#ead9bd'],
                        [0.12, '#d9bd94'],
                        [0.24, '#a06e42'],
                        [0.5, '#6e4527'],
                    ] as const
                ).forEach(([o, col]) => {
                    across.addColorStop(o, col);
                    across.addColorStop(1 - o, col);
                });
                g.fillStyle = across;
                g.fillRect(0, 0, W, H);
                const rump = g.createLinearGradient(W * 0.86, 0, W, 0);
                rump.addColorStop(0, 'rgba(240,226,200,0)');
                rump.addColorStop(1, 'rgba(240,226,200,1)');
                g.fillStyle = rump;
                g.fillRect(0, 0, W, H);
            }),
        }),
        fur = std('#8a5a34', { roughness: 0.95 }),
        cream = std('#e6d3b3', { roughness: 1 }),
        horn = std('#d8bd92', { roughness: 0.6 });
    add(
        solid([
            [-14.5, 26, 0.2, 0.2, 0.2],
            [-13.5, 26, 3.8, 4, 4.4],
            [-9, 25.6, 6.3, 6, 6.6],
            [-2, 25, 6.1, 5.4, 6.6],
            [5, 25.4, 6.5, 5.9, 7.2],
            [10, 26.4, 5.5, 5.9, 6.6],
            [13, 27.2, 2.8, 3.6, 3.8],
            [14, 27.4, 0.2, 0.2, 0.2],
        ]),
        coat,
    );
    // Its neck, with a pale ruff down the front.
    add(
        limb(
            [
                [8, 26, 0],
                [14, 32, 0],
                [17.5, 39, 0],
            ],
            (u) => 6.2 - 2.6 * u,
            10,
            12,
        ),
        fur,
    );
    add(fluff(ball(1), 0.12), cream, [14.6, 29.6, 0], [0, 0, -0.6], [3.9, 7.2, 4.2]);
    // Its head, nose a little down.
    const head = new Group(),
        on = adder(head);
    head.position.set(17.5, 39.5, 0);
    head.rotation.z = -0.32;
    head.scale.setScalar(1.16);
    still.add(head);
    on(
        solid(
            [
                [-3.6, 0.4, 0.2, 0.2, 0.2],
                [-2.8, 0.4, 2.2, 2.4, 2.4],
                [0, 0.6, 3.1, 3, 3.1],
                [3.4, 0, 2.6, 2.3, 2.7],
                [7.2, -0.8, 1.9, 1.6, 1.9],
                [9.8, -1, 1.9, 1.7, 1.8],
                [11, -1, 1.1, 1, 1.1],
                [11.4, -1, 0.1, 0.1, 0.1],
            ],
            16,
        ),
        fur,
    );
    on(ball(1), cream, [9, -1.7, 0], [0, 0, 0], [2.3, 1.5, 1.95]);
    [-1, 1].forEach((z) => {
        on(ball(0.72, 10), paints.black, [2.9, 1.4, z * 2.45]);
        on(ball(1, 10), fur, [-2.2, 2.6, z * 4.2], [z * -0.5, 0, 0.5], [1.1, 1, 2.6]);
        // An antler: sweeping back, up and forward, with tines off its front.
        const beam: P3[] = [
            [-0.6, 2.6, z * 1.4],
            [-4.4, 8, z * 4.4],
            [-4.6, 14.5, z * 7.2],
            [-0.4, 20, z * 7.4],
        ];
        on(
            limb(beam, (u) => 0.95 - 0.55 * u, 12, 7),
            horn,
        );
        on(spike([-2.6, 5.6, z * 3], [3.4, 9, z * 3.4], 0.75, 0.6), horn);
        on(spike([-4.7, 11, z * 5.8], [0.6, 14.4, z * 5.4], 0.7, 0.5), horn);
        on(spike([-4.2, 15.6, z * 7.4], [-7.4, 19.6, z * 8.4], 0.65), horn);
    });
    add(fluff(ball(1), 0.1), paints.white, [-14.8, 28, 0], [0, 0, 0.7], [1.6, 3.2, 1.5]);
    // Its harness: a red collar with bells, and a strap round its middle with a cloth on its back.
    add(new TorusGeometry(5.9, 0.95, 8, 24), paints.red, [11.4, 28.6, 0], [0, Math.PI / 2, 0.72], [0.9, 1.1, 1]);
    [-1, 0, 1].forEach((k) => add(ball(1.15, 10), paints.gold, [14.6 - Math.abs(k) * 1.2, 25 + Math.abs(k), k * 3]));
    add(new TorusGeometry(6.5, 0.6, 6, 28), paints.red, [0.5, 25, 0], [0, Math.PI / 2, 0], [0.98, 1, 1.6]);

    const hide = std(0xffffff, {
            roughness: 0.9,
            // (From its hip, on the left, to its hoof.)
            map: canvasTex(64, 8, (g, W, H) => {
                const down = g.createLinearGradient(0, 0, W, 0);
                (
                    [
                        [0, '#8a5a34'],
                        [0.7, '#5e3b22'],
                        [0.84, '#e6d3b3'],
                        [0.86, '#1e1814'],
                        [1, '#1e1814'],
                    ] as const
                ).forEach(([o, col]) => down.addColorStop(o, col));
                g.fillStyle = down;
                g.fillRect(0, 0, W, H);
            }),
        }),
        thigh = std('#8a5a34', { roughness: 0.95 }),
        upper = limb(
            [
                [0, 2, 0],
                [0, -5, 0],
                [0, -10.5, 0],
            ],
            (u) => 3 - 1.7 * u,
            8,
            10,
        ),
        lower = limb(
            [
                [0, 0.6, 0],
                [0, -7, 0],
                [0.3, -13.4, 0],
            ],
            (u) => (u > 0.84 ? 1.45 : 1.25 - 0.35 * u) * (u > 0.99 ? 0.05 : 1),
            14,
            8,
        );
    return { still: bake(still), upper, lower, thigh, hide };
};
type Built = ReturnType<typeof makeReindeer>;

/** One in harness (they share the one's shapes), and how it gallops. */
const harness = ({ still, upper, lower, thigh, hide }: Built, own: number) => {
    const deer = new Group(),
        body = still.clone();
    deer.add(body);
    const legs = [
        [9, 3, 0],
        [9, -3, 0.55],
        [-9.5, 3, Math.PI + 0.3],
        [-9.5, -3, Math.PI + 0.85],
    ].map(([x, z, late]) => {
        const hip = new Group(),
            knee = new Group();
        hip.position.set(x, 23.6, z);
        knee.position.y = -10.2;
        hip.add(new Mesh(upper, thigh), knee);
        knee.add(new Mesh(lower, hide));
        body.add(hip);
        return { hip, knee, late, fore: x > 0 };
    });
    return {
        deer,
        gallop(t: number) {
            const run = t * 9.5 + own;
            body.position.y = 1.3 * Math.sin(run + 0.6);
            body.rotation.z = 0.06 * Math.sin(run - 0.6);
            legs.forEach(({ hip, knee, late, fore }) => {
                const a = run + late,
                    // (Folded as it comes forward, straight as it goes back.)
                    fold = Math.max(0, Math.cos(a));
                hip.rotation.z = (fore ? 0.18 : -0.12) + 0.78 * Math.sin(a);
                knee.rotation.z = (fore ? -1 : -0.75) * (0.18 + 1.25 * fold);
            });
        },
    };
};

// ---- The sleigh, and who is in it.

/** A flat shape through these points, smoothly, this thick, its edges rounded. */
const panel = (points: readonly (readonly [number, number])[], thick: number) => {
    const round = new CatmullRomCurve3(
            points.map(([x, y]) => new Vector3(x, y, 0)),
            true,
            'catmullrom',
            0.5,
        ),
        geo = new ExtrudeGeometry(new Shape(round.getPoints(70).map(({ x, y }) => new Vector2(x, y))), {
            depth: thick,
            bevelSize: 0.6,
            bevelThickness: 0.6,
            bevelSegments: 2,
        });
    geo.translate(0, 0, -thick / 2);
    return geo;
};

const makeSleigh = (paints: Paints) => {
    const { red, cloth, gold, white, black, leather } = paints,
        whole = new Group(),
        add = adder(whole);
    // Its sides, high at the back and curling up at the front, with a gold rim; and between them its back, floor and front.
    const RIM: P3[] = [
        [-49, 33, 0],
        [-43, 32, 0],
        [-38, 24, 0],
        [-28, 17.5, 0],
        [-12, 15, 0],
        [2, 16, 0],
        [11, 22, 0],
        [18, 27, 0],
        [22, 23, 0],
        [19, 20, 0],
    ];
    [-1, 1].forEach((z) => {
        add(
            panel(
                [
                    [-49, 33],
                    [-43, 32],
                    [-38, 24],
                    [-28, 17.5],
                    [-12, 15],
                    [2, 16],
                    [11, 22],
                    [18, 26],
                    [19, 17],
                    [12, 6],
                    [0, 1],
                    [-20, 0],
                    [-38, 2],
                    [-48, 12],
                ],
                1.4,
            ),
            red,
            [0, 0, z * 13],
        );
        add(cord(RIM, 1.15, 44), gold, [0, 0, z * 13.4]);
        // A scroll and a star, in gold, on its side.
        add(
            cord(
                [
                    [-40, 12, 0],
                    [-28, 6.5, 0],
                    [-10, 5, 0],
                    [5, 8, 0],
                    [10, 14, 0],
                    [6, 16, 0],
                    [4.6, 12.6, 0],
                ],
                0.6,
                36,
            ),
            gold,
            [0, 0, z * 14.4],
        );
        // A runner, curling up in front, and what holds it.
        add(
            cord(
                [
                    [-54, -5, 0],
                    [-46, -9, 0],
                    [-20, -9.5, 0],
                    [8, -9.5, 0],
                    [24, -6, 0],
                    [31, 3, 0],
                    [27, 11, 0],
                    [21.5, 7, 0],
                ],
                1.25,
                44,
            ),
            gold,
            [0, 0, z * 11.5],
        );
        [
            [-38, 3],
            [-16, 1],
            [5, 3],
        ].forEach(([x, y]) =>
            add(
                cord(
                    [
                        [x, y, z * 11.5],
                        [x + 2.5, -4, z * 13],
                        [x, -9.5, z * 11.5],
                    ],
                    0.95,
                    8,
                ),
                gold,
            ),
        );
    });
    add(new BoxGeometry(52, 3, 25), red, [-15, 3.5, 0]);
    add(new BoxGeometry(3, 28, 25), red, [-43.5, 17, 0], [0, 0, 0.16]);
    add(new BoxGeometry(3, 21, 25), red, [14, 12.5, 0], [0, 0, -0.42]);
    add(new BoxGeometry(16, 6, 25), leather, [-14, 11, 0]);

    // The sack, brown and full, tied at the neck, with presents coming out of it.
    const sack = new Group(),
        inSack = adder(sack),
        canvas = std('#8c5a34', { roughness: 1 }),
        rope = std('#e8cd98', { roughness: 0.9 });
    sack.position.set(-31, 6, 0);
    sack.rotation.z = 0.12;
    whole.add(sack);
    const outline = (
        [
            [0.1, 0],
            [10, 0.5],
            [13.6, 7],
            [14, 16],
            [11.6, 25],
            [7.6, 30.5],
            [6.4, 32.4],
            [8.6, 35],
            [10.6, 37.4],
            [8.4, 36.4],
            [0.1, 34],
        ] as const
    ).map(([r, y]) => new Vector2(r, y));
    inSack(fluff(new LatheGeometry(outline, 28), 1.1), canvas, [0, 0, 0], [0, 0, 0], [0.92, 1, 0.98]);
    inSack(new TorusGeometry(6.4, 0.95, 8, 24), rope, [0, 32.2, 0], [Math.PI / 2, 0, 0]);
    (
        [
            [[-4, 40, 3], [0.2, 0.4, 0.25], 8.6, paints.gold, cloth],
            [[4.4, 39.4, 1.5], [-0.15, -0.5, -0.3], 7.2, std('#2c8a4c', { roughness: 0.45 }), gold],
            [[0, 41.5, -4.5], [0.1, 0.9, 0.1], 8, std('#3763b8', { roughness: 0.45 }), white],
        ] as [P3, P3, number, Material, Material][]
    ).forEach(([at, turn, size, paper, tied]) => {
        const box = new Group(),
            onBox = adder(box);
        box.position.set(...at);
        box.rotation.set(...turn);
        onBox(new BoxGeometry(size, size, size), paper);
        onBox(new BoxGeometry(size + 0.4, size + 0.4, size * 0.2), tied);
        onBox(new BoxGeometry(size * 0.2, size + 0.4, size + 0.4), tied);
        [-1, 1].forEach((k) =>
            onBox(
                new TorusGeometry(size * 0.2, size * 0.06, 6, 14),
                tied,
                [k * size * 0.2, size * 0.62, 0],
                [0, 0, k * 0.4],
            ),
        );
        sack.add(box);
    });

    // Santa.
    const santa = new Group(),
        him = adder(santa),
        skin = std('#efb795', { roughness: 0.75 });
    santa.position.set(-11, 13, 0);
    whole.add(santa);
    him(ball(1, 26), cloth, [0, 9, 0], [0, 0, 0], [9.6, 11.6, 9.8]);
    him(new TorusGeometry(9.5, 1.1, 8, 32), black, [0, 7, 0], [Math.PI / 2, 0, 0], [1.01, 1.03, 1.1]);
    him(new BoxGeometry(1.2, 3.6, 4), gold, [9.9, 7, 0]);
    // The white down the front of his coat.
    him(
        limb(
            [
                [7.4, 16.4, 0],
                [9.7, 11, 0],
                [9.9, 6, 0],
            ],
            () => 1.3,
            10,
            8,
        ),
        white,
    );
    him(ball(6.1, 22), skin, [2, 24.4, 0]);
    him(ball(1.35, 12), std('#e08a72', { roughness: 0.7 }), [8.3, 24.4, 0]);
    [-1, 1].forEach((z) => {
        him(ball(0.75, 10), black, [7.2, 26.3, z * 2.3]);
        him(ball(1, 10), white, [7, 28, z * 2.4], [z * -0.3, 0, 0], [0.8, 0.6, 1.5]);
        him(ball(1.5, 10), std('#eda084', { roughness: 0.8 }), [6.5, 23.9, z * 3.3]);
        // His moustache.
        him(fluff(ball(1, 12), 0.08), white, [7.8, 22.6, z * 1.9], [z * 0.35, 0, 0], [1.3, 1.1, 2.4]);
    });
    // His beard, and the hair at the back of his head.
    him(fluff(ball(1, 22), 0.1), white, [5, 18.4, 0], [0, 0, 0.28], [4.6, 6.8, 5.6]);
    him(fluff(ball(1, 18), 0.08), white, [0, 23.4, 0], [0, 0, 0], [6, 5.4, 6.7]);
    // His hat, blown back, with its bobble.
    him(
        limb(
            [
                [1.6, 27.5, 0],
                [0.4, 33, 0],
                [-4.4, 37.4, 0],
                [-11, 37.4, 0],
                [-15, 34, 0],
            ],
            (u) => 6.5 * (1 - u) ** 0.72 + 0.9,
            18,
            18,
        ),
        cloth,
    );
    him(fluff(new TorusGeometry(6.1, 1.75, 10, 30), 0.35), white, [1.7, 28.7, 0], [Math.PI / 2, 0.18, 0]);
    him(fluff(ball(2.7, 14), 0.3), white, [-15.6, 33, 0]);
    // The arm that holds the reins, on the far side.
    const sleeve = (points: readonly P3[]) => limb(points, (u) => 3.7 - 0.8 * u, 10, 12);
    him(
        sleeve([
            [1, 15.6, -7.6],
            [7, 11.4, -8.6],
            [14, 12.6, -5],
        ]),
        cloth,
    );
    him(ball(2.9, 14), white, [13.6, 12.6, -5.2], [0, 0, 0], [0.8, 1.15, 1.15]);
    him(ball(2.6, 14), black, [16.4, 13, -4.2]);
    // The other he waves.
    const wave = new Group(),
        raised = new Group(),
        arm = adder(raised);
    arm(
        sleeve([
            [0, 0, 0],
            [-1.6, 3.6, 7],
            [-5, 11.6, 11],
        ]),
        cloth,
    );
    arm(ball(2.9, 14), white, [-5, 11.6, 11], [0.45, 0, 0.35], [1.15, 0.8, 1.15]);
    arm(ball(1, 14), black, [-6.6, 15, 12.6], [0.4, 0, 0.4], [2.1, 3, 2.7]);
    arm(ball(1, 10), black, [-4, 14.6, 13.4], [0.2, 0, -0.6], [0.9, 1.9, 0.9]);
    wave.position.set(-10, 28.6, 7);
    wave.add(bake(raised));
    const built = bake(whole);
    built.add(wave);
    return { sleigh: built, wave };
};

// ---- All of it.

// Where the reindeer are, and the red nose.
const TEAM: readonly P3[] = [
    [58, -13, 11],
    [58, -13, -11],
    [101, -13, 11],
    [101, -13, -11],
    [146, -13, 0],
];
const NOSE: P3 = [146 + 30.2, 21.3, 0];

const makeAll = () => {
    const paints = makePaints(),
        all = new Group(),
        { sleigh, wave } = makeSleigh(paints),
        built = makeReindeer(paints),
        team = TEAM.map((at, i) => {
            const one = harness(built, i * 1.35);
            one.deer.position.set(...at);
            all.add(one.deer);
            return one;
        });
    all.add(sleigh);
    // The reins, from his hand through their collars, and the traces that pull the sleigh.
    const lines = new Group(),
        add = adder(lines);
    [-1, 1].forEach((z) => {
        add(
            cord(
                [
                    [5.4, 26, -4],
                    [34, 24, z * 5],
                    [68, 21, z * 6],
                    [111, 21, z * 6],
                    [135, 20, z * 5.6],
                    [156, 20, z * 4.6],
                ],
                0.45,
                40,
            ),
            paints.leather,
        );
        add(
            cord(
                [
                    [18, 6, z * 9],
                    [58, 10, z * 4.8],
                    [101, 10, z * 4.8],
                    [146, 11, z * 5.6],
                ],
                0.6,
                30,
            ),
            paints.leather,
        );
    });
    all.add(bake(lines));
    // The nose, shining.
    const lead = team[team.length - 1].deer.children[0],
        nose = new Mesh(ball(2.3), std('#ff2a2a', { roughness: 0.3, emissive: '#ff1414', emissiveIntensity: 0.9 })),
        shine = new Sprite(
            new SpriteMaterial({
                map: canvasTex(64, 64, (g) => {
                    const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32);
                    soft.addColorStop(0, 'rgba(255,70,60,0.85)');
                    soft.addColorStop(0.3, 'rgba(255,50,50,0.4)');
                    soft.addColorStop(1, 'rgba(255,40,40,0)');
                    g.fillStyle = soft;
                    g.fillRect(0, 0, 64, 64);
                }),
                depthWrite: false,
            }),
        );
    nose.position.set(NOSE[0] - TEAM[4][0], NOSE[1] - TEAM[4][1], 0);
    shine.position.copy(nose.position);
    shine.position.z += 3;
    shine.scale.setScalar(26);
    lead.add(nose, shine);
    return {
        all,
        shine,
        step(t: number) {
            team.forEach(({ gallop }) => gallop(t));
            wave.rotation.x = 0.16 + 0.34 * Math.sin(t * 5.2);
            shine.scale.setScalar(25 + 4 * Math.sin(t * 4));
        },
    };
};

const BIG = 1.45;
/** Puts it where it is now, in its event: an arc across the sky, over the top point and down again, coming a little towards us. */
const place = ({ ev, t, w, s, H0, starX, starY }: World, obj: Object3D) => {
    const f = (t - ev!.start) / ev!.dur,
        out = 290 * s,
        x = -out + (w + out * 2) * f,
        y = H0 * 0.8 - H0 * 0.5 * Math.sin(Math.PI * f),
        climb = Math.atan2(H0 * 0.5 * Math.PI * Math.cos(Math.PI * f), w + out * 2) * 0.85;
    obj.position.set(starX(x) - 397, 378 - starY(y), 0);
    obj.scale.setScalar(BIG);
    obj.rotation.order = 'ZXY';
    obj.rotation.set(0.2, -0.42, climb);
    obj.updateMatrixWorld(true);
};

/** The sleigh, there only during its event. */
export const standSleigh = (stand: Stand) => {
    const { all, step } = makeAll();
    stand(all, 397, {
        depth: 0,
        behind: true,
        step(world) {
            all.visible = world.ev?.name === 'sleigh';
            if (!all.visible) return;
            place(world, all);
            step(world.t);
        },
    });
};

const SPARKS = ['#e8b020', '#ffcf4a', '#fff1b8'] as const;
const spot = new Object3D(),
    at = new Vector3();
/** The sparks it leaves behind it, and the red nose's light on the star. */
export const drawSleigh = (world: World) => {
    const { ev, trail, X, Y, dt, t } = world;
    if (ev?.name !== 'sleigh') return;
    place(world, spot);
    for (let n = Math.min(4, Math.round(dt * 120)); n > 0; n--) {
        spot.localToWorld(at.set(-54, -8, rand(-11, 11)));
        trail.push({
            x: X(at.x + 397),
            y: Y(378 - at.y),
            vx: rand(-14, 14),
            vy: rand(4, 26),
            age: 0,
            life: rand(0.8, 1.7),
            r: rand(0.7, 2),
            col: SPARKS[Math.floor(rand(0, SPARKS.length))],
        });
    }
    spot.localToWorld(at.set(...NOSE));
    world.lamp = {
        at: [at.x + 397, 378 - at.y],
        reach: 60,
        colour: [1, 0.24, 0.2],
        much: 0.45 + 0.05 * Math.sin(t * 4),
    };
};
