// Precomputes the paint splatter move's data from public/splash.jpg and the star's pieces (in src/scripts/seasons.js):
//   splat.png  - map, a pixel a star pixel: red, when (0 to 1 through the throwing) each spot of paint lands; green, when
//                (0 to 1 through the wiping) the cloth that first cleans the old paint off reaches it
//   splat.json - the colours in painting order, each flick's direction, the larger drops (for the drops in flight), and
//                the cloth's path
// The paint is sorted into its colours, lightest first (the darker paint sits on top, as in the relief). Each colour is
// one flick of a brush across the star: every separate splat of that colour lands as the flick sweeps over it, almost
// at once, spreading out from its middle in a few hundredths of a second. Before that a cloth wipes the star clean in
// back-and-forth strokes from the top down, as a window is cleaned.
// Usage: node scripts/make-splat.mjs [out dir, default public]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const sharp = require(
    require.resolve('sharp', { paths: [join(import.meta.dirname, '../node_modules/.pnpm/node_modules')] }),
);
const OUT = process.argv[2] ?? join(import.meta.dirname, '../public');
const SW = 794,
    SH = 756,
    W = SW,
    H = SH;
const K = 5,
    SLOT = 0.85,
    SWEEP = 0.38,
    LEN = K * SLOT,
    GROW = 0.05;

// Deterministic, so the output only changes when the art does.
let seed = 7;
const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// The art as the engine places it (drawn at -70, -71, 898 across), and the pieces' coverage.
const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const px = await sharp(join(import.meta.dirname, '../public/splash.jpg'))
    .resize(898, 898)
    .extract({ left: 70, top: 71, width: SW, height: SH })
    .ensureAlpha()
    .raw()
    .toBuffer();
const src = readFileSync(join(import.meta.dirname, '../src/scripts/seasons.js'), 'utf8');
const pieces = src
    .slice(src.indexOf('const PIECES = ['), src.indexOf('];', src.indexOf('const PIECES = [')))
    .match(/'M[^']*'/g)
    .map((s) => s.slice(1, -1));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}">${pieces.map((d) => `<path d="${d}" fill="#fff"/>`).join('')}</svg>`;
const cov = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();

// Paint: the engine's test (darker than 0.89 and inside a piece), with its colour.
const col = new Float32Array(W * H * 3),
    isP = new Uint8Array(W * H);
for (let q = 0; q < W * H; q++) {
    if (cov[q * 4 + 3] > 127 && lum(px[q * 4], px[q * 4 + 1], px[q * 4 + 2]) < 0.89) {
        isP[q] = 1;
        col[q * 3] = px[q * 4];
        col[q * 3 + 1] = px[q * 4 + 1];
        col[q * 3 + 2] = px[q * 4 + 2];
    }
}

// The colours: k-means, started from lightness quantiles, then ordered lightest first.
const idx = [];
for (let q = 0; q < W * H; q++) if (isP[q]) idx.push(q);
idx.sort((a, b) => lum(col[b * 3], col[b * 3 + 1], col[b * 3 + 2]) - lum(col[a * 3], col[a * 3 + 1], col[a * 3 + 2]));
let C = Array.from({ length: K }, (_, k) => {
    const q = idx[Math.floor(((k + 0.5) / K) * idx.length)];
    return [col[q * 3], col[q * 3 + 1], col[q * 3 + 2]];
});
const lab = new Int8Array(W * H).fill(-1);
for (let it = 0; it < 12; it++) {
    const S = C.map(() => [0, 0, 0, 0]);
    for (const q of idx) {
        let best = 0,
            bd = 1e9;
        C.forEach(([r, g, b], k) => {
            const d = (col[q * 3] - r) ** 2 + (col[q * 3 + 1] - g) ** 2 + (col[q * 3 + 2] - b) ** 2;
            if (d < bd) {
                bd = d;
                best = k;
            }
        });
        lab[q] = best;
        const s = S[best];
        s[0] += col[q * 3];
        s[1] += col[q * 3 + 1];
        s[2] += col[q * 3 + 2];
        s[3]++;
    }
    C = S.map((s, k) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : C[k]));
}
const order = C.map((c, k) => [k, lum(...c)])
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => k),
    rank = new Int8Array(K);
order.forEach((k, j) => {
    rank[k] = j;
});

// Each flick's sweep: across the star from a side, alternating, a little random.
const flicks = order.map((_, j) => {
    const a = (j % 2 ? Math.PI : 0) + (rnd() - 0.5) * 1.6;
    return [Math.cos(a), Math.sin(a)];
});

// The splats: the separate patches of each colour. Each lands when the sweep reaches its middle (plus a touch of
// chance) and spreads from there.
const T = new Float32Array(W * H).fill(-1),
    seen = new Uint8Array(W * H),
    drops = [];
const stack = new Int32Array(W * H);
for (const q0 of idx) {
    if (seen[q0]) continue;
    const k = lab[q0],
        comp = [];
    let sp = 0;
    stack[sp++] = q0;
    seen[q0] = 1;
    while (sp) {
        const q = stack[--sp];
        comp.push(q);
        const x = q % W,
            y = (q / W) | 0;
        for (const [nx, ny] of [
            [x - 1, y],
            [x + 1, y],
            [x, y - 1],
            [x, y + 1],
        ]) {
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const n = ny * W + nx;
            if (!seen[n] && isP[n] && lab[n] === k) {
                seen[n] = 1;
                stack[sp++] = n;
            }
        }
    }
    let cx = 0,
        cy = 0;
    for (const q of comp) {
        cx += q % W;
        cy += (q / W) | 0;
    }
    cx /= comp.length;
    cy /= comp.length;
    const j = rank[k],
        [dx, dy] = flicks[j],
        R = Math.sqrt(comp.length / Math.PI) + 0.5;
    // Where the middle falls along the sweep, 0 to 1 across the star (about 840 across).
    const along = Math.min(1, Math.max(0, 0.5 + ((cx - W / 2) * dx + (cy - H / 2) * dy) / 840));
    const t0 = j * SLOT + SWEEP * along + 0.05 * rnd();
    for (const q of comp)
        T[q] = (t0 + GROW * Math.min(1, Math.hypot((q % W) - cx, ((q / W) | 0) - cy) / Math.max(R, 8))) / LEN;
    if (comp.length >= 40) drops.push([Math.round(cx), Math.round(cy), Math.round(R), +(t0 / LEN).toFixed(4), j]);
}

// A pixel of paint never lands before the paint touching it (twice over), so the soft edge of a darker splat, which
// sorts as a lighter colour, doesn't show as an outline before the splat itself.
for (let pass = 0; pass < 2; pass++) {
    const T2 = T.slice();
    for (let q = 0; q < W * H; q++) {
        if (!isP[q]) continue;
        const x = q % W,
            y = (q / W) | 0;
        for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx,
                    ny = y + dy;
                if (nx >= 0 && ny >= 0 && nx < W && ny < H && isP[ny * W + nx] && T[ny * W + nx] > T2[q])
                    T2[q] = T[ny * W + nx];
            }
    }
    T.set(T2);
}

// Glass round the paint takes the time of the paint next to it, so the map's smoothing doesn't show outlines early.
for (let pass = 0; pass < 3; pass++) {
    const T2 = T.slice();
    for (let q = 0; q < W * H; q++) {
        if (T[q] >= 0) continue;
        const x = q % W,
            y = (q / W) | 0;
        let m = -1;
        for (const [nx, ny] of [
            [x - 1, y],
            [x + 1, y],
            [x, y - 1],
            [x, y + 1],
        ])
            if (nx >= 0 && ny >= 0 && nx < W && ny < H && T[ny * W + nx] > m) m = T[ny * W + nx];
        T2[q] = m;
    }
    T.set(T2);
}
// The cloth: a rounded pad swept along back-and-forth strokes, four rows from the top down, each curving into the
// next at the end (where the strokes join), wobbling a little; for each pixel, the first moment (0 to 1) its slightly ragged edge covers it.
const ROWS = 4,
    CR = 125,
    path = [];
for (let r = 0; r < ROWS; r++) {
    const y = 95 + r * 190,
        dir = r % 2 ? -1 : 1;
    for (let i = 0; i <= 40; i++) {
        const f = i / 40,
            x = 397 + dir * (-460 + 920 * f);
        path.push([x, y + 18 * Math.sin(f * 7 + r * 2)]);
    }
}
const WT = new Float32Array(W * H).fill(1),
    edge = Array.from({ length: 64 }, () => 0.9 + 0.1 * rnd());
for (let i = 0; i < (path.length - 1) * 8; i++) {
    const f = i / 8,
        a = path[Math.floor(f)],
        b = path[Math.min(path.length - 1, Math.floor(f) + 1)],
        u = f - Math.floor(f),
        cx = a[0] + (b[0] - a[0]) * u,
        cy = a[1] + (b[1] - a[1]) * u,
        t = f / (path.length - 1);
    for (let y = Math.max(0, Math.floor(cy - CR)); y <= Math.min(H - 1, Math.ceil(cy + CR)); y++)
        for (let x = Math.max(0, Math.floor(cx - CR)); x <= Math.min(W - 1, Math.ceil(cx + CR)); x++) {
            const dx = x - cx,
                dy = y - cy,
                an = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 64) & 63;
            if (dx * dx + dy * dy < (CR * edge[an]) ** 2 && t < WT[y * W + x]) WT[y * W + x] = t;
        }
}

const g = Buffer.alloc(W * H * 3);
for (let q = 0; q < W * H; q++) {
    g[q * 3] = Math.round(Math.max(0, Math.min(1, T[q])) * 255);
    g[q * 3 + 1] = Math.round(WT[q] * 255);
}
await sharp(g, { raw: { width: W, height: H, channels: 3 } })
    .png({ compressionLevel: 9 })
    .toFile(join(OUT, 'splat.png'));

const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
drops.sort((a, b) => a[3] - b[3]);
const data = {
    len: LEN,
    colours: order.map((k) => hex(C[k])),
    flicks: flicks.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]),
    cloth: { r: CR, path: path.map(([x, y]) => [Math.round(x), Math.round(y)]) },
    drops,
};
const { writeFileSync } = await import('node:fs');
writeFileSync(join(OUT, 'splat.json'), JSON.stringify(data));
console.log(`splat.png ${W}x${H}, ${drops.length} drops, colours ${data.colours.join(' ')}`);
