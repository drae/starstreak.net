// The Mall dressed for a royal occasion, in 3D: Union Flags hung lengthways from sloping arms on tall white poles, a row down each side
// running away to the horizon.
import {
    BufferAttribute,
    BufferGeometry,
    Color,
    CylinderGeometry,
    DoubleSide,
    DynamicDrawUsage,
    Group,
    Mesh,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import type { Material } from 'three';
import { clamp01, rand, smooth } from '../../lib/util.ts';
import { bake, canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';
import { gust, noise, shadeFolds } from './cloth.ts';

// The rows: how near each pair of poles is (0: the horizon), how far out from the middle and how far below the
// horizon a pair at 1 would stand, and where that is (star pixels).
const PAIRS = [0.87, 0.66, 0.5, 0.38],
    // (How many steps each pair's flags have, across and down.)
    GRIDS: readonly (readonly [number, number])[] = [
        [16, 21],
        [12, 16],
        [10, 13],
        [6, 8],
    ],
    OUT = 578,
    BELOW = 112,
    HORIZON = 784;
// At 1: how tall its pole is; where its arm leaves it, how long that is and how it slopes (radians); and its flag's size, across
// the arm and down.
const TALL = 640,
    ARM_AT = 566,
    ARM = 126,
    SLOPE = 0.33,
    WIDE = 112,
    LONG = 224;

/** The Union Flag. */
const paintUnion = (g: CanvasRenderingContext2D, W: number, H: number) => {
    const unit = H / 30,
        long = Math.hypot(W, H),
        diagonals = (wide: number, off: number, col: string) => {
            g.strokeStyle = col;
            g.lineWidth = wide * unit;
            [-1, 1].forEach((sx) =>
                [-1, 1].forEach((sy) => {
                    const [x, y] = [(sx * W) / long, (sy * H) / long],
                        // (Across it: downwards by the pole, upwards in the fly.)
                        k = -sx * off * unit,
                        [nx, ny] = [-y * sx * k, Math.abs(x) * k];
                    g.beginPath();
                    g.moveTo(W / 2 + nx, H / 2 + ny);
                    g.lineTo(W / 2 + nx + x * long, H / 2 + ny + y * long);
                    g.stroke();
                }),
            );
        },
        crosses = (wide: number, col: string) => {
            g.fillStyle = col;
            g.fillRect((W - wide * unit) / 2, 0, wide * unit, H);
            g.fillRect(0, (H - wide * unit) / 2, W, wide * unit);
        };
    g.fillStyle = '#012169';
    g.fillRect(0, 0, W, H);
    // The red of each diagonal lies to one side of the middle of its white: the broad white is uppermost by the pole.
    diagonals(6, 0, '#fff');
    diagonals(2, 1, '#c8102e');
    crosses(10, '#fff');
    crosses(6, '#c8102e');
};

/** A flag hanging from its arm, and what moves it. inward: which way the arm goes (1: to the right); nu, nv: how many steps its grid
 * has across and down. */
const makeHanging = (inward: number, nu: number, nv: number) => {
    const at = new BufferAttribute(new Float32Array((nu + 1) * (nv + 1) * 3), 3).setUsage(DynamicDrawUsage),
        P = at.array,
        uv: number[] = [],
        index: number[] = [];
    for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
            // (Hung by its pole's edge: its length runs down, its top is to the right.)
            uv.push(j / nv, i / nu);
            if (i === nu || j === nv) continue;
            const q = j * (nu + 1) + i;
            index.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2);
        }
    const geo = new BufferGeometry();
    geo.setAttribute('position', at);
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(index);
    const shade = shadeFolds(geo, { nu, long: WIDE }),
        step = LONG / nv;
    return {
        geo,
        /** Only its top is held. The wind gathers the rest in towards the pole, most from the arm's far end, so that it narrows to a
         * rumpled point; folds fan down it from there, and waves run down to its loose end. (Each thread is laid out from the arm down,
         * a step at a time, so it keeps its length.) wind: 0 to 1 and a little over; run: how far the waves have run (radians);
         * own: where in the noise this one is. */
        hang(t: number, wind: number, run: number, own: number) {
            const gather = 0.12 + 0.78 * wind * (0.8 + 0.3 * noise(own + t * 0.47)),
                sway = 0.07 * noise(own + 40 + t * 0.6),
                back = 0.5 * wind * noise(own + 80 + t * 0.35),
                flick = 0.7 + 0.7 * noise(own + 120 + t * 1.1),
                drift = noise(own + 160 + t * 0.23);
            for (let i = 0; i <= nu; i++) {
                // (From the pole out along the arm.)
                const p = inward > 0 ? i / nu : 1 - i / nu,
                    along = 9 + WIDE * p;
                let x = Math.cos(SLOPE) * along,
                    y = Math.sin(SLOPE) * along,
                    z = 0;
                for (let j = 0; j <= nv; j++) {
                    const v = j / nv,
                        loose = smooth(v * 1.8),
                        end = v ** 4 * (0.35 + 0.65 * p),
                        // (A wave slants across it, and keeps its own size as it runs down.)
                        wave = v * 7 - run - p * (1.3 + 1.2 * drift),
                        roll =
                            Math.sin(wave + 1.7 * noise(own + 200 + wave * 0.2)) *
                            (0.7 + 0.6 * noise(own + 240 + wave * 0.3)),
                        whip = noise(own + 280 + (v * 9 - run * 1.7) * 0.5 + p * 1.9),
                        // How far it leans in to the pole here, and towards us or away.
                        lean = gather * p ** 1.3 * smooth(v * 1.25) + sway * v + 0.16 * end * whip,
                        turn = back * v + (0.16 + 0.38 * wind) * loose * roll + flick * wind * end * whip,
                        // Where it is gathered in, it has to fold: pleats down it, closer together towards the bottom.
                        pleat =
                            22 *
                            gather *
                            smooth(v * 1.5) *
                            Math.sin(p * 10.5 + v * 2.2 + 2.2 * drift + 1.4 * noise(own + 320 + v * 2 - run * 0.16)),
                        q = (j * (nu + 1) + i) * 3,
                        depth = z + pleat;
                    P[q] = inward * x;
                    // (Seen a little from below, so the folds show along its end.)
                    P[q + 1] = y + 0.2 * depth;
                    P[q + 2] = depth;
                    x = Math.max(x - step * Math.sin(lean) * Math.cos(turn), 9 + 10 * p);
                    y -= step * Math.cos(lean) * Math.cos(turn);
                    z += step * Math.sin(turn);
                }
            }
            at.needsUpdate = true;
            geo.computeVertexNormals();
            shade(1);
        },
    };
};

/** Round a pole: sunlit on its left, a cool shade on its right, and a little light thrown back up into that. */
const paintRound = (g: CanvasRenderingContext2D, W: number, H: number) => {
    for (let i = 0; i < W; i++) {
        // (Round from the side facing us, by the right.)
        const a = (i / W) * Math.PI * 2,
            lit = smooth(0.5 - 0.5 * Math.sin(a + 0.35 * Math.cos(a)) + 0.12 * Math.cos(a)),
            edge = 0.1 * Math.max(0, Math.sin(a)) ** 6,
            k = Math.min(1, 0.5 + 0.56 * lit + edge);
        g.fillStyle = `rgb(${Math.round(255 * k ** 1.18)},${Math.round(255 * k ** 1.06)},${Math.round(255 * k ** 0.84)})`;
        g.fillRect(i, 0, 1, H);
    }
};

/** A pole: its arm to one side, a crown on its top, and the cord that raises the flag. inward: as for makeHanging. */
const makePole = (inward: number) => {
    const round = canvasTex(128, 4, paintRound),
        paint = (col: string, o = {}) => std(col, { map: round, roughness: 0.55, envMapIntensity: 0.35, ...o }),
        white = paint('#ffffff'),
        blue = paint('#4a86dc'),
        plain = std('#ffffff', { roughness: 0.5, envMapIntensity: 0.6 }),
        cord = paint('#f0bd2c'),
        red = std('#b3182b', { roughness: 0.8 }),
        gold = std('#e2b04a', { roughness: 0.32, metalness: 0.65, envMapIntensity: 1.6 }),
        parts = new Group(),
        add = (geo: BufferGeometry, mat: Material, x: number, y: number) => {
            const m = new Mesh(geo, mat);
            m.position.set(x, y, 0);
            parts.add(m);
            return m;
        },
        tube = (r0: number, r1: number, y0: number, y1: number, mat: Material, x = 0) =>
            add(new CylinderGeometry(r1, r0, y1 - y0, 20), mat, x, (y0 + y1) / 2);
    tube(8.6, 8.2, 0, 92, blue);
    tube(7.4, 4.8, 92, TALL, white);
    // Its arm, from a collar.
    tube(7, 9.5, ARM_AT - 12, ARM_AT + 8, white);
    const [ax, ay] = [inward * Math.cos(SLOPE), Math.sin(SLOPE)];
    add(new CylinderGeometry(2.6, 3.4, ARM, 12), plain, (ax * ARM) / 2, ARM_AT + (ay * ARM) / 2).rotation.z =
        inward * (SLOPE - Math.PI / 2);
    add(new SphereGeometry(4.6, 12, 10), plain, ax * ARM, ARM_AT + ay * ARM);
    // The cord: wound round under the crown, and down by the flag's edge.
    tube(5.8, 6.6, TALL - 34, TALL - 8, cord);
    tube(1.7, 1.7, ARM_AT - 150, ARM_AT + 4, cord, inward * 9.5);
    // The crown: its band, the cap within, two arches, a ball on the top, and points round it.
    tube(5, 13, TALL - 5, TALL + 2, gold);
    tube(14, 15, TALL + 2, TALL + 10, gold);
    add(new SphereGeometry(11.6, 18, 12), red, 0, TALL + 14);
    [0.25, 1.82].forEach((turn) => {
        const arch = add(new TorusGeometry(15.4, 2.1, 8, 24, Math.PI), gold, 0, TALL + 11);
        arch.rotation.y = turn;
        arch.scale.y = 1.2;
    });
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.6;
        add(new SphereGeometry(3, 8, 6), gold, 15.4 * Math.sin(a), TALL + 13).position.z = 15.4 * Math.cos(a);
    }
    add(new SphereGeometry(4.6, 12, 10), gold, 0, TALL + 34);
    return bake(parts);
};

/** Lines the road with them. Only the nearest pair is in front of the star. */
export const lineMall = ({ X, starX, w }: World, stand: Stand) => {
    const cloth = std(new Color().setScalar(1.1), {
        map: canvasTex(1024, 512, paintUnion),
        // (Its folds' own light and shade: see cloth.ts.)
        vertexColors: true,
        roughness: 0.88,
        envMapIntensity: 0.3,
        side: DoubleSide,
    });
    cloth.map!.anisotropy = 4;
    [-1, 1].forEach((side) => {
        const pole = makePole(-side);
        PAIRS.forEach((near, i) => {
            const all = new Group(),
                // (The far ones are small, so a coarser grid does.)
                { geo, hang } = makeHanging(-side, ...GRIDS[i]),
                flag = new Mesh(geo, cloth),
                own = rand(0, 400),
                // (On a narrow page the nearest come in to its edge.)
                out = Math.min(OUT * near, starX(w) - 397 - 16),
                x = 397 + side * out;
            flag.position.y = ARM_AT - 4;
            flag.frustumCulled = false;
            all.add(pole.clone(), flag);
            all.scale.setScalar(near);
            // (Drawn from the farthest to the nearest, over any jets, each over the last whatever its depth: their folds are deeper
            // than the poles are apart.)
            const first = 20 - 3 * i,
                [start] = all.children[0].children;
            all.traverse((o) => (o.renderOrder = first + 1));
            flag.renderOrder = first + 2;
            start.renderOrder = first;
            start.onBeforeRender = (renderer) => renderer.clearDepth();
            let run = rand(0, 40);
            const move = (t: number, dt: number) => {
                // (In gusts and lulls, not the same on each.)
                const wind = clamp01(0.2 + 0.55 * breeze(t, X(x)) + gust(own, t));
                run += dt * (1.6 + 3 * wind);
                hang(t, wind, run, own);
            };
            move(0, 0);
            stand(all, x, {
                depth: 0,
                y: HORIZON + BELOW * near,
                shadow: 17 * near,
                behind: i > 0,
                step: ({ t }, dt) => move(t, dt),
            });
        });
    });
};
