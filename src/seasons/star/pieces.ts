// The Starstreak star: its pieces, its size, and how the paint sits in it.

// The six pieces of the logo, with how far each flies in a burst: [path, dx, dy, dz, spin z (deg)]. dy is down.
export const PIECES: readonly (readonly [path: string, dx: number, dy: number, dz: number, spin: number])[] = [
    [
        'M396.792,220.426L436.686,344.624L565.787,344.624L461.342,421.383L501.237,545.581L396.792,468.822L292.347,545.581L332.241,421.383L227.796,344.624L356.897,344.624Z',
        0,
        0,
        300,
        0,
    ],
    ['M448.917,0L518.721,215L406.956,215L396.775,183.231L348.599,333.7L236.335,333.7L344.737,0Z', -8, -95, 200, 8],
    [
        'M119.68,693.93L189.581,478.962L280.001,544.656L269.564,576.342L396.983,482.927L487.806,548.914L203.963,755.166Z',
        -60,
        80,
        -110,
        -10,
    ],
    [
        'M590.434,754.966L407.587,622.057L498.008,556.363L524.917,576.081L475.449,426.031L566.272,360.044L674.717,693.73Z',
        60,
        80,
        160,
        12,
    ],
    [
        'M32.193,227.285L258.241,227.336L223.704,333.632L190.343,333.496L318.561,425.813L283.87,532.581L0,326.366Z',
        -100,
        -12,
        70,
        -6,
    ],
    [
        'M793.925,326.049L611.018,458.875L576.48,352.579L603.549,333.08L445.557,333.759L410.866,226.99L761.731,226.967Z',
        100,
        -28,
        -180,
        9,
    ],
];
// The star's size (star pixels), and how long the relief's rise and burst takes (ms).
export const SW = 794,
    SH = 756,
    LOOP = 14000;
// The relief: the paint as flat cut-out sheets stacked by tone (darkest on top), LAYER_GAP apart.
export const LAYERS = 4,
    LAYER_GAP = 5;
// Thin slices between the sheets make each step's side solid and square-cut (0 leaves open gaps between them).
export const WALL_SLICES = 5;
// Where the splash art sits in the star (star pixels): drawn at x, y and size across.
export const SPLASH_AT = { x: -70, y: -71, size: 898 };

// Box blur of a SW x SH float grid, in place, one pass each way.
export function blur(a: Float32Array, r: number) {
    const tmp = new Float32Array(a.length);
    for (let y = 0; y < SH; y++)
        for (let x = 0; x < SW; x++) {
            let s = 0,
                n = 0;
            for (let k = -r; k <= r; k++) {
                const xx = x + k;
                if (xx >= 0 && xx < SW) {
                    s += a[y * SW + xx];
                    n++;
                }
            }
            tmp[y * SW + x] = s / n;
        }
    for (let y = 0; y < SH; y++)
        for (let x = 0; x < SW; x++) {
            let s = 0,
                n = 0;
            for (let k = -r; k <= r; k++) {
                const yy = y + k;
                if (yy >= 0 && yy < SH) {
                    s += tmp[yy * SW + x];
                    n++;
                }
            }
            a[y * SW + x] = s / n;
        }
}

/** A piece's corners, from its path. */
export const outline = (d: string) => {
    const n = d.match(/-?[\d.]+/g)!.map(Number),
        pts: [number, number][] = [];
    for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]);
    return pts;
};

/** A run along a piece's edge: its ends, length, the piece, and the outward normal. */
export interface EdgeRun {
    a: [number, number];
    b: [number, number];
    len: number;
    k: number;
    nx: number;
    ny: number;
}

// Runs along the pieces' edges with paint just inside, whose outward normal passes keep(nx, ny) (y is down).
// Bare edges of the mask get nothing, so nothing ever traces the star's outline.
export function edgeRuns(
    keep: (nx: number, ny: number) => boolean,
    painted: (x: number, y: number) => boolean,
): EdgeRun[] {
    const g = document.createElement('canvas').getContext('2d')!;
    const out: EdgeRun[] = [];
    PIECES.forEach(([d], k) => {
        const pts = outline(d);
        const path = new Path2D(d);
        for (let i = 0; i < pts.length; i++) {
            const a = pts[i],
                b = pts[(i + 1) % pts.length];
            const dx = b[0] - a[0],
                dy = b[1] - a[1],
                len = Math.hypot(dx, dy);
            if (len < 14) continue;
            let nx = dy / len,
                ny = -dx / len;
            if (g.isPointInPath(path, (a[0] + b[0]) / 2 + nx * 3, (a[1] + b[1]) / 2 + ny * 3)) {
                nx = -nx;
                ny = -ny;
            }
            if (!keep(nx, ny)) continue;
            const steps = Math.ceil(len / 4);
            let run: number[] | null = null;
            for (let j = 0; j <= steps; j++) {
                const f = j / steps,
                    x = a[0] + dx * f,
                    y = a[1] + dy * f;
                const ok = painted(x - nx * 5, y - ny * 5) && painted(x - nx * 10, y - ny * 10);
                if (ok) {
                    if (!run) run = [x, y];
                    run[2] = x;
                    run[3] = y;
                }
                if ((!ok || j === steps) && run) {
                    const rl = Math.hypot(run[2] - run[0], run[3] - run[1]);
                    if (rl >= 14) out.push({ a: [run[0], run[1]], b: [run[2], run[3]], len: rl, k, nx, ny });
                    run = null;
                }
            }
        }
    });
    return out;
}
