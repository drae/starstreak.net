// The St George's pennant.
import { breeze } from './breeze.ts';
import type { World } from '../world.ts';

type Point = [x: number, y: number];
/** A point of the cloth, and where it was a step before. */
interface Knot {
    x: number;
    y: number;
    z: number;
    px: number;
    py: number;
    pz: number;
}

// The cloth's grid: NU points along, NV across.
const NU = 22,
    NV = 7;
const id = (i: number, j: number) => i * NV + j;

// The cloth, HL across at the hoist and PL long, hanging from middle: its points, the springs between them, and one over each
// point's weight.
const makePennant = (HL: number, PL: number, middle: Point) => {
    // Rest shape: a long triangle, PL along and HL across at the hoist, narrowing to a point.
    const R: [number, number][] = [],
        P: Knot[] = [],
        C: [a: number, b: number, rest: number][] = [];
    for (let i = 0; i < NU; i++)
        for (let j = 0; j < NV; j++) {
            const u = i / (NU - 1),
                v = j / (NV - 1),
                wd = 1 - u * 0.95;
            R.push([u * PL, (v - 0.5) * HL * wd]);
            const [hx, hy] = middle;
            P.push({
                x: hx + u * PL * 0.3,
                y: hy + (v - 0.5) * HL * wd + u * PL * 0.9,
                z: 0,
                px: 0,
                py: 0,
                pz: 0,
            });
        }
    P.forEach((p) => {
        p.px = p.x;
        p.py = p.y;
        p.pz = p.z;
    });
    const link = (a: number, b: number) => C.push([a, b, Math.hypot(R[a][0] - R[b][0], R[a][1] - R[b][1])]);
    for (let i = 0; i < NU; i++)
        for (let j = 0; j < NV; j++) {
            if (i + 1 < NU) link(id(i, j), id(i + 1, j));
            if (j + 1 < NV) link(id(i, j), id(i, j + 1));
            if (i + 1 < NU && j + 1 < NV) {
                link(id(i, j), id(i + 1, j + 1));
                link(id(i + 1, j), id(i, j + 1));
            }
            if (i + 2 < NU) link(id(i, j), id(i + 2, j));
        }
    // Each point weighs as much as the cloth round it, so the narrow tail is light and the wind can lift it.
    return { P, C, im: P.map((_, q) => 1 / (0.15 + (1 - Math.floor(q / NV) / (NU - 1)) * 0.95)) };
};

// For each engine running it: its pennant.
const state = new WeakMap<World, ReturnType<typeof makePennant>>();
/** Hung afresh: as the scene begins. */
export const resetPennant = (world: World) => void state.delete(world);

// A long St George's pennant flying from the right-hand edge of the top point: its hoist is sewn round a short
// wooden toggle whose foot is tied close against the edge and whose head hangs on a cord from the top corner,
// so it stands upright and the pennant flies level, out to the right. White, the
// red cross at the hoist and its long arm running out to the point. It is a little cloth simulation (a
// grid of points joined by springs, pushed by gravity and by the wind on each facet), so it hangs and lifts,
// billows and twists and cracks like cloth, rather than following a set wave. A strong breeze streams it out.
// gust: how strong the breeze is (0 to 1).
export const drawPennant = (world: World, gustAmt: number) => {
    const { fc, s, t, dt, proj } = world;
    const HL = 110 * s,
        PL = 440 * s;
    const [ax, ay] = proj(1, 450.5, 3, 18),
        [bx2, by2] = proj(1, 483.8, 107.5, 18);
    // A soft wind that never quite drops: it comes and goes in slow puffs, and swirls a little across, so the
    // pennant lifts and sinks, swings and twists; the strong breeze streams it straight out.
    const puff = 0.5 + 0.5 * Math.sin(t * 1.1) * Math.sin(t * 0.37 + 2);
    const Wx = (110 + 90 * breeze(t, ax) + 90 * puff + 420 * gustAmt) * s,
        Wy = -(20 + 30 * puff) * s,
        Wz = Wx * (0.35 * Math.sin(t * 2.3) + 0.2 * Math.sin(t * 5.1 + 1));
    // The toggle: its foot just off the edge on a short tie, standing up from there and rocking a little about it
    // as the wind pulls at the pennant.
    const wk = Math.min(1, Wx / (420 * s));
    const fx = bx2 + (6 + 2 * wk) * s + 1.5 * s * Math.sin(t * 1.3),
        fy = by2 + 1.5 * s * Math.sin(t * 1.7 + 0.5);
    const tilt = -0.04 - 0.05 * wk + 0.04 * Math.sin(t * 1.5) + 0.03 * wk * Math.sin(t * 3.1);
    const hoist = (v: number): Point => [fx - Math.sin(tilt) * (v - 1) * HL, fy + Math.cos(tilt) * (v - 1) * HL];
    let pen = state.get(world);
    if (!pen) state.set(world, (pen = makePennant(HL, PL, hoist(0.5))));
    const { P, C, im } = pen,
        steps = 3,
        hh = Math.min(dt, 1 / 30) / steps,
        G = 240 * s,
        K = 0.035 / (s * s);
    for (let st = 0; st < steps; st++) {
        const A = P.map(() => [0, G, 0]);
        for (let i = 0; i < NU - 1; i++)
            for (let j = 0; j < NV - 1; j++) {
                [
                    [id(i, j), id(i + 1, j), id(i, j + 1)],
                    [id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)],
                ].forEach(([a, b, c]) => {
                    const p1 = P[a],
                        p2 = P[b],
                        p3 = P[c];
                    const e1 = [p2.x - p1.x, p2.y - p1.y, p2.z - p1.z],
                        e2 = [p3.x - p1.x, p3.y - p1.y, p3.z - p1.z];
                    const n = [
                            e1[1] * e2[2] - e1[2] * e2[1],
                            e1[2] * e2[0] - e1[0] * e2[2],
                            e1[0] * e2[1] - e1[1] * e2[0],
                        ],
                        nn = Math.hypot(...n) || 1;
                    const vx = (p1.x - p1.px + p2.x - p2.px + p3.x - p3.px) / (3 * hh),
                        vy = (p1.y - p1.py + p2.y - p2.py + p3.y - p3.py) / (3 * hh),
                        vz = (p1.z - p1.pz + p2.z - p2.pz + p3.z - p3.pz) / (3 * hh);
                    // Wind with a little turbulence that travels down the length, so the flutter runs towards the point.
                    const turb = Math.sin(i * 0.7 - t * 9),
                        lift = Math.sin(i * 0.5 - t * 6.5 + 1) * Wx * 0.18;
                    const rv = [Wx - vx, Wy + lift - vy, Wz + turb * Wx * 0.22 - vz],
                        f = (K * (n[0] * rv[0] + n[1] * rv[1] + n[2] * rv[2])) / (2 * nn) / 3;
                    [a, b, c].forEach((q) => {
                        A[q][0] += f * n[0] * im[q];
                        A[q][1] += f * n[1] * im[q];
                        A[q][2] += f * n[2] * im[q];
                    });
                });
            }
        P.forEach((p, q) => {
            const nx = p.x + (p.x - p.px) * 0.985 + A[q][0] * hh * hh,
                ny = p.y + (p.y - p.py) * 0.985 + A[q][1] * hh * hh,
                nz = p.z + (p.z - p.pz) * 0.985 + A[q][2] * hh * hh;
            p.px = p.x;
            p.py = p.y;
            p.pz = p.z;
            p.x = nx;
            p.y = ny;
            p.z = nz;
        });
        for (let it = 0; it < 10; it++) {
            for (let j = 0; j < NV; j++) {
                const p = P[id(0, j)],
                    [hx, hy] = hoist(j / (NV - 1));
                p.x = hx;
                p.y = hy;
                p.z = 0;
            }
            C.forEach(([a, b, r]) => {
                const p = P[a],
                    q = P[b],
                    dx = q.x - p.x,
                    dy = q.y - p.y,
                    dz = q.z - p.z,
                    d = Math.hypot(dx, dy, dz) || 1;
                const wa = a < NV ? 0 : 1,
                    wb = b < NV ? 0 : 1,
                    k = (d - r) / d / (wa + wb || 1);
                p.x += dx * k * wa;
                p.y += dy * k * wa;
                p.z += dz * k * wa;
                q.x -= dx * k * wb;
                q.y -= dy * k * wb;
                q.z -= dz * k * wb;
            });
        }
        for (let j = 0; j < NV; j++) {
            const p = P[id(0, j)],
                [hx, hy] = hoist(j / (NV - 1));
            p.x = p.px = hx;
            p.y = p.py = hy;
            p.z = p.pz = 0;
        }
    }
    // Draw it: each cell cut into small quads, coloured white or red by where they fall on the pennant and
    // shaded by how each fold faces the light; cells nearest us last.
    const nrm = P.map((_, q) => {
        const i = Math.floor(q / NV),
            j = q % NV,
            a = P[id(Math.min(NU - 1, i + 1), j)],
            b = P[id(Math.max(0, i - 1), j)],
            c = P[id(i, Math.min(NV - 1, j + 1))],
            d = P[id(i, Math.max(0, j - 1))];
        const e1 = [a.x - b.x, a.y - b.y, a.z - b.z],
            e2 = [c.x - d.x, c.y - d.y, c.z - d.z];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]],
            nn = Math.hypot(...n) || 1;
        // A bright day. Whichever side faces us is the side we see, lit by a warm sun from the upper left in front,
        // a cool blue sky from above, a little soft bounce from below and, where we see the side
        // away from the sun, the sun shining through the thin cloth; and a soft sheen where it catches the sun.
        const sg = n[2] < 0 ? -1 / nn : 1 / nn,
            nx = n[0] * sg,
            ny = n[1] * sg,
            nz = n[2] * sg;
        const dl = nx * -0.4 + ny * -0.65 + nz * 0.65,
            hv = Math.max(0, nx * -0.21 + ny * -0.34 + nz * 0.92) ** 24,
            up = -ny;
        const sk = 0.5 + 0.5 * up,
            gr2 = 1 - sk,
            sun = Math.max(0, dl),
            thru = Math.max(0, -dl) * 0.5;
        return [
            0.6 * sk + 0.5 * gr2 + 0.52 * sun + 0.5 * thru + 0.1 * hv,
            0.66 * sk + 0.5 * gr2 + 0.51 * sun + 0.44 * thru + 0.1 * hv,
            0.8 * sk + 0.48 * gr2 + 0.47 * sun + 0.38 * thru + 0.1 * hv,
        ];
    });
    const SU = 3,
        SV = 5,
        cells: [i: number, j: number, z: number][] = [];
    for (let i = 0; i < NU - 1; i++)
        for (let j = 0; j < NV - 1; j++) cells.push([i, j, P[id(i, j)].z + P[id(i + 1, j + 1)].z]);
    cells.sort((a, b) => a[2] - b[2]);
    const scr = (p: Knot): Point => [p.x, p.y - p.z * 0.08];
    // Per cell, its little quads are grouped by colour (to steps too fine to see) and each group drawn as one path:
    // hundreds of draws a frame instead of thousands. Cells still go back to front, so folds overlap rightly.
    fc.lineWidth = 0.7;
    const grp = new Map<number, Point[]>();
    cells.forEach(([i, j]) => {
        grp.clear();
        const c00 = scr(P[id(i, j)]),
            c10 = scr(P[id(i + 1, j)]),
            c01 = scr(P[id(i, j + 1)]),
            c11 = scr(P[id(i + 1, j + 1)]);
        const l00 = nrm[id(i, j)],
            l10 = nrm[id(i + 1, j)],
            l01 = nrm[id(i, j + 1)],
            l11 = nrm[id(i + 1, j + 1)];
        const at = (a: number, b: number): Point => [
            c00[0] * (1 - a) * (1 - b) + c10[0] * a * (1 - b) + c01[0] * (1 - a) * b + c11[0] * a * b,
            c00[1] * (1 - a) * (1 - b) + c10[1] * a * (1 - b) + c01[1] * (1 - a) * b + c11[1] * a * b,
        ];
        for (let a = 0; a < SU; a++)
            for (let b = 0; b < SV; b++) {
                const a0 = a / SU,
                    a1 = (a + 1) / SU,
                    b0 = b / SV,
                    b1 = (b + 1) / SV,
                    am = (a0 + a1) / 2,
                    bm = (b0 + b1) / 2;
                const U = (i * SU + a) / ((NU - 1) * SU),
                    V = (j * SV + b) / ((NV - 1) * SV);
                const red = (V >= 0.399 && V < 0.599) || (U >= 4 / 63 - 0.001 && U < 7 / 63 - 0.001);
                const w00 = (1 - am) * (1 - bm),
                    w10 = am * (1 - bm),
                    w01 = (1 - am) * bm,
                    w11 = am * bm,
                    alb = red ? [0.82, 0.07, 0.15] : [0.98, 0.97, 0.94];
                const ch = (c: number) =>
                    (Math.min(255, 255 * alb[c] * (l00[c] * w00 + l10[c] * w10 + l01[c] * w01 + l11[c] * w11)) >> 1) <<
                    1;
                const key = (ch(0) << 16) | (ch(1) << 8) | ch(2);
                let qs = grp.get(key);
                if (!qs) grp.set(key, (qs = []));
                qs.push(at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1));
            }
        grp.forEach((qs, key) => {
            const col = `rgb(${key >> 16},${(key >> 8) & 255},${key & 255})`;
            fc.fillStyle = col;
            fc.beginPath();
            // Each quad grown a third of a pixel out from its middle, so neighbours overlap and no seams show (cheaper than
            // stroking every edge).
            for (let q = 0; q < qs.length; q += 4) {
                const mx = (qs[q][0] + qs[q + 1][0] + qs[q + 2][0] + qs[q + 3][0]) / 4,
                    my = (qs[q][1] + qs[q + 1][1] + qs[q + 2][1] + qs[q + 3][1]) / 4;
                for (let v = 0; v < 4; v++) {
                    const dx = qs[q + v][0] - mx,
                        dy = qs[q + v][1] - my,
                        k = 1 + 0.35 / (Math.hypot(dx, dy) || 1);
                    if (v) fc.lineTo(mx + dx * k, my + dy * k);
                    else fc.moveTo(mx + dx * k, my + dy * k);
                }
                fc.closePath();
            }
            fc.fill();
        });
    });
    // A faint edge, and the lacing at the hoist.
    fc.strokeStyle = 'rgba(140,150,170,0.35)';
    fc.lineWidth = 0.8;
    [0, NV - 1].forEach((j) => {
        fc.beginPath();
        for (let i = 0; i < NU; i++) {
            const [x2, y2] = scr(P[id(i, j)]);
            if (i) fc.lineTo(x2, y2);
            else fc.moveTo(x2, y2);
        }
        fc.stroke();
    });
    // The cord from the top corner to the toggle's head, sagging less as the wind pulls, and the short tie at its
    // foot; then the toggle.
    const t0 = hoist(-0.07),
        t1 = hoist(1.04);
    fc.lineCap = 'round';
    (
        [
            [ax, ay, t0],
            [bx2, by2, t1],
        ] as const
    ).forEach(([x0, y0, [x1, y1]], k) => {
        const sag = (5 + 9 * (1 - wk)) * s + 2 * s * Math.sin(t * 2.1 + k);
        fc.strokeStyle = '#7a6a4c';
        fc.lineWidth = 1.7 * s;
        fc.beginPath();
        fc.moveTo(x0, y0);
        fc.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1);
        fc.stroke();
        fc.strokeStyle = 'rgba(230,215,180,0.5)';
        fc.lineWidth = 0.6 * s;
        fc.beginPath();
        fc.moveTo(x0, y0 - 0.5);
        fc.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag - 0.5, x1, y1 - 0.5);
        fc.stroke();
        fc.fillStyle = '#5a4a32';
        fc.beginPath();
        fc.arc(x0, y0, 2.4 * s, 0, Math.PI * 2);
        fc.fill();
    });
    const tg2 = fc.createLinearGradient(t0[0] - 3 * s, 0, t0[0] + 3 * s, 0);
    tg2.addColorStop(0, '#6a4a28');
    tg2.addColorStop(0.45, '#b08050');
    tg2.addColorStop(1, '#5a3a1c');
    fc.strokeStyle = tg2;
    fc.lineWidth = 4.2 * s;
    fc.beginPath();
    fc.moveTo(t0[0], t0[1]);
    fc.lineTo(t1[0], t1[1]);
    fc.stroke();
};
