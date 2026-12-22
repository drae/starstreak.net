// A flypast: jets (France's three, or Britain's nine) that come over the horizon from far off, low at first, then pass over the star's left arm, its tip
// and its right arm and away over our heads, trailing coloured smoke. The jets are 3D; their smoke is drawn on the sky.
import {
    BufferGeometry,
    CapsuleGeometry,
    CylinderGeometry,
    ExtrudeGeometry,
    Group,
    LatheGeometry,
    Matrix4,
    Mesh,
    PlaneGeometry,
    Shape,
    SphereGeometry,
    Vector2,
    Vector3,
} from 'three';
import type { Material } from 'three';
import { clamp01, lerp, smooth } from '../../lib/util.ts';
import { bake, canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';

interface Pass {
    start: number;
    dur: number;
}
/** Who flies: the colour of each one's smoke, from left to right ('r,g,b'); how far behind the middle one the outermost are
 * (seconds); and how big they are, and their smoke is wide (times). */
export interface Team {
    smoke: readonly string[];
    behind: number;
    size: number;
    wide: number;
    jet: Livery;
}
// How long they take from the horizon to overhead (seconds).
const UP = 8,
    END = 1.1;
/** How near one is (0: at the horizon, 1: going over the top of the page), so far through (0 to 1): hardly moving at first. */
const near = (u: number) => 0.16 * u + 0.84 * u ** 3.4;
/** Where it is on the page. side: from -1, the leftmost, to 1. (Out to the side first, low over the land, and up after.) */
const place = ({ s, X, Y, gy, gry }: World, side: number, u: number) => {
    const k = near(u),
        far = gy - gry - 3;
    return [X(397) + side * 440 * s * k ** 0.72, lerp(far, Y(0) - 120 * s, k ** 1.3)] as const;
};
/** How far through the one on that side is, so long into the event. */
const through = (since: number, side: number, { behind }: Team) => (since - Math.abs(side) * behind) / UP;
const sideOf = (i: number, { smoke }: Team) => (2 * i) / (smoke.length - 1) - 1;

// For each engine running it: the smoke's own layer, smaller than the page by this much (it is soft).
const state = new WeakMap<World, HTMLCanvasElement>(),
    SMALL = 0.5;

/** The smoke. (It is drawn at full strength on a layer of its own, which then
 * fades as one: fading each of its many faint coats would go in steps.) */
export const drawFlypast = (world: World, { start, dur }: Pass, team: Team) => {
    const { bc, t, s, w, h, gy, gry } = world,
        since = t - start,
        f = since / dur,
        // (It hangs there a while, then thins away, slowest at the last.)
        gone = (1 - smooth((f - 0.46) / 0.54)) ** 1.3,
        // (Many thin trails need fewer coats each than a few wide ones.)
        [N, COATS] = team.smoke.length > 3 ? [44, 5] : [72, 12];
    if (f <= 0 || f >= 1) return;
    let layer = state.get(world);
    if (!layer) state.set(world, (layer = document.createElement('canvas')));
    // (Setting its size also clears it.)
    layer.width = Math.ceil(w * SMALL);
    layer.height = Math.ceil(h * SMALL);
    const g = layer.getContext('2d')!;
    g.scale(SMALL, SMALL);
    team.smoke.forEach((col, i) => {
        const side = sideOf(i, team),
            head = Math.min(END, through(since, side, team));
        if (head <= 0) return;
        const points = Array.from({ length: N + 1 }, (_, n) => {
            const u = (head * n) / N;
            return [u, ...place(world, side, u)] as const;
        });
        // Thin behind each jet, then billowing: a soft edge round a denser middle, its sides swelling and curling.
        const spine = points.map(([u, x, y], n) => {
                const [, x0, y0] = points[Math.max(0, n - 1)],
                    [, x1, y1] = points[Math.min(N, n + 1)],
                    long = Math.hypot(x1 - x0, y1 - y0) || 1,
                    age = Math.max(0, since - Math.abs(side) * team.behind - u * UP),
                    spread = 0.2 + 0.5 * smooth(age / 3) + 0.5 * smooth(age / 26),
                    sway = Math.sin(u * 11 + i * 2 + t * 0.3) * Math.min(1, age / 6) * 5 * s * near(u);
                return {
                    x: x + sway,
                    y,
                    // (Across its path.)
                    nx: -(y1 - y0) / long,
                    ny: (x1 - x0) / long,
                    u,
                    age,
                    wide: (0.02 + 0.98 * near(u) ** 0.85) * spread * 118 * s * team.wide,
                };
            }),
            // (Out of the haze at the horizon.)
            a = 1.8 / COATS,
            haze = g.createLinearGradient(0, gy - gry, 0, gy - gry - 90 * s);
        haze.addColorStop(0, `rgba(${col},${a * 0.12})`);
        haze.addColorStop(1, `rgba(${col},${a})`);
        g.fillStyle = haze;
        Array.from({ length: COATS }, (_, pass) => 1.5 - (pass * 0.9) / COATS).forEach((over, pass) => {
            const edge = (dir: number) => (p: (typeof spine)[number]) => {
                const curl =
                        0.1 * Math.sin(p.u * 27 + dir * 2 + i * 3 + pass * 0.22 + t * 0.35) +
                        0.06 * Math.sin(p.u * 62 + dir + pass * 0.4 - t * 0.5),
                    out = dir * p.wide * over * (1 + curl * smooth(p.age / 2));
                return [p.x + p.nx * out, p.y + p.ny * out] as const;
            };
            g.beginPath();
            spine.map(edge(-1)).forEach(([x, y]) => g.lineTo(x, y));
            spine
                .map(edge(1))
                .reverse()
                .forEach(([x, y]) => g.lineTo(x, y));
            g.fill();
        });
    });
    bc.save();
    bc.globalAlpha = gone;
    bc.drawImage(layer, 0, 0, layer.width / SMALL, layer.height / SMALL);
    bc.restore();
};

/** How a team's jets are painted: the body (see paintBody), wings, engines and pod; the tailplanes and the fin in bands from front
 * to back; and what is on the wings' undersides (left and right, words or a roundel). */
interface Livery {
    body(g: CanvasRenderingContext2D, W: number, H: number): void;
    wing: string;
    engine: string;
    tail: readonly [string, string, string];
    fin: readonly [string, string, string];
    under(g: CanvasRenderingContext2D, W: number, H: number, side: number): void;
}
// The Patrouille de France's colours.
const BLUE = '#1f4fae',
    WHITE = '#f4f5f2',
    RED = '#cf1f35';
// The body, from its tail to its nose: [how far along, half its width].
const TAIL = -1.17,
    NOSE = 1.25,
    BODY = [
        [TAIL, 0.03],
        [-0.9, 0.075],
        [-0.5, 0.12],
        [0, 0.14],
        [0.45, 0.135],
        [0.8, 0.105],
        [1.05, 0.066],
        [1.2, 0.028],
        [NOSE, 0.002],
    ] as const;
/** Its paint, right round it (its belly at either edge of the picture, its back down the middle) and from nose to tail: blue,
 * with a white belly and red flanks as far back as the engines go. */
const paintBody = (g: CanvasRenderingContext2D, W: number, H: number) => {
    const at = (z: number) => ((NOSE - z) / (NOSE - TAIL)) * H,
        // (Both sides alike: from the belly so far round, 0.5 being the back.)
        strip = (from: number, to: number, z0: number, z1: number, col: string) => {
            g.fillStyle = col;
            [from, 1 - to].forEach((u) => g.fillRect(u * W, at(z0), (to - from) * W, at(z1) - at(z0)));
        };
    g.fillStyle = BLUE;
    g.fillRect(0, 0, W, H);
    strip(0, 0.27, NOSE, -0.42, WHITE);
    strip(0.13, 0.25, NOSE, -0.42, RED);
    strip(0, 0.5, NOSE, 1.17, RED);
};

/** The Patrouille de France, in its Alpha Jets. */
export const PATROUILLE: Team = {
    smoke: ['28,62,168', '255,255,255', '222,36,48'],
    behind: 0.25,
    size: 1,
    wide: 1,
    jet: {
        body: paintBody,
        wing: BLUE,
        engine: RED,
        tail: [BLUE, WHITE, RED],
        fin: [BLUE, WHITE, RED],
        under(g, W, H, side) {
            g.fillStyle = WHITE;
            g.font = `700 ${H * 0.92}px Lato, Helvetica, Arial, sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(side < 0 ? 'ARMÉE' : 'DE L’AIR', W / 2, H * 0.56, W);
        },
    },
};

const SCARLET = '#d0121f',
    NAVY = '#16306f';
/** The Red Arrows, all nine, in an arrowhead. */
export const RED_ARROWS: Team = {
    smoke: [
        '214,26,40',
        '214,26,40',
        '214,26,40',
        ...Array<string>(3).fill('255,255,255'),
        ...Array<string>(3).fill('24,58,168'),
    ],
    behind: 0.75,
    size: 0.42,
    wide: 0.42,
    jet: {
        // Red all over, with a white flash along each side and the belly.
        body(g, W, H) {
            g.fillStyle = SCARLET;
            g.fillRect(0, 0, W, H);
            g.fillStyle = WHITE;
            [0, 0.27, 0.67, 0.94].forEach((u) => g.fillRect(u * W, H * 0.12, W * 0.06, H * 0.6));
        },
        wing: SCARLET,
        engine: SCARLET,
        tail: [SCARLET, SCARLET, SCARLET],
        fin: [SCARLET, WHITE, NAVY],
        // The RAF's roundel, on a white flash.
        under(g, W, H) {
            g.fillStyle = WHITE;
            g.fillRect(0, H * 0.42, W, H * 0.16);
            (
                [
                    [0.48, NAVY],
                    [0.34, WHITE],
                    [0.18, SCARLET],
                ] as const
            ).forEach(([r, col]) => {
                g.fillStyle = col;
                g.beginPath();
                g.arc(W / 2, H / 2, H * r, 0, Math.PI * 2);
                g.fill();
            });
        },
    },
};

/** One jet. (Its nose towards z, its wings 2 across.) */
const makeJet = (livery: Livery) => {
    const jet = new Group(),
        gloss = { roughness: 0.42 },
        paints = new Map<string, Material>(),
        // (One material for each colour.)
        inn = (col: string) => {
            if (!paints.has(col)) paints.set(col, std(col, gloss));
            return paints.get(col)!;
        },
        dark = std('#1b1c20', { roughness: 0.5 }),
        glass = std('#16202e', { roughness: 0.12, metalness: 0.3 }),
        add = (geo: BufferGeometry, mat: Material = inn(livery.wing)) => {
            const m = new Mesh(geo, mat);
            jet.add(m);
            return m;
        },
        // A flat piece from its corners (across, along).
        slab = (corners: readonly (readonly [number, number])[], thick: number, mat: Material) => {
            const geo = new ExtrudeGeometry(new Shape(corners.map(([x, y]) => new Vector2(x, y))), {
                depth: thick,
                bevelEnabled: false,
            });
            // (Lying flat, its corners' second way towards the nose.)
            geo.rotateX(Math.PI / 2);
            geo.translate(0, thick / 2, 0);
            return add(geo, mat);
        },
        // A tail surface, from its root to its tip, banded from front to back.
        banded = (
            root: readonly [out: number, fore: number, aft: number],
            tip: readonly [out: number, fore: number, aft: number],
            cols: Livery['fin'],
            side = 1,
        ) =>
            (
                [
                    [0, 0.42],
                    [0.42, 0.7],
                    [0.7, 1],
                ] as const
            ).map(([a, b], i) => {
                const along = ([out, fore, aft]: typeof root, k: number) => [out * side, lerp(fore, aft, k)] as const;
                return slab([along(root, a), along(tip, a), along(tip, b), along(root, b)], 0.026, inn(cols[i]));
            }),
        round = Array.from({ length: 33 }, (_, n) => {
            const z = lerp(TAIL, NOSE, n / 32),
                i = Math.max(
                    1,
                    BODY.findIndex(([to]) => to >= z),
                ),
                [z0, r0] = BODY[i - 1],
                [z1, r1] = BODY[i];
            return new Vector2(lerp(r0, r1, (z - z0) / (z1 - z0)), z);
        });
    add(
        new LatheGeometry(round, 28).rotateX(Math.PI / 2),
        std(0xffffff, { ...gloss, map: canvasTex(256, 512, livery.body) }),
    );
    const canopy = add(new SphereGeometry(1, 16, 12), glass);
    canopy.scale.set(0.078, 0.1, 0.36);
    canopy.position.set(0, 0.1, 0.62);
    // The smoke pod, under its belly.
    const pod = add(new CapsuleGeometry(0.045, 0.42, 6, 10).rotateX(Math.PI / 2), inn(WHITE));
    pod.position.set(0, -0.15, 0.02);
    [-1, 1].forEach((side) => {
        // An engine along each flank.
        const engine = add(new CapsuleGeometry(0.078, 0.84, 6, 14).rotateX(Math.PI / 2), inn(livery.engine)),
            pipe = add(new CylinderGeometry(0.05, 0.058, 0.08, 14).rotateX(Math.PI / 2), dark);
        engine.position.set(side * 0.135, -0.045, -0.02);
        pipe.position.set(side * 0.135, -0.045, -0.53);
        // The wing, high on the body, swept, drooping a little; and its lettering, underneath.
        const wing = slab(
            [
                [side * 0.06, 0.24],
                [side * 0.9, -0.2],
                [side * 0.985, -0.29],
                [side, -0.47],
                [side * 0.06, -0.3],
            ],
            0.035,
            inn(livery.wing),
        );
        wing.position.y = 0.07;
        wing.rotation.z = -side * 0.07;
        const words = canvasTex(512, 112, (g, W, H) => livery.under(g, W, H, side));
        const letters = add(
            new PlaneGeometry(0.64, 0.14),
            std(0xffffff, { ...gloss, map: words, transparent: true, depthWrite: false }),
        );
        letters.rotation.set(Math.PI / 2, 0, -side * 0.33);
        letters.position.set(side * 0.56, -0.036, -0.13);
        // (Just under the wing, drooping with it.)
        const under = new Group();
        under.position.copy(wing.position);
        under.rotation.copy(wing.rotation);
        under.add(letters);
        jet.add(under);
        banded([0.03, -0.8, -1.1], [0.47, -1, -1.15], livery.tail, side).forEach((m) => (m.position.y = 0.02));
    });
    // The fin, white at its tip.
    [
        ...banded([0.05, -0.66, -1.08], [0.44, -0.98, -1.2], livery.fin),
        slab(
            [
                [0.44, -0.98],
                [0.5, -1.03],
                [0.5, -1.21],
                [0.44, -1.2],
            ],
            0.026,
            inn(WHITE),
        ),
    ].forEach((m) => (m.rotation.z = Math.PI / 2));
    return bake(jet);
};

/** The jets, there only during that event, setting off so long (wait, seconds) into it. */
export const standJets = (stand: Stand, event: string, team: Team, wait = 0) => {
    const nose = new Vector3(),
        up = new Vector3(),
        across = new Vector3(),
        turned = new Matrix4(),
        model = makeJet(team.jet);
    team.smoke.forEach((_, i) => {
        const side = sideOf(i, team),
            // (They share the one's shapes and paint.)
            jet = model.clone();
        stand(jet, 397, {
            depth: 0,
            behind: true,
            step(world) {
                const { ev, t, starX, starY } = world,
                    u = ev?.name === event ? through(t - ev.start - wait, side, team) : -1;
                jet.visible = u > 0.02 && u < END;
                if (!jet.visible) return;
                const [x, y] = place(world, side, u),
                    [x0, y0] = place(world, side, u - 0.015),
                    k = near(u),
                    long = Math.hypot(x - x0, y - y0) || 1,
                    // Level all the way, coming at us: its nose stays towards us, and only as it passes over our heads do we
                    // see more of its belly. (Any more than this and it looks to be climbing.)
                    e = lerp(0.12, 0.5, smooth(k)),
                    // (And it looms, the last of the way.)
                    loom = 1 + 0.4 * smooth((k - 0.35) / 0.75);
                nose.set(((x - x0) / long) * Math.sin(e), (-(y - y0) / long) * Math.sin(e), Math.cos(e));
                // (The outer ones bank away a little.)
                up.set(side * 0.22 * smooth(k * 1.6), 1, 0);
                across.crossVectors(up, nose).normalize();
                up.crossVectors(nose, across);
                jet.quaternion.setFromRotationMatrix(turned.makeBasis(across, up, nose));
                jet.position.set(starX(x) - 397, 378 - starY(y), 0);
                // (In out of the haze.)
                jet.scale.setScalar(lerp(3, 96, k ** 0.9) * loom * clamp01(u * 12) * team.size);
            },
        });
    });
};
