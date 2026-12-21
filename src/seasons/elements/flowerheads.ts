// The flowers' heads, as they look on a stem (side on or from above), and the thistle and shamrock.
import { rand, tone } from '../../lib/util.ts';

export type FlowerKind =
    | 'poppy'
    | 'daisy'
    | 'cornflower'
    | 'echinacea'
    | 'rudbeckia'
    | 'rose'
    | 'thistle'
    | 'clock'
    | 'bronze'
    | 'seedhead'
    | 'aster'
    | 'plume'
    | 'daffodil'
    | 'crocus';

/** A flower's head: its kind, how it is turned, its own phase, and its colours where the kind comes in several. */
export interface Head {
    kind: FlowerKind;
    spin: number;
    ph?: number;
    col?: string;
    mid?: string;
    /** A true red rose: [petal, deeper]. */
    red?: readonly string[];
    /** A bronze flower still with all its petals. */
    fresh?: boolean;
    /** How much of a dandelion clock's seeds are left (1: all). */
    left?: number;
}

// How big each kind's head is, from and to.
const SIZE: Record<FlowerKind, [number, number]> = {
    poppy: [21, 26],
    daisy: [19, 23],
    cornflower: [16, 19],
    echinacea: [22, 26],
    rudbeckia: [20, 24],
    rose: [27, 31],
    thistle: [26, 30],
    clock: [24, 28],
    bronze: [19, 22],
    seedhead: [17, 20],
    aster: [13, 16],
    plume: [20, 24],
    daffodil: [34, 40],
    crocus: [26, 30],
};
/** A size for a head of this kind. */
export const sizeOf = (kind: FlowerKind) => rand(...SIZE[kind]);

// A thistle, upright at the origin, about 26 tall at k 1: a spiny green cup scaled like a pine cone, a fanned
// purple tuft that grows as it opens (o), and, if leaves, two jagged spiny leaves either side of its foot.
export const thistleHead = (
    g: CanvasRenderingContext2D,
    o: number,
    k: number,
    col: string,
    mid: string,
    leaves: boolean,
) => {
    g.save();
    g.scale(k, k);
    g.lineCap = 'round';
    if (leaves) {
        // Side-on like the head, as on the Scottish emblem: a short stem below the cup, and two spiny leaves
        // sweeping up and out from it, toothed along both edges.
        g.strokeStyle = '#3f6a2e';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(0.6, 6, 0, 11.5);
        g.stroke();
        [
            [-1, 9],
            [1, 6],
        ].forEach(([sd, y0]) => {
            const L = 15,
                up = 0.55,
                pts: [x: number, y: number, wd: number, tooth: number][] = [];
            for (let i = 0; i <= 8; i++) {
                const u = i / 8,
                    cx2 = sd * L * u,
                    cy2 = y0 - L * up * u * (1.3 - 0.3 * u),
                    wd = 3.2 * Math.sin(Math.PI * Math.min(1, u * 1.15)) + 0.2;
                pts.push([cx2, cy2, wd, i % 2]);
            }
            g.beginPath();
            pts.forEach(([x2, y2, wd, tooth], i) => {
                const ny2 = -wd - (tooth ? 1.8 : 0);
                if (i) g.lineTo(x2 + sd * (tooth ? 1 : 0), y2 + ny2);
                else g.moveTo(x2, y2 + ny2);
            });
            for (let i = pts.length - 1; i >= 0; i--) {
                const [x2, y2, wd, tooth] = pts[i];
                g.lineTo(x2 + sd * (tooth ? 0 : 1), y2 + wd + (tooth ? 0 : 1.6));
            }
            g.closePath();
            const lg = g.createLinearGradient(0, y0 - 8, 0, y0 + 4);
            lg.addColorStop(0, '#6a9a48');
            lg.addColorStop(1, '#3a6428');
            g.fillStyle = lg;
            g.fill();
            g.strokeStyle = '#2f5222';
            g.lineWidth = 0.6;
            g.stroke();
            g.strokeStyle = 'rgba(210,230,180,0.6)';
            g.lineWidth = 0.5;
            g.beginPath();
            pts.forEach(([x2, y2], i) => (i ? g.lineTo(x2, y2) : g.moveTo(x2, y2)));
            g.stroke();
        });
    }
    // The tuft: a layer of deeper strands behind, then strands fanned up and out, deeper at the base and paler at
    // the tips, lit from the left (lighter there, deeper on the right).
    const sh = tone;
    const n = 22;
    for (let i = 0; i < n; i++) {
        const a = -0.7 + (1.4 * (i + 0.5)) / n,
            L = (8 + 3 * Math.sin(i * 2.1) ** 2) * Math.max(0.15, o);
        g.strokeStyle = sh(mid, -0.25);
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(Math.sin(a) * 2, -10);
        g.lineTo(Math.sin(a) * (2 + L), -10 - Math.cos(a) * L);
        g.stroke();
    }
    for (let pass = 0; pass < 2; pass++)
        for (let i = 0; i < n; i++) {
            const a = -0.85 + (1.7 * i) / (n - 1),
                L = (10 + 4 * Math.sin(i * 1.7) ** 2) * Math.max(0.15, o);
            const r0 = pass ? 0.35 : 0,
                r1 = pass ? 1 : 0.6,
                lit = -a / 0.85;
            g.strokeStyle = pass
                ? i % 4 === 1
                    ? '#e8c4f6'
                    : sh(col, lit > 0 ? 0.3 * lit : 0.3 * lit)
                : sh(mid, 0.15 * lit);
            g.lineWidth = pass ? 1.15 : 1.7;
            g.beginPath();
            g.moveTo(Math.sin(a) * (3 + L * r0), -10 - Math.cos(a) * L * r0);
            g.lineTo(Math.sin(a) * (3 + L * r1), -10 - Math.cos(a) * L * r1);
            g.stroke();
        }
    const bg2 = g.createLinearGradient(-6.4, 0, 6.4, 0);
    bg2.addColorStop(0, sh(mid, 0.25));
    bg2.addColorStop(1, sh(mid, -0.35));
    g.fillStyle = bg2;
    g.beginPath();
    g.ellipse(0, -10, 6.4, 2, 0, 0, Math.PI * 2);
    g.fill();
    // The spiny cup, rounded: lit from the upper left, deeper underneath, shadowed just under the tuft.
    const cg = g.createRadialGradient(-2.4, -7.5, 0.5, 0, -4.5, 8);
    cg.addColorStop(0, '#b4d48a');
    cg.addColorStop(0.45, '#6f9a4a');
    cg.addColorStop(1, '#2c5020');
    g.fillStyle = cg;
    g.beginPath();
    g.ellipse(0, -4.5, 6.5, 6.2, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.beginPath();
    g.ellipse(0, -4.5, 6.5, 6.2, 0, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = 'rgba(25,45,15,0.35)';
    g.beginPath();
    g.ellipse(0, -10.2, 7, 2.4, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(40,70,25,0.75)';
    g.lineWidth = 0.6;
    for (let r = 0; r < 3; r++)
        for (let c = 0; c < 4; c++) {
            const x0 = -4.5 + c * 3 + (r % 2) * 1.5,
                y0 = -8 + r * 3.2;
            g.beginPath();
            g.moveTo(x0 - 1.4, y0);
            g.lineTo(x0, y0 + 1.6);
            g.lineTo(x0 + 1.4, y0);
            g.stroke();
        }
    g.strokeStyle = '#d6e4b4';
    g.lineWidth = 0.7;
    [-2.4, -1.7, -1, 1, 1.7, 2.4].forEach((a) => {
        g.beginPath();
        g.moveTo(Math.sin(a) * 6, -4.5 + Math.cos(a) * 5.5);
        g.lineTo(Math.sin(a) * 9, -4.5 + Math.cos(a) * 8.5);
        g.stroke();
    });
    g.restore();
};

// A shamrock's three heart-shaped leaflets, in g's current transform, each shaded deeper at its base, with a pale
// midrib. ground: one in the grass (smaller, and no dark halo, which is there to lift it off the paint).
export const cloverLeaves = (g: CanvasRenderingContext2D, col: string, mid: string, ground: boolean, L: number) => {
    [0, 2.1, -2.1].forEach((a) => {
        g.save();
        g.rotate(a);
        const gr = g.createLinearGradient(0, 0, 0, -L);
        gr.addColorStop(0, mid);
        gr.addColorStop(0.7, col);
        gr.addColorStop(1, col);
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(-L * 0.2, -L * 0.3, -L * 0.8, -L * 0.5, -L * 0.45, -L * 0.95);
        g.bezierCurveTo(-L * 0.25, -L * 1.12, -L * 0.02, -L * 1.02, 0, -L * 0.8);
        g.bezierCurveTo(L * 0.02, -L * 1.02, L * 0.25, -L * 1.12, L * 0.45, -L * 0.95);
        g.bezierCurveTo(L * 0.8, -L * 0.5, L * 0.2, -L * 0.3, 0, 0);
        // A soft dark halo and a pale rim, so they stand out on the paint.
        // (A soft dark outline under the leaf, not a blurred shadow: much cheaper, especially on a phone.)
        if (!ground) {
            g.strokeStyle = 'rgba(10,40,20,0.22)';
            g.lineWidth = 3.2;
            g.stroke();
            g.strokeStyle = 'rgba(10,40,20,0.3)';
            g.lineWidth = 1.8;
            g.stroke();
        }
        g.fill();
        g.strokeStyle = 'rgba(240,255,230,0.85)';
        g.lineWidth = ground ? 0.6 : 0.9;
        g.stroke();
        g.strokeStyle = 'rgba(220,250,210,0.6)';
        g.lineWidth = 0.7;
        g.beginPath();
        g.moveTo(0, -L * 0.08);
        g.lineTo(0, -L * 0.72);
        g.stroke();
        g.restore();
    });
};
// Once open a shamrock's leaflets only sway, so they are drawn once, at the size they show on screen, into a picture
// used from then on (three gradients and a dozen strokes for each of some twenty shamrocks, every frame, slowed
// St Patrick's to a crawl on phones).
const cloverCache = new Map<string, { c: HTMLCanvasElement; o: number; d: number }>();
export const cloverHead = (g: CanvasRenderingContext2D, col: string, mid: string, ground: boolean, L: number) => {
    const m = g.getTransform(),
        sb = Math.max(0.5, Math.round(Math.hypot(m.a, m.b) * 4) / 4);
    const key = `${col}|${mid}|${ground}|${L}|${sb}`;
    let e = cloverCache.get(key);
    if (!e) {
        if (cloverCache.size > 100) cloverCache.clear();
        const R = Math.ceil((L * 1.2 + 3) * sb),
            c = document.createElement('canvas');
        c.width = c.height = R * 2;
        const cg = c.getContext('2d')!;
        cg.setTransform(sb, 0, 0, sb, R, R);
        cloverLeaves(cg, col, mid, ground, L);
        e = { c, o: -R / sb, d: (R * 2) / sb };
        cloverCache.set(key, e);
    }
    g.drawImage(e.c, e.o, e.o, e.d, e.d);
};

// A picture of a head, and where it goes.
interface Picture {
    c: HTMLCanvasElement;
    ox: number;
    oy: number;
    w2: number;
    h2: number;
}

const drawHeadLive = (st: Head, o: number, sz: number, g: CanvasRenderingContext2D) => {
    const ph = st.ph ?? 0;
    if (st.kind === 'daffodil') {
        // Nodding to one side: six petals seen at an angle, and the trumpet pointing out of them.
        const side = st.spin > Math.PI ? 1 : -1,
            R = sz * 0.52 * o,
            w = sz * 0.15 * o,
            T = sz * 0.4 * o;
        g.save();
        g.rotate(side * 1.2);
        g.strokeStyle = '#5e8a34';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -sz * 0.14);
        g.stroke();
        g.translate(0, -sz * 0.16);
        for (let i = 0; i < 6; i++) {
            g.save();
            g.scale(1, 0.5);
            g.rotate(st.spin + (i / 6) * Math.PI * 2);
            g.beginPath();
            g.ellipse(0, -R * 0.5, R * 0.24, R * 0.52, 0, 0, Math.PI * 2);
            g.fillStyle = st.col!;
            g.fill();
            g.strokeStyle = 'rgba(170,130,20,0.35)';
            g.lineWidth = 0.6;
            g.stroke();
            g.restore();
        }
        g.fillStyle = st.mid!;
        g.beginPath();
        g.moveTo(-w, 0);
        g.lineTo(w, 0);
        g.lineTo(w * 1.3, -T);
        g.lineTo(-w * 1.3, -T);
        g.closePath();
        g.fill();
        g.beginPath();
        for (let i = 0; i <= 20; i++) {
            const a = (i / 20) * Math.PI * 2,
                r = 1 + 0.12 * Math.sin(i * Math.PI);
            g.lineTo(Math.cos(a) * w * 1.45 * r, -T + Math.sin(a) * w * 0.5 * r);
        }
        g.fill();
        g.strokeStyle = 'rgba(150,80,0,0.5)';
        g.lineWidth = 0.7;
        g.stroke();
        g.fillStyle = 'rgba(150,80,0,0.45)';
        g.beginPath();
        g.ellipse(0, -T, w * 0.9, w * 0.28, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
    } else if (st.kind === 'crocus') {
        // An upright goblet of pointed petals that splay a little as it opens, the orange stigma showing.
        const h = sz * 0.72,
            sp = 0.12 + 0.3 * o;
        [
            [-sp, 0.85],
            [sp, 0.85],
            [0, 1],
        ].forEach(([a, k]) => {
            g.save();
            g.rotate(a);
            g.beginPath();
            g.moveTo(0, 0);
            g.bezierCurveTo(sz * 0.2 * k, -h * 0.25, sz * 0.18 * k, -h * 0.8, 0, -h * k);
            g.bezierCurveTo(-sz * 0.18 * k, -h * 0.8, -sz * 0.2 * k, -h * 0.25, 0, 0);
            g.fillStyle = st.col!;
            g.fill();
            if (a === 0) {
                g.fillStyle = 'rgba(255,255,255,0.15)';
                g.fill();
            }
            g.strokeStyle = 'rgba(60,20,90,0.35)';
            g.lineWidth = 0.6;
            g.stroke();
            g.beginPath();
            g.moveTo(0, -h * 0.1);
            g.lineTo(0, -h * 0.55 * k);
            g.stroke();
            g.restore();
        });
        if (o > 0.4) {
            g.strokeStyle = '#f08a1a';
            g.lineWidth = 1.2;
            g.lineCap = 'round';
            [-0.3, 0, 0.3].forEach((a) => {
                g.beginPath();
                g.moveTo(0, -h * 0.45);
                g.lineTo(Math.sin(a) * sz * 0.12, -h * 0.45 - Math.cos(a) * sz * 0.16 * o);
                g.stroke();
            });
        }
    } else if (st.kind === 'poppy') {
        // Four papery petals cupped round a dark centre, each with a black blotch at its base.
        for (let i = 0; i < 4; i++) {
            g.save();
            g.rotate(st.spin + (i * Math.PI) / 2 + (i % 2) * 0.12);
            const pr = sz * 0.62 * o,
                gr = g.createRadialGradient(0, 0, 0, 0, -sz * 0.4 * o, pr * 1.3);
            gr.addColorStop(0, '#1d0d0c');
            gr.addColorStop(0.22, '#8f0f12');
            gr.addColorStop(0.6, '#d8261c');
            gr.addColorStop(1, '#ee4a32');
            g.fillStyle = gr;
            g.globalAlpha = 0.93;
            g.beginPath();
            g.moveTo(0, 0);
            g.bezierCurveTo(-pr * 1.1, -pr * 0.2, -pr * 0.95, -pr * 1.55, -pr * 0.1, -pr * 1.45);
            g.quadraticCurveTo(pr * 0.15, -pr * 1.6, pr * 0.35, -pr * 1.42);
            g.bezierCurveTo(pr * 1.1, -pr * 1.3, pr * 1.05, -pr * 0.15, 0, 0);
            g.fill();
            g.globalAlpha = 1;
            g.strokeStyle = 'rgba(110,10,10,0.35)';
            g.lineWidth = 0.6;
            g.stroke();
            g.restore();
        }
        g.fillStyle = '#2d3a22';
        g.beginPath();
        g.arc(0, 0, sz * 0.17 * o, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#16120e';
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            g.beginPath();
            g.arc(Math.cos(a) * sz * 0.24 * o, Math.sin(a) * sz * 0.24 * o, 0.9, 0, Math.PI * 2);
            g.fill();
        }
    } else if (st.kind === 'clock') {
        // A dandelion clock: a globe of fine white seeds on stalks round a small centre, thinning as the wind takes
        // them (st.left is how many are left).
        const n = 46,
            left = st.left === undefined ? 1 : st.left,
            R = sz * 0.44 * o;
        g.lineWidth = 0.5;
        for (let i = 0; i < n; i++) {
            if (((i * 29) % n) / n >= left) continue;
            const a = (i / n) * Math.PI * 2 + st.spin,
                rr = R * (0.85 + 0.15 * Math.sin(i * 2.3)),
                ex = Math.cos(a) * rr,
                ey = Math.sin(a) * rr;
            g.strokeStyle = 'rgba(245,242,230,0.55)';
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(ex * 0.82, ey * 0.82);
            g.stroke();
            g.fillStyle = 'rgba(255,253,245,0.75)';
            g.beginPath();
            g.arc(ex, ey, sz * 0.065, 0, Math.PI * 2);
            g.fill();
        }
        g.fillStyle = '#b8a670';
        g.beginPath();
        g.arc(0, 0, sz * 0.07, 0, Math.PI * 2);
        g.fill();
    } else if (st.kind === 'thistle') {
        // A tall thistle's head, upright on its stem, swelling out of the bud as it opens rather than appearing whole.
        g.save();
        g.globalAlpha *= Math.min(1, o * 3);
        thistleHead(g, o, (sz / 24) * (0.4 + 0.6 * o), st.col || '#a764cc', st.mid || '#5e2d82', false);
        g.restore();
    } else if (st.kind === 'daisy') {
        // Ox-eye daisy: a ring of thin white petals and a domed yellow middle.
        const n = 18;
        for (let i = 0; i < n; i++) {
            g.save();
            g.rotate(st.spin + (i / n) * Math.PI * 2);
            g.fillStyle = i % 2 ? '#fbfbf6' : '#f1f1ea';
            g.strokeStyle = 'rgba(140,140,125,0.45)';
            g.lineWidth = 0.5;
            g.beginPath();
            g.ellipse(0, -sz * 0.52 * o, sz * 0.1 * Math.max(0.4, o), sz * 0.36 * o, 0, 0, Math.PI * 2);
            g.fill();
            g.stroke();
            g.restore();
        }
        const gr = g.createRadialGradient(-sz * 0.06, -sz * 0.06, 0, 0, 0, sz * 0.24);
        gr.addColorStop(0, '#ffd84a');
        gr.addColorStop(0.7, '#e7a914');
        gr.addColorStop(1, '#b97f0c');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, sz * 0.24 * Math.max(0.5, o), 0, Math.PI * 2);
        g.fill();
    } else if (st.kind === 'seedhead') {
        // A spent coneflower: the cone gone dark and a few dry petals hanging off it.
        [2.7, 3.2, 3.7, 2.3].forEach((a, i) => {
            g.save();
            g.rotate(a + Math.sin(ph + i) * 0.15);
            g.fillStyle = i % 2 ? '#8a6a3a' : '#7a5a30';
            g.beginPath();
            g.ellipse(0, -sz * 0.42, sz * 0.06, sz * 0.26, 0.1, 0, Math.PI * 2);
            g.fill();
            g.restore();
        });
        const cg = g.createRadialGradient(-sz * 0.07, -sz * 0.1, 0, 0, 0, sz * 0.26);
        cg.addColorStop(0, '#7a5530');
        cg.addColorStop(1, '#2e1d0e');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(0, 0, sz * 0.26, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(160,120,70,0.7)';
        for (let i = 0; i < 22; i++) {
            const a = i * 2.39996,
                r = sz * 0.23 * Math.sqrt((i + 0.5) / 22);
            g.beginPath();
            g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.6, 0, Math.PI * 2);
            g.fill();
        }
    } else if (st.kind === 'bronze') {
        // A rudbeckia going over: bronze and rust petals, a few already gone, round a dark cone.
        const n = 13;
        for (let i = 0; i < n; i++) {
            if (!st.fresh && (i * 7 + Math.round(ph * 3)) % 5 === 0) continue;
            const a = (i / n) * Math.PI * 2 + st.spin,
                down = Math.max(0, -Math.cos(a));
            g.save();
            g.rotate(a);
            const len = sz * (0.42 + 0.14 * down),
                r0 = sz * 0.17;
            const gr = g.createLinearGradient(0, -r0, 0, -r0 - len);
            gr.addColorStop(0, '#8a3a12');
            gr.addColorStop(0.4, '#c0662a');
            gr.addColorStop(1, '#e0a040');
            g.fillStyle = gr;
            g.beginPath();
            g.ellipse(0, -r0 - len / 2, sz * 0.11, len / 2, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
        }
        const cg = g.createRadialGradient(-sz * 0.06, -sz * 0.08, 0, 0, 0, sz * 0.22);
        cg.addColorStop(0, '#5a3418');
        cg.addColorStop(1, '#1e1008');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(0, 0, sz * 0.22, 0, Math.PI * 2);
        g.fill();
    } else if (st.kind === 'aster') {
        // Michaelmas daisy: the last flowers of the year, lilac with a gold eye.
        const n = 22;
        for (let i = 0; i < n; i++) {
            g.save();
            g.rotate(st.spin + (i / n) * Math.PI * 2);
            g.fillStyle = i % 2 ? '#b8a2e6' : '#a28ad6';
            g.beginPath();
            g.ellipse(0, -sz * 0.48, sz * 0.06, sz * 0.3, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
        }
        g.fillStyle = '#e4b02a';
        g.beginPath();
        g.arc(0, 0, sz * 0.18, 0, Math.PI * 2);
        g.fill();
    } else if (st.kind === 'plume') {
        // A grass gone to seed: a soft buff plume nodding at the top.
        for (let j = 0; j < 11; j++) {
            g.fillStyle = j % 2 ? 'rgba(226,206,160,0.9)' : 'rgba(205,182,130,0.9)';
            g.beginPath();
            g.ellipse(
                Math.sin(j * 1.7) * sz * 0.05 + (j % 2 ? 1 : -1) * sz * 0.05,
                -j * sz * 0.085,
                sz * 0.07,
                sz * 0.13,
                j % 2 ? 0.4 : -0.4,
                0,
                Math.PI * 2,
            );
            g.fill();
        }
    } else if (st.kind === 'echinacea') {
        // Coneflower: narrow mauve-pink petals that droop, round a raised spiky orange-brown cone.
        const n = 14;
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + st.spin * 0.2,
                down = Math.max(0, -Math.cos(a));
            g.save();
            g.rotate(a);
            const len = sz * (0.5 + 0.22 * down) * o,
                r0 = sz * 0.18;
            const gr = g.createLinearGradient(0, -r0, 0, -r0 - len);
            gr.addColorStop(0, '#9c3d84');
            gr.addColorStop(0.5, '#d074b4');
            gr.addColorStop(1, '#eba0d0');
            g.fillStyle = gr;
            g.beginPath();
            g.moveTo(-sz * 0.05, -r0);
            g.quadraticCurveTo(-sz * 0.12, -r0 - len * 0.6, -sz * 0.03, -r0 - len);
            g.lineTo(0, -r0 - len * 0.94);
            g.lineTo(sz * 0.03, -r0 - len);
            g.quadraticCurveTo(sz * 0.12, -r0 - len * 0.6, sz * 0.05, -r0);
            g.closePath();
            g.fill();
            g.restore();
        }
        const cr = sz * 0.27 * Math.max(0.5, o),
            cg = g.createRadialGradient(-cr * 0.3, -cr * 0.45, 0, 0, -cr * 0.1, cr);
        cg.addColorStop(0, '#f0a040');
        cg.addColorStop(0.55, '#c0601c');
        cg.addColorStop(1, '#6a300e');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(0, -cr * 0.12, cr, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,190,90,0.85)';
        for (let i = 0; i < 26; i++) {
            const a = i * 2.39996,
                r = cr * 0.92 * Math.sqrt((i + 0.5) / 26);
            g.beginPath();
            g.arc(Math.cos(a) * r, Math.sin(a) * r - cr * 0.12, 0.7, 0, Math.PI * 2);
            g.fill();
        }
    } else if (st.kind === 'rudbeckia') {
        // Black-eyed Susan: golden petals, darker at the base, round a near-black dome.
        const n = 13;
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + st.spin,
                down = Math.max(0, -Math.cos(a));
            g.save();
            g.rotate(a);
            const len = sz * (0.44 + 0.1 * down) * o,
                r0 = sz * 0.17,
                wd = sz * 0.13 * Math.max(0.4, o);
            const gr = g.createLinearGradient(0, -r0, 0, -r0 - len);
            gr.addColorStop(0, '#c86f08');
            gr.addColorStop(0.35, '#f0a514');
            gr.addColorStop(1, '#fcc93a');
            g.fillStyle = gr;
            g.beginPath();
            g.ellipse(0, -r0 - len / 2, wd, len / 2, 0, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = 'rgba(170,95,5,0.35)';
            g.lineWidth = 0.5;
            g.beginPath();
            g.moveTo(0, -r0);
            g.lineTo(0, -r0 - len * 0.85);
            g.stroke();
            g.restore();
        }
        const cr = sz * 0.22 * Math.max(0.5, o),
            cg = g.createRadialGradient(-cr * 0.35, -cr * 0.4, 0, 0, 0, cr);
        cg.addColorStop(0, '#6e4220');
        cg.addColorStop(0.6, '#3a2010');
        cg.addColorStop(1, '#1c0f06');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(0, 0, cr, 0, Math.PI * 2);
        g.fill();
    } else if (st.kind === 'rose') {
        // A garden rose seen from above: an outer ring of broad petals, a tighter inner ring and a curled heart.
        const ring = (n: number, dist: number, rx: number, ry: number, c0: string, c1: string, off: number) => {
            for (let i = 0; i < n; i++) {
                g.save();
                g.rotate(st.spin + off + (i / n) * Math.PI * 2);
                const gr = g.createRadialGradient(0, 0, 0, 0, -dist, rx * 1.4);
                gr.addColorStop(0, c0);
                gr.addColorStop(1, c1);
                g.fillStyle = gr;
                g.beginPath();
                g.ellipse(0, -dist, rx, ry, 0, 0, Math.PI * 2);
                g.fill();
                g.strokeStyle = 'rgba(255,200,215,0.55)';
                g.lineWidth = 0.7;
                g.beginPath();
                g.ellipse(0, -dist, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.9);
                g.stroke();
                g.restore();
            }
        };
        // (St George's roses are a true red: st.red is [petal, deeper].)
        const R = st.red
            ? [
                  [st.red[1], st.red[0]],
                  [st.red[1], st.red[0]],
                  ['#5a0610', st.red[0]],
                  ['#40040a', st.red[1]],
              ]
            : [
                  ['#7e1030', '#d8456a'],
                  ['#6e0d2a', '#c4345a'],
                  ['#600a24', '#b02a50'],
                  ['#4e0619', '#9a1f44'],
              ];
        ring(5, sz * 0.36 * o, sz * 0.36 * o, sz * 0.3 * o, R[0][0], R[0][1], 0);
        ring(5, sz * 0.25 * o, sz * 0.27 * o, sz * 0.22 * o, R[1][0], R[1][1], 0.63);
        ring(4, sz * 0.14 * o, sz * 0.19 * o, sz * 0.15 * o, R[2][0], R[2][1], 0.3);
        const cr = sz * 0.13 * Math.max(0.4, o);
        const cg = g.createRadialGradient(0, 0, 0, 0, 0, cr);
        cg.addColorStop(0, R[3][0]);
        cg.addColorStop(1, R[3][1]);
        g.fillStyle = cg;
        g.beginPath();
        g.arc(0, 0, cr, 0, Math.PI * 2);
        g.fill();
        // The tight curl at the heart.
        g.strokeStyle = 'rgba(240,140,170,0.7)';
        g.lineWidth = 0.8;
        g.beginPath();
        for (let a = 0; a < Math.PI * 5; a += 0.2) {
            const r = cr * (1 - a / (Math.PI * 5));
            g.lineTo(Math.cos(a + st.spin) * r, Math.sin(a + st.spin) * r);
        }
        g.stroke();
    } else {
        // Cornflower: ragged blue florets with toothed ends round a dark middle.
        const n = 10;
        for (let i = 0; i < n; i++) {
            g.save();
            g.rotate(st.spin + (i / n) * Math.PI * 2 + (i % 2) * 0.1);
            const r0 = sz * 0.15,
                r1 = sz * (0.72 + (i % 3) * 0.06) * o,
                wd = sz * 0.2 * o;
            const gr = g.createLinearGradient(0, -r0, 0, -r1);
            gr.addColorStop(0, '#24398f');
            gr.addColorStop(1, '#5b8cf0');
            g.fillStyle = gr;
            g.beginPath();
            g.moveTo(-wd * 0.25, -r0);
            g.lineTo(-wd * 0.55, -r1 * 0.92);
            for (let j = 0; j <= 4; j++) g.lineTo(-wd * 0.55 + (wd * 1.1 * j) / 4, -r1 * (j % 2 ? 0.86 : 1));
            g.lineTo(wd * 0.25, -r0);
            g.closePath();
            g.fill();
            g.restore();
        }
        g.fillStyle = '#2a2a5a';
        g.beginPath();
        g.arc(0, 0, sz * 0.17 * Math.max(0.5, o), 0, Math.PI * 2);
        g.fill();
    }
};
// A flower head once fully open doesn't change, so it is drawn once, at the size it shows on screen, into a
// picture trimmed to what was drawn, and that picture is used from then on (dozens of petals, each with its own
// gradient, every frame, was the main cost of the flower scenes). Heads still opening, and dandelion clocks
// (which lose their seeds), are drawn as they are.
const headCache = new Map<string, Picture | null>();
export const drawHead = (g: CanvasRenderingContext2D, st: Head, o: number, sz: number) => {
    if (o < 0.999 || st.kind === 'clock') {
        drawHeadLive(st, o, sz, g);
        return;
    }
    const m = g.getTransform(),
        sb = Math.max(0.5, Math.round(Math.hypot(m.a, m.b) * 4) / 4);
    const key = `${st.kind}|${st.spin}|${st.col}|${st.mid}|${st.ph}|${st.red}|${st.fresh}|${sz}|${sb}`;
    let e = headCache.get(key);
    if (e === undefined) {
        if (headCache.size > 300) headCache.clear();
        const R = Math.ceil(sz * 1.9 * sb),
            c = document.createElement('canvas');
        c.width = c.height = R * 2;
        const cg = c.getContext('2d', { willReadFrequently: true })!;
        cg.setTransform(sb, 0, 0, sb, R, R);
        drawHeadLive(st, 1, sz, cg);
        // Trimmed to what was drawn.
        const d = cg.getImageData(0, 0, R * 2, R * 2).data;
        let x0 = R * 2,
            y0 = R * 2,
            x1 = -1,
            y1 = -1;
        for (let y = 0; y < R * 2; y++)
            for (let x = 0; x < R * 2; x++)
                if (d[(y * R * 2 + x) * 4 + 3]) {
                    if (x < x0) x0 = x;
                    if (x > x1) x1 = x;
                    if (y < y0) y0 = y;
                    if (y > y1) y1 = y;
                }
        if (x1 < 0) {
            e = null;
        } else {
            x0 = Math.max(0, x0 - 1);
            y0 = Math.max(0, y0 - 1);
            x1 = Math.min(R * 2 - 1, x1 + 1);
            y1 = Math.min(R * 2 - 1, y1 + 1);
            const t2 = document.createElement('canvas');
            t2.width = x1 - x0 + 1;
            t2.height = y1 - y0 + 1;
            t2.getContext('2d')!.drawImage(c, -x0, -y0);
            e = { c: t2, ox: (x0 - R) / sb, oy: (y0 - R) / sb, w2: t2.width / sb, h2: t2.height / sb };
        }
        headCache.set(key, e);
    }
    if (e) g.drawImage(e.c, e.ox, e.oy, e.w2, e.h2);
};
