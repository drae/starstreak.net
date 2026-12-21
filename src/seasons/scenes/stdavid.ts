// St David's Day: daffodils opening on the star and in the grass (the engine's flowers, shared with spring), a row of
// leeks on the right, and the red dragon of Wales flying past behind the star.
import { drawBlooms, startBlooms } from '../elements/blooms.ts';
import { breeze } from '../elements/breeze.ts';
import { plantDaffodils } from '../elements/daffodils.ts';
import { SPRING_SKY } from '../elements/daysky.ts';
import { SPRING_GRASS } from '../elements/ground.ts';
import { clearStems, drawStems, sortStems } from '../elements/stems.ts';
import { clamp01, easeOutBack } from '../../lib/util.ts';
import { SPRING_FLOWERS } from './spring.ts';
import type { Scene } from '../types.ts';

// The red dragon, cartoon-style and flying left (about 190 px nose to tail at sc 1): a short deep chest, a long
// slim neck that dips so the head flies low and forward, and a whip tail about half its length ending in a fan of
// spikes; flame-shaped spines down the back, a cream banded belly, hind legs stretched back along the tail and
// the front ones tucked; huge wings whose finger bones run on past the membrane as spikes, the membrane scalloped
// deep between them and pinned along the back from shoulder to hip. Swept bone horns, an amber eye, open jaws.
// glide: 0 beating, 1 wings held up in a V. fire: 0 to 1, a puff of flame from the mouth.
// The flame's puffs as pictures made once (outer flame at six ages, two hot cores), drawn with their strength as
// alpha: a hundred and fifty gradients a frame was the dragon's main cost on a phone.
let FLAME: { outer: HTMLCanvasElement[]; core: HTMLCanvasElement[] } | null = null;
const flameSprites = () => {
    const mk = (stops: [number, string][]) => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const g = c.getContext('2d')!,
            gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        stops.forEach(([o, col]) => gr.addColorStop(o, col));
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
        return c;
    };
    const outer = [0, 1, 2, 3, 4, 5].map((i) => {
        const age = i / 5;
        return mk([
            [0, `rgba(255,${Math.round(150 - 80 * age)},30,0.7)`],
            [0.6, `rgba(${Math.round(240 - 60 * age)},${Math.round(70 - 40 * age)},15,0.4)`],
            [1, 'rgba(160,20,10,0)'],
        ]);
    });
    const core = [
        [255, 252, 230],
        [255, 220, 110],
    ].map((c0) =>
        mk([
            [0, `rgba(${c0.join(',')},0.8)`],
            [1, 'rgba(255,160,40,0)'],
        ]),
    );
    return { outer, core };
};
const dragonFly = (
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    ang: number,
    sc: number,
    t: number,
    fire: number,
    glide = 0,
) => {
    const OUT = '#4a0a10',
        DARK = '#3a0c0e',
        k = 0.46 * sc;
    // A tube along points [x, y, width] (Catmull-Rom between them); returns sampled centre, widths and sides
    // (side -1 is the back, +1 the belly, for a tube running head to tail).
    const tube = (pts: number[][]) => {
        const cl: number[][] = [];
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[Math.max(0, i - 1)],
                p1 = pts[i],
                p2 = pts[i + 1],
                p3 = pts[Math.min(pts.length - 1, i + 2)];
            for (let s2 = 0; s2 < 6; s2++) {
                const u = s2 / 6,
                    u2 = u * u,
                    u3 = u2 * u;
                cl.push(
                    [0, 1, 2].map(
                        (d) =>
                            0.5 *
                            (2 * p1[d] +
                                (-p0[d] + p2[d]) * u +
                                (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2 +
                                (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u3),
                    ),
                );
            }
        }
        cl.push(pts[pts.length - 1]);
        const N = cl.length - 1;
        const side = (i: number, sg: number, f = 1) => {
            const a = cl[Math.max(0, i - 1)],
                b = cl[Math.min(N, i + 1)],
                dx = b[0] - a[0],
                dy = b[1] - a[1],
                l = Math.hypot(dx, dy) || 1,
                r = (cl[i][2] / 2) * f;
            return [cl[i][0] - (dy / l) * r * sg, cl[i][1] + (dx / l) * r * sg];
        };
        const path = () => {
            g.beginPath();
            for (let i = 0; i <= N; i++) {
                const q = side(i, 1);
                if (i) g.lineTo(q[0], q[1]);
                else g.moveTo(q[0], q[1]);
            }
            for (let i = N; i >= 0; i--) {
                const q = side(i, -1);
                g.lineTo(q[0], q[1]);
            }
            g.closePath();
        };
        return { cl, N, side, path };
    };
    // Red, rounded: lighter along the top, deeper underneath, outlined.
    const red = (path: () => void, y0: number, y1: number, far?: boolean) => {
        path();
        const gr = g.createLinearGradient(0, y0, 0, y1);
        if (far) {
            gr.addColorStop(0, '#9a2a24');
            gr.addColorStop(1, '#5a1014');
        } else {
            gr.addColorStop(0, '#e2503c');
            gr.addColorStop(0.5, '#c62e2e');
            gr.addColorStop(1, '#861a20');
        }
        g.fillStyle = gr;
        g.fill();
        g.strokeStyle = OUT;
        g.lineWidth = 1.6;
        g.stroke();
    };
    const claws = (fx: number, fy: number, a: number, n: number, far: boolean, len = 12) => {
        for (let c = 0; c < n; c++) {
            const ca = a + (c - (n - 1) / 2) * 0.4;
            g.save();
            g.translate(fx, fy);
            g.rotate(ca);
            g.scale(len / 12, len / 12);
            g.beginPath();
            g.moveTo(0, -2.6);
            g.quadraticCurveTo(9, -3, 12, 4);
            g.quadraticCurveTo(7, 1, 0, 2.6);
            g.closePath();
            g.fillStyle = far ? '#2a0a0a' : DARK;
            g.fill();
            g.restore();
        }
    };
    const mix = (a: number, b: number, f: number) => a + (b - a) * f,
        flap = 1 - glide;
    // The wingbeat: ph runs round once a beat; dn is 0 with the wings right up and 1 at the bottom of the stroke.
    const ph = t * 5.2,
        dn = (1 - Math.cos(ph)) / 2;
    const beat = mix(-0.3 + 2.35 * dn, 0.3 + 0.05 * Math.sin(t * 4), glide);
    const open = mix(0.5 + 0.5 * Math.sin(ph + 0.3), 1, glide);
    // The body rises on each downstroke; in the glide it hardly moves.
    const bob = -9 * Math.sin(ph - 0.6) * flap;
    // The spine, head end to tail tip: the neck flexes against the body's bob in an S, a wave runs back along the
    // tail a beat behind the body and whips its tip, and in the glide the tail swishes slowly instead.
    const BASE = [
        [-140, 24, 14],
        [-126, 12, 14],
        [-112, 1, 16],
        [-98, -6, 20],
        [-84, -10, 34],
        [-64, -11, 50],
        [-42, -7, 52],
        [-20, -3, 40],
        [2, -3, 27],
        [28, -5, 20],
        [60, -8, 14],
        [96, -10, 10],
        [132, -11, 7],
        [166, -12, 4.5],
        [196, -13, 2.6],
        [218, -14, 1],
    ];
    const SP = BASE.map(([a, b, c]) => {
        let dy = bob;
        if (a < -84) {
            const u = (-84 - a) / 56;
            dy = bob * (1 - 0.75 * u) + u * (6 * Math.sin(ph - 1.5) * flap + 4 * Math.sin(t * 1.7));
        }
        if (a > -20) {
            const u = (a + 20) / 238;
            dy =
                bob * (1 - u) +
                Math.sin(ph * 0.75 - 1.2 - u * 5) * (2 + 20 * u * u) * flap +
                Math.sin(t * 2.2 - u * 4) * 9 * u * glide;
        }
        return [a, b + dy, c];
    });
    const legSw = 0.12 * Math.sin(ph - 2) * flap + 0.06 * Math.sin(t * 1.3);
    g.save();
    // Nose up a touch as each downstroke lifts it.
    g.translate(x, y);
    g.rotate(ang + 0.05 * Math.sin(ph - 1.2) * flap);
    g.scale(k, k);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    // A wing, rooted along the back from the shoulder S to the hip H (both on the body, so it never comes away), its
    // arm and fingers laid out flat (u out along the span, v back along the body) and turned about the body's long
    // axis by the beat, seen a little from above: tall at the top of the stroke, flat as it sweeps through level,
    // reaching down under the belly at the bottom. The fingers spread on the downstroke and fold on the way up.
    const wing = (S: number[], H: number[], sc2: number, far: boolean) => {
        const uy = -Math.cos(beat) + (far ? -0.24 : 0.24) * Math.sin(beat),
            ux = -0.32 + 0.12 * dn * flap + 0.2 * (1 - open);
        const P = (u: number, v: number) => [S[0] + (v * 1.45 + u * ux) * sc2, S[1] + u * uy * sc2];
        const fold = 1 - open;
        const a1 = 0.3 + 0.5 * fold,
            a2 = -0.5 + 0.65 * fold;
        const elU = Math.cos(a1) * 44,
            elV = Math.sin(a1) * 44,
            wrU = elU + Math.cos(a2) * 62,
            wrV = elV + Math.sin(a2) * 62;
        // Five fingers: [angle from the forearm, length]; the membrane meets each at 0.72 of its length and the bone
        // runs on beyond as a spike.
        const F = [
            [0, 134],
            [0.6, 124],
            [1.2, 110],
            [1.8, 94],
            [2.4, 76],
        ].map(([fa, L]) => {
            const a = a2 + 0.1 + fa * (0.55 + 0.45 * open) + 0.25 * fold;
            return {
                m: P(wrU + Math.cos(a) * L * 0.72, wrV + Math.sin(a) * L * 0.72),
                tip: P(wrU + Math.cos(a) * L, wrV + Math.sin(a) * L),
            };
        });
        const el = P(elU, elV),
            wr = P(wrU, wrV);
        const memPath = () => {
            g.beginPath();
            g.moveTo(S[0], S[1]);
            g.lineTo(el[0], el[1]);
            g.lineTo(wr[0], wr[1]);
            g.lineTo(F[0].m[0], F[0].m[1]);
            let prev = F[0].m;
            F.slice(1)
                .map((f) => f.m)
                .concat([H])
                .forEach((q, i, arr) => {
                    const mx = (prev[0] + q[0]) / 2,
                        my = (prev[1] + q[1]) / 2,
                        deep = i === arr.length - 1 ? 0.25 : 0.55;
                    g.quadraticCurveTo(mx + (wr[0] - mx) * deep, my + (wr[1] - my) * deep, q[0], q[1]);
                    prev = q;
                });
            g.closePath();
        };
        memPath();
        const mem = g.createRadialGradient(wr[0], wr[1], 6, wr[0], wr[1], 150 * sc2);
        if (far) {
            mem.addColorStop(0, '#8e2a1e');
            mem.addColorStop(1, '#4a0e10');
        } else {
            mem.addColorStop(0, '#f0783e');
            mem.addColorStop(0.5, '#cc3a28');
            mem.addColorStop(1, '#8a1a1a');
        }
        g.fillStyle = mem;
        g.fill();
        g.save();
        g.clip();
        // Dark blotches on the membrane, fixed to it so they move with it, and a shadow as it turns edge-on to us.
        [
            [70, 40, 18],
            [110, 30, 22],
            [130, 70, 20],
            [90, 90, 16],
            [60, 110, 14],
            [150, 110, 15],
            [40, 70, 12],
            [120, 140, 12],
        ].forEach(([u, v, r]) => {
            const [mx, my] = P(wrU * 0.3 + u * 0.75, v),
                rr = r * sc2 * 1.2;
            const sp2 = g.createRadialGradient(mx, my, 0, mx, my, rr);
            sp2.addColorStop(0, 'rgba(70,10,10,0.38)');
            sp2.addColorStop(1, 'rgba(70,10,10,0)');
            g.fillStyle = sp2;
            g.fillRect(mx - rr, my - rr, rr * 2, rr * 2);
        });
        g.fillStyle = `rgba(60,8,10,${0.35 * (1 - Math.min(1, Math.abs(uy) * 1.6))})`;
        g.fillRect(S[0] - 400, S[1] - 400, 800, 800);
        g.restore();
        memPath();
        g.strokeStyle = OUT;
        g.lineWidth = 1.3;
        g.stroke();
        // Bones: arm and forearm thick, the fingers tapering out past the membrane into spikes, a clawed thumb.
        const bone = far ? '#2a0a0a' : '#4a1210';
        g.strokeStyle = bone;
        g.lineCap = 'round';
        g.lineWidth = 6 * sc2;
        g.beginPath();
        g.moveTo(S[0], S[1]);
        g.lineTo(el[0], el[1]);
        g.lineTo(wr[0], wr[1]);
        g.stroke();
        F.forEach((f) => {
            const dx = f.tip[0] - wr[0],
                dy = f.tip[1] - wr[1],
                l = Math.hypot(dx, dy) || 1,
                nx = -dy / l,
                ny = dx / l,
                w0 = 1.8 * sc2;
            g.beginPath();
            g.moveTo(wr[0] + nx * w0, wr[1] + ny * w0);
            g.lineTo(f.tip[0], f.tip[1]);
            g.lineTo(wr[0] - nx * w0, wr[1] - ny * w0);
            g.closePath();
            g.fillStyle = bone;
            g.fill();
        });
        claws(wr[0], wr[1], Math.atan2(wr[1] - el[1], wr[0] - el[0]) - Math.PI * 0.55, 2, far, 10);
    };
    const S = [-62, -26 + bob],
        H = [10, -16 + SP[8][1] - BASE[8][1]];
    // Behind: the far wing (rooted a little higher, on the far side of the back) and the far legs.
    wing([S[0] + 8, S[1] - 5], [H[0] + 8, H[1] - 4], 0.85, true);
    const fLeg = (dx: number, far: boolean) => {
        // Front leg tucked under the chest, claws curled forward.
        const sw = 3 * Math.sin(ph - 1.6 + dx) * flap;
        const L = tube([
            [-60 + dx, 4 + bob, 16],
            [-50 + dx, 20 + bob, 11],
            [-64 + dx, 28 + bob + sw, 8],
        ]);
        red(L.path, 0, 30, far);
        claws(-66 + dx, 28 + bob + sw, Math.PI * 0.8, 3, far, 10);
    };
    const hLeg = (dx: number, far: boolean) => {
        // Hind leg stretched back along the tail: thigh, shin and foot, swinging a beat behind the body.
        const hy = SP[7][1] + 10;
        g.save();
        g.translate(-16 + dx, hy);
        g.rotate(legSw + (far ? 0.06 : 0));
        const L = tube([
            [0, 0, 24],
            [20, 14, 13],
            [46, 16, 8],
            [58, 14, 6],
        ]);
        red(L.path, -8, 20, far);
        claws(60, 14, 0.15, 3, far, 11);
        g.restore();
    };
    fLeg(7, true);
    hLeg(8, true);
    // Body, neck and tail.
    const B = tube(SP);
    red(B.path, -30, 25);
    g.save();
    B.path();
    g.clip();
    [
        [-56, -16, 12],
        [-28, -14, 14],
        [6, -12, 10],
        [44, -12, 8],
        [86, -14, 6],
        [-104, -6, 6],
    ].forEach(([mx, my, r]) => {
        const sp2 = g.createRadialGradient(mx, my + bob, 0, mx, my + bob, r);
        sp2.addColorStop(0, 'rgba(90,10,14,0.4)');
        sp2.addColorStop(1, 'rgba(90,10,14,0)');
        g.fillStyle = sp2;
        g.fillRect(mx - r, my + bob - r, r * 2, r * 2);
    });
    // A sheen along the back.
    g.beginPath();
    for (let i = 8; i < B.N - 14; i++) {
        const q = B.side(i, -1, 0.55);
        if (i > 8) g.lineTo(q[0], q[1]);
        else g.moveTo(q[0], q[1]);
    }
    g.strokeStyle = 'rgba(255,190,150,0.28)';
    g.lineWidth = 4;
    g.stroke();
    // The cream belly, from the throat to the tail, in bands.
    const b0 = 2,
        b1 = B.N - 22;
    g.beginPath();
    for (let i = b0; i <= b1; i++) {
        const q = B.side(i, 1, 1.05);
        if (i > b0) g.lineTo(q[0], q[1]);
        else g.moveTo(q[0], q[1]);
    }
    for (let i = b1; i >= b0; i--) {
        const q = B.side(i, 1, 0.4 + 0.12 * Math.sin((i / B.N) * Math.PI));
        g.lineTo(q[0], q[1]);
    }
    g.closePath();
    const bel = g.createLinearGradient(0, -10, 0, 30);
    bel.addColorStop(0, '#f8e6c0');
    bel.addColorStop(1, '#d6b07c');
    g.fillStyle = bel;
    g.fill();
    g.strokeStyle = 'rgba(120,70,40,0.5)';
    g.lineWidth = 1;
    for (let i = b0 + 2; i < b1; i += 3) {
        const a2 = B.side(i, 1, 0.42),
            b2 = B.side(i, 1, 1.05);
        g.beginPath();
        g.moveTo(a2[0], a2[1]);
        g.lineTo(b2[0], b2[1]);
        g.stroke();
    }
    g.restore();
    B.path();
    g.strokeStyle = OUT;
    g.lineWidth = 1.6;
    g.stroke();
    // Flame-shaped spines down the back, swept towards the tail, tallest over the shoulders.
    for (let i = 4; i < B.N - 4; i += 3) {
        const [px, py] = B.side(i, -1, 0.9),
            a = B.cl[Math.max(0, i - 1)],
            b = B.cl[Math.min(B.N, i + 1)];
        const nrm = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2,
            hh = 5 + B.cl[i][2] * 0.45;
        g.save();
        g.translate(px, py);
        g.rotate(nrm + 0.6);
        g.beginPath();
        g.moveTo(-3.5, 1);
        g.quadraticCurveTo(-1.5, -hh * 0.6, 2.5, -hh);
        g.quadraticCurveTo(1, -hh * 0.45, 3.5, 1);
        g.closePath();
        g.fillStyle = DARK;
        g.fill();
        g.restore();
    }
    // A fan of spikes at the tip of the tail.
    {
        const e = B.cl[B.N],
            f = B.cl[B.N - 4],
            a = Math.atan2(e[1] - f[1], e[0] - f[0]);
        g.save();
        g.translate(e[0], e[1]);
        g.rotate(a);
        [-0.9, -0.45, 0, 0.45, 0.9].forEach((sa, i) => {
            const L = 14 - Math.abs(sa) * 5;
            g.save();
            g.rotate(sa * 0.9 + Math.sin(t * 6 + i) * 0.06);
            g.beginPath();
            g.moveTo(-3, -1.6);
            g.quadraticCurveTo(L * 0.6, -1, L, 0);
            g.quadraticCurveTo(L * 0.6, 1, -3, 1.6);
            g.closePath();
            g.fillStyle = DARK;
            g.fill();
            g.restore();
        });
        g.restore();
    }
    // Head, low and forward at the end of the neck, nodding a little against each beat; its own frame faces left
    // from the neck join. Open jaws, teeth, two swept horns, an amber eye under a heavy brow, and the flame.
    {
        const p0 = SP[0],
            p1 = SP[1],
            na = Math.atan2(p0[1] - p1[1], p0[0] - p1[0]) - Math.PI;
        g.save();
        g.translate(p0[0], p0[1]);
        g.rotate(na * 0.2 + 0.12 + 0.07 * Math.sin(ph + 1) * flap);
        g.scale(1.3, 1.3);
        const jaw = 0.22 + 0.25 * fire + 0.04 * Math.sin(t * 3);
        // Lower jaw and the dark mouth, behind the upper head.
        g.save();
        g.translate(-4, 6);
        g.rotate(-jaw);
        g.beginPath();
        g.moveTo(0, -2);
        g.lineTo(-36, -2);
        g.lineTo(-36, 6);
        g.lineTo(0, 6);
        g.closePath();
        g.fillStyle = '#5a0e14';
        g.fill();
        const J = tube([
            [2, 2, 11],
            [-16, 4, 9],
            [-34, 4, 5],
        ]);
        red(J.path, -2, 8);
        g.fillStyle = '#fff4e0';
        for (let k2 = 0; k2 < 4; k2++) {
            const tx = -32 + k2 * 7;
            g.beginPath();
            g.moveTo(tx, 0);
            g.lineTo(tx + 2, -4.5);
            g.lineTo(tx + 4, 0);
            g.fill();
        }
        g.restore();
        const Hd = tube([
            [6, 0, 18],
            [-8, -3, 23],
            [-24, -2, 17],
            [-38, 1, 10],
            [-46, 3, 6],
        ]);
        red(Hd.path, -14, 10);
        g.fillStyle = '#fff4e0';
        for (let k2 = 0; k2 < 5; k2++) {
            const tx = -44 + k2 * 6.5;
            g.beginPath();
            g.moveTo(tx, 4);
            g.lineTo(tx + 2, 8.5);
            g.lineTo(tx + 4, 4);
            g.fill();
        }
        // Horns, swept back over the neck.
        [
            [-6, -11, 26, -1.2, 1],
            [2, -9, 18, -1.0, 0.8],
        ].forEach(([hx, hy, hl, ha, wd]) => {
            g.save();
            g.translate(hx, hy);
            g.rotate(ha);
            g.beginPath();
            g.moveTo(-3.5 * wd, 0);
            g.quadraticCurveTo(-1, -hl * 0.6, 7, -hl);
            g.quadraticCurveTo(2, -hl * 0.5, 3.5 * wd, 0);
            g.closePath();
            const hg = g.createLinearGradient(-3, 0, 4, 0);
            hg.addColorStop(0, '#f0e2c4');
            hg.addColorStop(1, '#8a7656');
            g.fillStyle = hg;
            g.fill();
            g.strokeStyle = 'rgba(60,30,20,0.6)';
            g.lineWidth = 0.8;
            g.stroke();
            g.restore();
        });
        // Cheek spikes.
        [
            [4, 2, 0.7],
            [6, 6, 1.1],
        ].forEach(([sx2, sy2, a]) => {
            g.save();
            g.translate(sx2, sy2);
            g.rotate(a);
            g.beginPath();
            g.moveTo(-2, 0);
            g.lineTo(8, -2);
            g.lineTo(-2, 3);
            g.fillStyle = DARK;
            g.fill();
            g.restore();
        });
        // Eye and brow.
        g.fillStyle = '#2a0608';
        g.beginPath();
        g.ellipse(-18, -6, 4.4, 3, -0.15, 0, Math.PI * 2);
        g.fill();
        const eye = g.createRadialGradient(-18, -6, 0.2, -18, -6, 3.2);
        eye.addColorStop(0, '#fff3a0');
        eye.addColorStop(0.6, '#ffa020');
        eye.addColorStop(1, '#c04a0a');
        g.fillStyle = eye;
        g.beginPath();
        g.ellipse(-18, -6, 3.2, 2.1, -0.15, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#1a0204';
        g.beginPath();
        g.ellipse(-19.5, -6, 0.9, 1.8, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = OUT;
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(-26, -9);
        g.quadraticCurveTo(-18, -14, -10, -10);
        g.stroke();
        g.fillStyle = '#2a0608';
        g.beginPath();
        g.ellipse(-42, -1, 1.5, 1, -0.3, 0, Math.PI * 2);
        g.fill();
        // Fire from the mouth, following the head: a jet of flame puffs, each born white-hot at the mouth and turning
        // yellow, orange and deep red as it rushes out, spreads and fades; flickering tongues at the lips, sparks
        // flying on ahead, and a glow on the face. Added light, so it burns bright rather than looking like smoke.
        if (fire > 0.01) {
            const len = 200 * Math.min(1, fire * 1.4),
                hsh = (k2: number, m: number) => {
                    const v = Math.sin(k2 * 12.9898 + m * 78.233) * 43758.5453;
                    return v - Math.floor(v);
                };
            g.save();
            g.globalCompositeOperation = 'lighter';
            const glow = g.createRadialGradient(-44, 6, 0, -44, 6, 46);
            glow.addColorStop(0, `rgba(255,170,60,${0.5 * fire})`);
            glow.addColorStop(1, 'rgba(255,90,20,0)');
            g.fillStyle = glow;
            g.beginPath();
            g.arc(-44, 6, 46, 0, Math.PI * 2);
            g.fill();
            // The jet, widening into a cone as it goes: first the deep orange and red of the outer flames, painted, so
            // they stay saturated against the pale sky, then the hot yellow-white cores added on top.
            const puffs = [];
            for (let k2 = 0; k2 < 90; k2++) {
                const age = (t * 2.4 + k2 / 90 + hsh(k2, 1) * 0.02) % 1,
                    d = age * len,
                    sp = (hsh(k2, 2) - 0.5) * 2;
                puffs.push([
                    age,
                    -46 - d,
                    7 + d * 0.16 + sp * age * 62 + Math.sin(t * 19 + k2 * 1.7) * 6 * age,
                    (4 + 34 * age ** 0.75) * (0.55 + 0.45 * fire),
                    fire * (1 - age) ** 1.2,
                ]);
            }
            g.globalCompositeOperation = 'source-over';
            const FL = (FLAME ??= flameSprites());
            puffs
                .slice()
                .sort((a, b) => b[0] - a[0])
                .forEach(([age, fx2, fy2, r, a]) => {
                    if (a <= 0.005) return;
                    g.globalAlpha = Math.min(1, a);
                    g.drawImage(FL.outer[Math.min(5, Math.round(age * 5))], fx2 - r, fy2 - r, r * 2, r * 2);
                });
            g.globalCompositeOperation = 'lighter';
            puffs.forEach(([age, fx2, fy2, r, a]) => {
                if (age > 0.7 || a <= 0.005) return;
                const rc = r * 0.7;
                g.globalAlpha = Math.min(1, a);
                g.drawImage(FL.core[age < 0.2 ? 0 : 1], fx2 - rc, fy2 - rc, rc * 2, rc * 2);
            });
            g.globalAlpha = 1;
            // Tongues of flame licking out of the jaws.
            for (let k2 = 0; k2 < 5; k2++) {
                const fl2 = 0.6 + 0.4 * Math.sin(t * 31 + k2 * 2.3),
                    L2 = (40 + 30 * hsh(k2, 3)) * fl2 * fire,
                    wd = 6 + 4 * hsh(k2, 4),
                    a2 = (hsh(k2, 5) - 0.5) * 0.7;
                g.save();
                g.translate(-44, 6);
                g.rotate(Math.PI + 0.14 + a2 + 0.12 * Math.sin(t * 17 + k2));
                const tg = g.createLinearGradient(0, 0, L2, 0);
                tg.addColorStop(0, `rgba(255,255,235,${0.85 * fire})`);
                tg.addColorStop(0.4, `rgba(255,200,70,${0.6 * fire})`);
                tg.addColorStop(1, 'rgba(255,80,10,0)');
                g.fillStyle = tg;
                g.beginPath();
                g.moveTo(0, -wd / 2);
                g.quadraticCurveTo(L2 * 0.5, -wd * 0.8 + Math.sin(t * 40 + k2) * 2, L2, Math.sin(t * 25 + k2) * 3);
                g.quadraticCurveTo(L2 * 0.5, wd * 0.8, 0, wd / 2);
                g.closePath();
                g.fill();
                g.restore();
            }
            // Sparks.
            for (let k2 = 0; k2 < 18; k2++) {
                const age = (t * 1.5 + k2 / 18) % 1,
                    d = age * len * 1.25,
                    sp = (hsh(k2, 6) - 0.5) * 2;
                const sx2 = -46 - d,
                    sy2 = 7 + d * 0.16 + sp * age * 50 - Math.sin(age * Math.PI) * 10 * hsh(k2, 7);
                g.fillStyle = `rgba(255,${Math.round(230 - 120 * age)},120,${fire * (1 - age)})`;
                g.beginPath();
                g.arc(sx2, sy2, 1.6 * (1 - age * 0.5), 0, Math.PI * 2);
                g.fill();
            }
            g.restore();
        }
        g.restore();
    }
    // Near legs, then the near wing.
    fLeg(0, false);
    hLeg(0, false);
    wing(S, H, 1, false);
    g.restore();
};
// Its flight across, f 0 to 1: a few strong beats as it climbs in from the right, then a glide with the wings held
// up as it swoops over the top point and, clear of it, breathes fire over the left arm, then beating again as it
// climbs away to the left.
const dragonPath = (f: number, w: number, H0: number) => {
    const sm = (a: number, b: number, v: number) => {
        const q = clamp01((v - a) / (b - a));
        return q * q * (3 - 2 * q);
    };
    const X = (v: number) => w + 280 - (w + 560) * (v - 0.05 * Math.sin(Math.PI * 2 * v));
    const Yf = (v: number) => H0 * 0.31 - H0 * 0.16 * v + H0 * 0.07 * Math.exp(-(((v - 0.55) / 0.15) ** 2));
    const dx = X(f + 0.005) - X(f - 0.005),
        dy = Yf(f + 0.005) - Yf(f - 0.005);
    return {
        x: X(f),
        y: Yf(f),
        ang: -Math.atan2(dy, -dx) * 0.8,
        glide: sm(0.34, 0.42, f) * (1 - sm(0.76, 0.84, f)),
        fire: f > 0.44 && f < 0.78 ? Math.min(1, 1.8 * Math.sin((Math.PI * (f - 0.44)) / 0.34)) : 0,
    };
};
// A leek standing in the grass at (x, y), about 150 px tall at scale 1: roots, a white shaft greening upwards and
// dark leaves folding out from the top.
const leek = (g: CanvasRenderingContext2D, x: number, y: number, k: number, lean: number, t: number, i: number) => {
    if (k <= 0.01) return;
    g.save();
    g.translate(x, y);
    g.rotate(lean);
    g.scale(k, k);
    g.strokeStyle = '#d9cfb0';
    g.lineWidth = 1;
    for (let r = 0; r < 6; r++) {
        g.beginPath();
        g.moveTo(-3 + r * 1.2, 0);
        g.quadraticCurveTo(-6 + r * 2.4, 6, -9 + r * 3.6, 9);
        g.stroke();
    }
    const sh = g.createLinearGradient(0, 0, 0, -80);
    sh.addColorStop(0, '#f4f1e6');
    sh.addColorStop(0.55, '#e8eed2');
    sh.addColorStop(1, '#8fbf5a');
    g.fillStyle = sh;
    g.beginPath();
    g.moveTo(-7, 0);
    g.quadraticCurveTo(-8, -40, -6, -80);
    g.lineTo(6, -80);
    g.quadraticCurveTo(8, -40, 7, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(120,130,90,0.35)';
    g.lineWidth = 0.8;
    for (let l = 0; l < 3; l++) {
        g.beginPath();
        g.moveTo(-3 + l * 3, -4);
        g.lineTo(-2.5 + l * 2.5, -76);
        g.stroke();
    }
    (
        [
            [-1, -0.55, 70, '#3f7a3a'],
            [1, 0.5, 76, '#4c8a3e'],
            [-1, -0.2, 84, '#5a9a45'],
            [1, 0.15, 64, '#36702f'],
        ] as const
    ).forEach(([side, a, L, col], j) => {
        const sway = Math.sin(t * 1.4 + i + j) * 0.04;
        g.save();
        g.translate(0, -78);
        g.rotate(a + sway);
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(-5, 0);
        g.quadraticCurveTo(-6 + side * 4, -L * 0.6, side * 10, -L);
        g.quadraticCurveTo(4 + side * 6, -L * 0.55, 5, 0);
        g.closePath();
        g.fill();
        g.restore();
    });
    g.restore();
};

export const stdavid: Scene = {
    id: 'stdavid',
    label: "St David's Day",
    kind: 'occasion',
    tint: ['#3fbf8f', 0.18],
    turf: SPRING_GRASS,
    daySky: SPRING_SKY,
    events: [{ id: 'dragon', label: 'dragon', dur: 11.5 }],
    when: 'On the site: 1 March',
    alt: 'Daffodils opening on the star above a patch of grass with a clump of daffodils and a row of leeks, and a red Welsh dragon flying past behind it',
    shows: (d) => d.getMonth() === 2 && d.getDate() === 1,
    // Daffodils on the star.
    blooms: SPRING_FLOWERS.filter((f) => f[0] === 'daffodil'),

    behindEvents({ bc, ev, t, w, H0 }) {
        if (ev && ev.name === 'dragon') {
            // The red dragon of Wales flies past behind the star, beating, gliding and swooping, with a puff of flame.
            // (Right to left, facing the way it faces on the flag.)
            const P = dragonPath((t - ev.start) / ev.dur, w, H0);
            dragonFly(bc, P.x, P.y, P.ang, 1, t, P.fire, P.glide);
        }
    },

    ground({ fc, X, Y, s, t }) {
        // A row of leeks standing in the grass on the right.
        (
            [
                [600, 868, 1.0, -0.06],
                [640, 880, 1.15, 0.05],
                [682, 864, 0.95, -0.02],
                [722, 878, 1.1, 0.08],
            ] as const
        ).forEach(([x, y, size, lean], i) =>
            leek(
                fc,
                X(x),
                Y(y),
                s * size * easeOutBack(clamp01((t - 0.8 - i * 0.25) / 0.7)),
                lean + Math.sin(t * 1.3 + i) * 0.02 * (0.5 + breeze(t, X(x))),
                t,
                i,
            ),
        );
    },

    reset(world) {
        clearStems(world);
        // (A bigger clump than spring's, and no crocuses.)
        plantDaffodils(world, 12, 0.04);
        sortStems(world);
        startBlooms(world);
    },
    onStar(world) {
        drawStems(world);
        drawBlooms(world);
    },
};
