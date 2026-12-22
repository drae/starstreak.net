// Christmas's fairy lights: a string wrapped round each arm of the star, its bulbs twinkling in patterns.
import { rand, smooth } from '../../lib/util.ts';
import { SH, SW } from '../star/pieces.ts';
import type { World } from '../world.ts';

type XY = readonly [x: number, y: number];
/** A point of a string, in star pixels, and the piece it is lifted with. */
interface Point {
    x: number;
    y: number;
    k: number;
}
/** A bulb: its angle, colour, own phase and offset, number along the string, and place round the star (0 to 1). */
interface Bulb extends Point {
    a: number;
    col: string;
    ph: number;
    f1: number;
    n: number;
    u: number;
}

const COLS = ['255,70,60', '70,215,120', '255,200,70', '80,150,255', '255,140,60', '250,245,255'];

// Where the strings and bulbs go.
const layOut = (pieceAt: World['pieceAt']) => {
    const pts: Bulb[] = [],
        wires: Point[][] = [];
    let n = 0;
    // Each arm of the star (as seen: from its tip to the line across its base) gets its own string, wrapped round
    // it. Near the tip a band, across the solid middle a full turn, and at the base, where the inner star's tip
    // splits the arm into a V, a turn round each leg. Every turn crosses the face and goes round an edge at each
    // end, the outer edges or the inner star's edge at the V's apex (a curl showing just past it), and never
    // round the pieces' cut lines, which run through the arms. Laid out on the top arm (d is depth below its tip;
    // L and R its outer edges, IL and IR the inner star's edges below the apex) and turned by 72° for the others.
    const CX = 396.8,
        CY = 400.2,
        BULB_GAP = 50,
        CURL = 15;
    const unit = (x: number, y: number): XY => {
        const l = Math.hypot(x, y) || 1;
        return [x / l, y / l];
    };
    const L = (d: number): XY => [344.7 - 0.3249 * d, d],
        R = (d: number): XY => [448.9 + 0.3247 * d, d];
    const IL = (d: number): XY => [396.8 - 0.3203 * (d - 183.2), d],
        IR = (d: number): XY => [396.8 + 0.3176 * (d - 183.2), d];
    // The turns: a band near the tip, and one turn round each leg of the V: across the long leg (which runs down
    // past the shoulder beside the inner star), from its outer edge to the inner star's edge, and across the short
    // one, from beside the inner star's point up to the right outer edge. [start, end, sag].
    // Each end names the edge it goes round, and which way along that edge its curl turns: +1 towards the base, -1
    // towards the tip. The band's two curls turn the same way (both towards the base). On each leg's wire they
    // mirror each other: the upper end turns towards the tip and the lower end towards the base, following its
    // slant. [edge, depth, way] for each end, then sag.
    const EDGES: Record<string, [at: (d: number) => XY, along: XY]> = {
        L: [L, [-0.3249, 1]],
        R: [R, [0.3247, 1]],
        IL: [IL, [-0.3203, 1]],
        IR: [IR, [0.3176, 1]],
    };
    const TURNS: [[string, number, number], [string, number, number], number][] = [
        [['L', 64, 1], ['R', 50, 1], 6],
        [['L', 206, -1], ['IL', 268, 1], 6],
        [['IR', 206, 1], ['R', 150, -1], 6],
    ];
    for (let j = 0; j < 5; j++) {
        const ca = Math.cos((j * 2 * Math.PI) / 5),
            sa = Math.sin((j * 2 * Math.PI) / 5);
        const rot = ([x, y]: XY): XY => [CX + (x - CX) * ca - (y - CY) * sa, CY + (x - CX) * sa + (y - CY) * ca];
        const k = pieceAt(...rot([397, 60])) ?? -1;
        // Every point of the string is lifted with this arm's piece, so it sits on the arm wherever it is.
        const wp = (p: XY): Point => {
            const [x, y] = rot(p);
            return { x, y, k };
        };
        const addBulb = (p: XY, th: number, u: number) => {
            const [x, y] = rot(p);
            if (pts.some((o) => Math.hypot(o.x - x, o.y - y) < 30)) return;
            const a = th + (n % 2 ? Math.PI : 0) + rand(-0.45, 0.45);
            pts.push({
                x,
                y,
                k,
                a,
                col: COLS[n % COLS.length],
                ph: rand(0, 6.3),
                f1: rand(-0.3, 0.3),
                n: n++,
                u,
            });
        };
        const bez = (p0: XY, c: XY, p1: XY, v: number) =>
            [0, 1].map((q) => (1 - v) * (1 - v) * p0[q] + 2 * v * (1 - v) * c[q] + v * v * p1[q]) as unknown as XY;
        const off = (p: XY, d: XY, f: number): XY => [p[0] + d[0] * f, p[1] + d[1] * f];
        TURNS.forEach(([[ea, da, wa], [eb, db, wb], sag], r) => {
            const A = EDGES[ea][0](da),
                B = EDGES[eb][0](db),
                wire: Point[] = [],
                u = unit(B[0] - A[0], B[1] - A[1]);
            // A curl: out across the edge (away from the run) and back to the edge a little along it, the given way.
            const curl = (E: XY, edge: string, way: number, away: XY): [XY, XY] => {
                const tg = unit(...EDGES[edge][1]);
                let o: XY = [-tg[1], tg[0]];
                if (o[0] * away[0] + o[1] * away[1] < 0) o = [-o[0], -o[1]];
                return [off(E, tg, way * 9), off(off(E, tg, way * 4), o, CURL)];
            };
            let t: XY = [-u[1], u[0]];
            if (t[1] < 0) t = [-t[0], -t[1]];
            // Round the first edge, coming from behind.
            const [a0, ac] = curl(A, ea, wa, [-u[0], -u[1]]);
            for (let q = 0; q <= 5; q++) wire.push(wp(bez(a0, ac, A, q / 5)));
            // Across the face.
            const at = (v: number): XY => [
                A[0] + (B[0] - A[0]) * v + t[0] * sag * 4 * v * (1 - v),
                A[1] + (B[1] - A[1]) * v + t[1] * sag * 4 * v * (1 - v),
            ];
            for (let q = 1; q < 24; q++) wire.push(wp(at(q / 24)));
            // Round the second edge, to behind.
            const [b1, bc] = curl(B, eb, wb, u);
            for (let q = 0; q <= 5; q++) wire.push(wp(bez(B, bc, b1, q / 5)));
            wires.push(wire);
            const len = Math.hypot(B[0] - A[0], B[1] - A[1]),
                nb = Math.max(1, Math.round(len / BULB_GAP));
            for (let q = 0; q < nb; q++) {
                const v = (q + 0.5) / nb,
                    p0 = rot(at(v - 0.02)),
                    p1 = rot(at(v + 0.02));
                addBulb(at(v), Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), (j + 1 - r / TURNS.length) / 5);
            }
        });
    }
    return { pts, wires };
};
// Sprites, drawn once: each colour's glow, its lit bulb, and the light it throws on the star. Drawn at 8 sprite pixels a unit.
const PX = 8;
const makeArt = () =>
    COLS.map((col) => {
        const glow = document.createElement('canvas');
        glow.width = glow.height = 18 * PX;
        const g1 = glow.getContext('2d')!,
            gg = g1.createRadialGradient(9 * PX, 9 * PX, 0, 9 * PX, 9 * PX, 9 * PX);
        gg.addColorStop(0, `rgba(${col},0.75)`);
        gg.addColorStop(1, `rgba(${col},0)`);
        g1.fillStyle = gg;
        g1.fillRect(0, 0, 18 * PX, 18 * PX);
        const bulb = document.createElement('canvas');
        bulb.width = 8 * PX;
        bulb.height = 14 * PX;
        const g2 = bulb.getContext('2d')!;
        g2.scale(PX, PX);
        g2.translate(4, 0);
        g2.fillStyle = '#2b3a30';
        g2.fillRect(-2, 0, 4, 3.4);
        const bg = g2.createRadialGradient(-0.9, 6.4, 0.4, 0, 7.6, 5.4);
        bg.addColorStop(0, 'rgba(255,255,245,1)');
        bg.addColorStop(0.35, `rgba(${col},1)`);
        bg.addColorStop(1, `rgba(${col},0.85)`);
        g2.fillStyle = bg;
        g2.beginPath();
        g2.ellipse(0, 8, 3.3, 5, 0, 0, Math.PI * 2);
        g2.fill();
        // What it throws on the glass round it: strong by the bulb, and thinning a long way out.
        const thrown = document.createElement('canvas');
        thrown.width = thrown.height = 64;
        const g3 = thrown.getContext('2d')!,
            tg = g3.createRadialGradient(32, 32, 0, 32, 32, 32);
        [0, 0.15, 0.3, 0.5, 0.75, 1].forEach((o) => tg.addColorStop(o, `rgba(${col},${0.95 * (1 - o) ** 1.7})`));
        g3.fillStyle = tg;
        g3.fillRect(0, 0, 64, 64);
        return { glow, bulb, thrown };
    });
let bulbArt: ReturnType<typeof makeArt> | undefined;

// For each engine running it: its strings, laid out the first time they show.
const state = new WeakMap<World, ReturnType<typeof layOut> & { glow: HTMLCanvasElement }>();
const stringsOf = (world: World) => {
    let st = state.get(world);
    if (!st) {
        const glow = document.createElement('canvas');
        glow.width = Math.round(SW * SMALL);
        glow.height = Math.round(SH * SMALL);
        state.set(world, (st = { ...layOut(world.pieceAt), glow }));
    }
    return st;
};
// The light they throw on the star: how big its picture is (times the star's size), and how far each one's carries (star pixels).
const SMALL = 0.2,
    CARRIES = 74;

/** How bright each bulb is now (0 to 1, and a little over). */
const brightness = ({ t, ringAt }: World) => {
    // Patterns, in turn: a slow twinkle, a wave running round the star, then a chase stepping along the string in
    // threes. Each blends into the next over a second.
    const PATS = [
            [0, 11],
            [1, 8],
            [2, 7],
        ],
        CYCLE = PATS.reduce((sum, [, d]) => sum + d, 0);
    const pat = (i: number, p: Bulb) => {
        if (i === 0) {
            const u = ((((t + p.n * 0.09 + p.f1) / 3 - (p.n % 3)) % 3) + 3) % 3;
            return 1 - 0.55 * (u < 1 ? smooth(u / 0.3) * smooth((1 - u) / 0.3) : 0);
        }
        if (i === 1) return 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (p.u * 3 - t * 0.3)));
        const f = t * 2.2,
            on = (((p.n - Math.floor(f)) % 3) + 3) % 3 === 0,
            e = f % 1;
        return on
            ? 1 - 0.6 * smooth((e - 0.75) / 0.25)
            : 0.4 + 0.6 * ((((p.n - Math.floor(f) - 1) % 3) + 3) % 3 === 0 ? smooth((e - 0.75) / 0.25) : 0);
    };
    let tc = t % CYCLE,
        cur = 0;
    while (tc >= PATS[cur][1]) {
        tc -= PATS[cur][1];
        cur++;
    }
    const nxt = (cur + 1) % PATS.length,
        mix = smooth((tc - (PATS[cur][1] - 1)) / 1);
    return (p: Bulb) =>
        Math.min(1.35, (mix > 0 ? pat(cur, p) * (1 - mix) + pat(nxt, p) * mix : pat(cur, p)) + 0.7 * ringAt(p.x, p.y));
};

/** The light they throw on the star's glass, twinkling as they do. (Before the star is drawn.) */
export const lightStar = (world: World) => {
    const { pts, glow } = stringsOf(world),
        bright = brightness(world),
        g = glow.getContext('2d')!,
        r = CARRIES * SMALL,
        arts = (bulbArt ??= makeArt());
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = '#000';
    g.fillRect(0, 0, glow.width, glow.height);
    g.globalCompositeOperation = 'lighter';
    pts.forEach((p) => {
        // (The bulb hangs off the string, the way it points.)
        const x = (p.x - Math.sin(p.a) * 9) * SMALL,
            y = (p.y + Math.cos(p.a) * 9) * SMALL;
        g.globalAlpha = Math.min(1, bright(p) ** 2);
        g.drawImage(arts[p.n % arts.length].thrown, x - r, y - r, r * 2, r * 2);
    });
    world.glow = { canvas: glow, much: 1 };
};

export const drawLights = (world: World) => {
    const { fc, t, X, Y, proj, onPiece, ringAt, tiltV } = world,
        { pts, wires } = stringsOf(world),
        bright = brightness(world);
    const arts = (bulbArt ??= makeArt());
    const at = (p: Point): XY => (p.k >= 0 ? proj(p.k, p.x, p.y, 30) : [X(p.x), Y(p.y)]);
    const sp = pts.map(at);
    fc.save();
    fc.lineCap = fc.lineJoin = 'round';
    fc.strokeStyle = 'rgba(28,48,34,0.85)';
    fc.lineWidth = 1.5;
    // (The strings are laid out piece by piece, so drawing them that way keeps their order.)
    const ks = [...new Set(wires.map((wire) => wire[0].k))];
    ks.forEach((k) =>
        onPiece(fc, k, () => {
            fc.beginPath();
            wires.forEach((wire) => {
                if (wire[0].k !== k) return;
                wire.map(at).forEach(([x, y], i) => {
                    if (i) fc.lineTo(x, y);
                    else fc.moveTo(x, y);
                });
            });
            fc.stroke();
        }),
    );
    const drawBulb = (p: Bulb, i: number) => {
        const [x, y] = sp[i];
        const b = bright(p);
        const art = arts[p.n % arts.length];
        fc.save();
        fc.translate(x, y);
        fc.rotate(
            p.a + Math.sin(t * 1.3 + p.ph) * 0.08 + ringAt(p.x, p.y) * 0.5 * Math.sin(t * 10 + p.ph) - tiltV * 0.5,
        );
        fc.scale(1.15, 1.15);
        fc.globalCompositeOperation = 'lighter';
        fc.globalAlpha = Math.min(1, 1.15 * b * b);
        {
            const gs = 1 + 0.8 * Math.max(0, b - 1);
            fc.drawImage(art.glow, -20 * gs, -11 * gs, 40 * gs, 40 * gs);
        }
        fc.globalCompositeOperation = 'source-over';
        fc.globalAlpha = 1;
        fc.drawImage(art.bulb, -4, 0, 8, 14);
        // Dimmed: the glass goes dark, still showing its colour.
        if (b < 0.98) {
            fc.fillStyle = `rgba(20,26,40,${0.55 * (1 - b)})`;
            fc.beginPath();
            fc.ellipse(0, 8, 3.3, 5, 0, 0, Math.PI * 2);
            fc.fill();
        }
        fc.restore();
    };
    ks.forEach((k) =>
        onPiece(fc, k, () =>
            pts.forEach((p, i) => {
                if (p.k === k) drawBulb(p, i);
            }),
        ),
    );
    fc.restore();
};
