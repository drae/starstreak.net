// The /john page: a big Christmas tree on a patch of snow, with lights running through patterns, baubles,
// presents underneath and a gold star glowing on top. Snow falls and slowly settles along the boughs.
// Day and night take turns, each holding for 15 seconds once it has fully come in, with a short change between: at
// night the greeting changes to the New Year and fireworks go up behind the tree.
//
// Drawn on one 2D canvas. Everything that does not move (the snow patch, the tree, its decorations and the presents)
// is painted once per size into two pictures, one by day and one by night, and blended between; each frame then adds
// the sky, the fireworks, the snow on the boughs, the lights, the star and the falling snow. The snow patch, the
// fireworks, the light patterns and the bulbs follow the scenes on the home page (scripts/seasons.js).

type RGB = [number, number, number];
type Pt = [number, number];

/** Seconds each scene holds once it has fully come in, day then night, round and round (counting only while the page is
 * visible), and how long each change between them takes. */
const PHASE = 15;
const FADE = 3.5;
/** One whole round: day, the change to night, night, the change back. */
const CYCLE_DN = 2 * (PHASE + FADE);
/** Fireworks begin this long into the night, once the sky is dark enough. */
const FIREWORKS_IN = 2.5;
/** How quickly the snow builds up on the boughs from the falling snow alone (it nears its steady covering in about a
 * minute). */
const SNOW_FILL = 35;
/** The greeting's lettering; the page sets the same stack on its text, and the arcs are sized by measuring it. */
export const FONT = "'Palatino Linotype', Palatino, 'Book Antiqua', 'URW Palladio L', Georgia, serif";
const BIG_LINES = ['Merry Christmas', 'Happy New Year!'];
/** How far above the tree we look from: the near side of each whorl of boughs sits this much lower, per unit nearer. */
const ELEV = 0.2;

// The bulbs' colours, as on the home page's Christmas star.
const BULBS = ['255,70,60', '70,215,120', '255,200,70', '80,150,255', '255,140,60', '250,245,255'];
// The New Year fireworks' colours.
const FIRE = ['255,214,120', '255,246,220', '180,210,255', '255,170,90', '230,200,255'];
// Glass colours: [base, highlight].
const GLASS: [string, string][] = [
    ['#b8102a', '#ff8a8a'],
    ['#c9971c', '#fff0b0'],
    ['#1d4fa8', '#9cc4ff'],
    ['#b9c2cc', '#ffffff'],
    ['#6d1e86', '#e2a6ff'],
    ['#14704a', '#8fe0b0'],
];
type Kind = 'ball' | 'matte' | 'glitter' | 'stripe' | 'drop';
// How often each kind of decoration turns up.
const KINDS: Kind[] = [
    ...Array<Kind>(7).fill('ball'),
    ...Array<Kind>(3).fill('glitter'),
    ...Array<Kind>(3).fill('stripe'),
    ...Array<Kind>(2).fill('matte'),
    ...Array<Kind>(2).fill('drop'),
];
// Presents under the tree: [across (tree half-widths), forward, width, height (the last three in present units), box,
// ribbon].
const PRESENTS: [number, number, number, number, string, string][] = [
    [-0.5, -0.5, 1.2, 0.9, '#5a2a8a', '#f0c75a'],
    [0.55, -0.5, 1.0, 1.2, '#b3202a', '#ffffff'],
    [-1.15, 0.2, 1.0, 0.8, '#c4162a', '#f0c75a'],
    [1.12, 0.25, 0.9, 1.1, '#1f6e43', '#f4f4f4'],
    [-0.75, 1.0, 0.9, 0.6, '#d6a531', '#c4162a'],
    [0.6, 1.05, 1.0, 0.75, '#2f5fb8', '#e7c25a'],
    [-0.2, -0.45, 1.0, 0.85, '#2a7a6a', '#f0c75a'],
    [0.24, -0.4, 1.1, 1.0, '#d9822b', '#7a1020'],
    [-0.9, 0.0, 1.5, 1.2, '#b3202a', '#e7c25a'],
    [0.9, 0.05, 1.3, 1.0, '#7a2b8f', '#f0c75a'],
    [-0.58, 0.4, 1.2, 1.7, '#1f6e43', '#d63a3a'],
    [0.58, 0.35, 1.7, 1.2, '#e9eef3', '#c4162a'],
    [-0.26, 0.8, 1.5, 0.95, '#2f5fb8', '#f4f4f4'],
    [0.26, 0.75, 1.1, 1.5, '#d6a531', '#1f6e43'],
    [0.0, 1.2, 1.0, 0.7, '#c4162a', '#ffffff'],
];
// Skies, after the home page's scenes: Christmas's cold, overcast blue-grey by day and New Year's deep blue by night,
// each lightening to the far edge of the snow, the horizon, and darker again below it, so the land sits on it.
// [colour, where: 0 the top, 1 the horizon, 2 the bottom].
const SKY_DAY: [string, number][] = [
    ['#b4c3d3', 0],
    ['#d2dce6', 0.6],
    ['#eef2f6', 1],
    ['#dfe6ee', 1.25],
    ['#d3dce6', 2],
];
const SKY_NIGHT: [string, number][] = [
    ['#02061a', 0],
    ['#0a1536', 0.55],
    ['#2a3b6e', 1],
    ['#121e44', 1.25],
    ['#0a1330', 2],
];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
    x = clamp01(x);
    return x * x * (3 - 2 * x);
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function hex(h: string): RGB {
    const n = parseInt(h.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
}
const mixRGB = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const rgba = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
/** A colour lightened (k > 0) or darkened (k < 0). */
const shade = (h: string, k: number) => rgba(mixRGB(hex(h), k > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(k)));
const canvas = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
};
const ctx2d = (c: HTMLCanvasElement, read = false) => c.getContext('2d', { willReadFrequently: read })!;

/** Two lines of text on arcs round one centre: over the top (the greeting) or under the bottom (the signature). */
export interface Arcs {
    cy: number;
    rSmall: number;
    rBig: number;
    small: number;
    big: number;
}

interface Layout {
    w: number;
    h: number;
    cx: number;
    /** The tree: its tip, the lowest boughs' hem, its widest half-width, and where its trunk meets the snow. */
    top: number;
    hem: number;
    hw: number;
    foot: number;
    /** The presents' unit of size. */
    pu: number;
    /** The snow patch: an oval, as in the home page's scenes. */
    ground: { x: number; y: number; rx: number; ry: number };
    star: { x: number; y: number; r: number };
    greeting: Arcs;
    signature: Arcs;
}

/** A spray of needles on one of the tree's tiers. */
interface Frond {
    id: number;
    k: number;
    x: number;
    y: number;
    z: number;
    dx: number;
    dy: number;
    len: number;
    tone: number;
    outline: Pt[];
}
/** A cap of snow on top of a spray, building up as snow lands and slowly melting. */
interface SnowSpot {
    x: number;
    y: number;
    w: number;
    h: number;
    a: number;
    amt: number;
    rate: number;
    /** Which of the cap pictures. */
    v: number;
}
interface Deco {
    x: number;
    y: number;
    r: number;
    kind: Kind;
    col: number;
    /** How polished it is, from dull (0.35) to very shiny (1.3): its own highlight and the light it catches both follow. */
    shine: number;
}
interface Bulb {
    x: number;
    y: number;
    a: number;
    n: number;
    u: number;
    col: number;
    ph: number;
    f1: number;
    /** Its pool's brightness on the snow, following its own slowly (see light()). */
    pool?: number;
}
interface Flake {
    x: number;
    y: number;
    r: number;
    vy: number;
    sway: number;
    ph: number;
    layer: 0 | 1 | 2;
    landY: number;
    land?: number;
}
interface Spark {
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    life: number;
    drag: number;
    grav: number;
    col: string;
    size: number;
    trail: number;
    ph: number;
    crackle?: boolean;
    popped?: boolean;
}
interface Rocket {
    x0: number;
    x1: number;
    y1: number;
    age: number;
    dur: number;
    type: 'peony' | 'willow' | 'ring' | 'crackle';
    col: string;
    done?: boolean;
}

export interface JohnOptions {
    canvas: HTMLCanvasElement;
    /** Told the text's geometry whenever the size changes. */
    onLayout?: (greeting: Arcs, signature: Arcs, w: number, h: number) => void;
    /** Told when it turns to night or back to day (and the greeting should change). */
    onPhase?: (night: boolean) => void;
    /** A still picture, for visitors who ask for reduced motion: no falling snow, steady lights, no fireworks. */
    still?: boolean;
}

/**
 * Lays the page out: the greeting arching over the top, the signature along a gentle curve at the bottom, and the tree
 * filling the height between, its presents underneath.
 */
function layout(w: number, h: number, measure: (text: string, size: number) => number): Layout {
    const portrait = w / h < 0.85;
    // The longer big line, at 1px, sets the size: it spans a phone's width, half a wide screen's, and never gets too
    // tall for the height.
    const per = Math.max(...BIG_LINES.map((t) => measure(t, 100))) / 100;
    let big = Math.max(26, Math.min((portrait ? 0.98 * w : Math.min(0.5 * w, 0.78 * h)) / per, h * 0.09));
    for (;;) {
        const small = big * 0.5;
        // The big line bends through about 95° of its arc, so its ends come down either side of the star.
        const len = per * big;
        const rBig = Math.max(len / 1.65, portrait ? 0 : w * 0.27);
        const rSmall = rBig + big * 0.95;
        let cy = small * 1.25 + h * 0.025 + rSmall;
        const starR = Math.max(16, Math.min(big * 0.55, 56));
        let starY = cy - rBig + big * 0.45 + starR * 1.15;
        let top = starY + starR * 0.5;
        // The signature: the names a little smaller than the greeting, "Best Wishes" above them.
        const sigBig = big * 0.6,
            sigSmall = big * 0.42;
        const rSig = Math.max(w * 0.95, 520);
        // How far the ends of "Best Wishes" rise on the signature's curve.
        const half = measure('Best Wishes', sigSmall) / 2,
            rise = rSig - Math.sqrt(rSig * rSig - half * half);
        let sigBase = h - sigBig * 0.35 - h * 0.02;
        let sigTop = 0,
            foot = 0,
            pu = 0,
            hem = 0;
        const below = () => {
            sigTop = sigBase - sigBig * 1.05 - sigSmall * 0.85 - rise;
            // The presents in front come down about 0.72 of a unit below the foot, with their shadows a little more:
            // they stop clear of the signature.
            foot = sigTop - h * 0.04;
            for (let i = 0; i < 3; i++) {
                pu = (foot - top) * 0.065;
                foot = sigTop - Math.max(h * 0.025, pu * 0.95 + h * 0.015);
            }
            pu = (foot - top) * 0.065;
            // Lifted a little on its trunk, so the presents nestle under the lowest boughs.
            hem = foot - pu * 1.15;
        };
        below();
        if (hem - top < h * 0.36 && big > 26) {
            big *= 0.92;
            continue;
        }
        // A tall narrow screen would draw the tree tall and thin: no taller than its width allows, with the greeting
        // and the signature drawn in towards it, leaving more sky above and snow below.
        const maxHw = w * (portrait ? 0.46 : 0.4);
        const spare = hem - top - maxHw * 2.3;
        if (spare > 0) {
            cy += spare * 0.45;
            starY += spare * 0.45;
            top += spare * 0.45;
            sigBase -= spare * 0.55;
            below();
        }
        const hw = Math.min((hem - top) * 0.5, maxHw);
        // On a narrow screen the presents reach almost from side to side, so the snow runs out past the edges, and
        // deeper with it, or it shows as a thin plate under them.
        const rx = Math.min(w * (portrait ? 0.64 : 0.48), hw * 1.75);
        return {
            w,
            h,
            cx: w / 2,
            top,
            hem,
            hw,
            foot,
            pu,
            ground: { x: w / 2, y: foot + pu * 0.35, rx, ry: rx * 0.2 },
            star: { x: w / 2, y: starY, r: starR },
            greeting: { cy, rSmall, rBig, small, big },
            signature: { cy: sigBase - rSig, rBig: rSig, rSmall: rSig - sigBig * 1.05, small: sigSmall, big: sigBig },
        };
    }
}

export function startJohn({ canvas: view, onLayout, onPhase, still = false }: JohnOptions) {
    const g = ctx2d(view);
    const measurer = ctx2d(canvas(1, 1));
    const measure = (text: string, size: number) => {
        measurer.font = `italic 700 ${size}px ${FONT}`;
        return measurer.measureText(text).width;
    };

    let L: Layout;
    let dpr = 1;
    /** A cached picture by day and by night, trimmed to the part with anything in it (see pair()), and its mixer. */
    interface Pair {
        day: HTMLCanvasElement;
        night: HTMLCanvasElement;
        // Where they go, in the canvas's own pixels.
        x: number;
        y: number;
        mix: CanvasRenderingContext2D;
    }
    let scene: Pair;
    // The presents in front of the tree, drawn over its lights.
    let front: Pair;
    // The baubles, hung after the lights so the lead and bulbs go behind them.
    let baubles: Pair;
    let decoList: Deco[] = [];
    // Where the presents give back the lights' glow, soft and in glints: masks over the box round them, in the
    // canvas's own pixels, and a layer to light each frame.
    let sheenAt = { x: 0, y: 0 };
    let sheenMasks: HTMLCanvasElement[] = [];
    let sheenLayer: CanvasRenderingContext2D;
    // This frame's lower bulbs, whose light reaches the snow and the presents, and how much (see light()).
    let lit: { p: Bulb; low: number; w: number }[] = [];
    let spots: SnowSpot[] = [];
    let snowGrid = new Map<number, SnowSpot[]>();
    let bulbs: Bulb[] = [];
    let wire: Pt[][] = [];
    let bulbArt: { glow: HTMLCanvasElement; bulb: HTMLCanvasElement }[] = [];
    let flakeArt: HTMLCanvasElement;
    let capArt: HTMLCanvasElement[][] = [];
    let starArt: HTMLCanvasElement;
    let stars: { x: number; y: number; r: number; ph: number }[] = [];
    let flakes: Flake[] = [];
    let rockets: Rocket[] = [];
    let sparks: Spark[] = [];
    let flashes: { x: number; y: number; age: number }[] = [];
    let nextRocket = 0;
    // How far the snow has built up overall, kept across a resize.
    let snowLevel = still ? 0.6 : 0;

    /** The tree's outline: its half-width at a height. */
    const coneAt = (y: number) => L.hw * Math.pow(clamp01((y - L.top) / (L.hem - L.top)), 0.92);

    // ---- The tree: seven tiers of drooping boughs, each clothed in short sprays of needles, every tier flaring out
    // from narrower than the one below it.
    const TIERS = 7;
    const tierSpan = (k: number): [number, number] => {
        const th = L.hem - L.top;
        // Lower tiers a little deeper than upper ones; each overlaps the one below.
        const f = (i: number) => Math.pow(i / TIERS, 0.88);
        return [L.top + th * Math.max(0, f(k) - 0.06), L.top + th * f(k + 1)];
    };
    // The width a tier reaches at a depth v down it (0 its top, 1 its hem).
    const tierRadius = (k: number, v: number) => {
        const [a, b] = tierSpan(k);
        return lerp(coneAt(a) * 0.55 + L.hw * 0.02, coneAt(b) * (k === 0 ? 0.9 : 1), Math.pow(v, 0.75));
    };

    /** The sprays, tier by tier from the bottom (upper tiers hang over lower ones), back to front within each. */
    function makeFronds(): Frond[] {
        const all: Frond[] = [];
        for (let k = TIERS - 1; k >= 0; k--) {
            const [a, b] = tierSpan(k);
            const n = Math.round(70 + 380 * (coneAt(b) / L.hw));
            const list: Frond[] = [];
            for (let i = 0; i < n; i++) {
                const v = 1 - Math.pow(Math.random(), 1.35);
                // Half spread evenly round the cone, half evenly across the near side as seen: round the cone alone
                // they would bunch at the sides, as seen, and leave the middle of the tree thin.
                const phi = Math.random() < 0.5 ? rand(-Math.PI, Math.PI) : Math.asin(rand(-1, 1));
                const R = tierRadius(k, v);
                const rho = 0.5 + 0.5 * Math.sqrt(Math.random());
                const z = Math.cos(phi) * rho;
                if (z < -0.55) continue;
                const sx = Math.sin(phi);
                const x = L.cx + R * rho * sx;
                // Seen a little from above, so the near side sits a touch lower.
                const y = lerp(a, b, v) + z * R * 0.08 + (Math.abs(sx) > 0.8 ? R * 0.04 * v : 0);
                // Those coming towards you splay out to either side rather than all hanging straight down.
                let dx = sx + rand(-0.7, 0.7) * (1 - Math.abs(sx)),
                    dy = 0.42 + 0.3 * (1 - Math.abs(sx)) + 0.15 * v;
                const dl = Math.hypot(dx, dy);
                dx /= dl;
                dy /= dl;
                const len =
                    L.hw *
                    (0.085 + (0.05 * (b - L.top)) / (L.hem - L.top)) *
                    (0.85 + 0.15 * Math.abs(sx)) *
                    rand(0.8, 1.2);
                // Light from the upper left; the near side and the hem brighter, the top of a tier in the shade of the
                // one above.
                const tone = clamp01(
                    0.18 + 0.42 * ((z + 1) / 2) + 0.14 * (0.5 - 0.5 * sx) + 0.2 * v + rand(-0.09, 0.09),
                );
                // Its outline: the twig with the needles' reach either side, narrowing to the tip.
                const nx = -dy,
                    ny = dx;
                const at = (f: number, side: number, wd: number): Pt => [
                    x + dx * len * (f - 0.45) + nx * side * wd * len,
                    y + dy * len * (f - 0.45) + ny * side * wd * len + len * 0.06 * f,
                ];
                const outline: Pt[] = [
                    at(-0.05, 0, 0),
                    at(0, 1, 0.2),
                    at(0.5, 1, 0.15),
                    at(1, 1, 0.09),
                    at(1.05, 0, 0),
                    at(1, -1, 0.09),
                    at(0.5, -1, 0.15),
                    at(0, -1, 0.2),
                ];
                list.push({ id: 0, k, x, y, z, dx, dy, len, tone, outline });
            }
            list.sort((p, q) => p.z - q.z);
            all.push(...list);
        }
        all.forEach((fr, i) => (fr.id = i + 2));
        return all;
    }

    function paintTree(s: CanvasRenderingContext2D, fronds: Frond[]) {
        const { cx, hw, hem, foot, top } = L;
        // The trunk, standing clear of the snow under the lowest boughs.
        const tw = hw * 0.09;
        const tg = s.createLinearGradient(cx - tw / 2, 0, cx + tw / 2, 0);
        tg.addColorStop(0, '#4a2f1b');
        tg.addColorStop(0.4, '#6b4529');
        tg.addColorStop(1, '#2e1c10');
        s.fillStyle = tg;
        s.fillRect(cx - tw / 2, hem - (hem - top) * 0.12, tw, foot - hem + (hem - top) * 0.12);
        // Needle tones, dark to light.
        const TONES = [
            '#0a2014',
            '#12301c',
            '#1a4226',
            '#235530',
            '#2e6a3a',
            '#3b7e44',
            '#4c9150',
            '#62a660',
            '#7cbb72',
        ];
        s.lineCap = 'round';
        for (let k = TIERS - 1; k >= 0; k--) {
            const [a, b] = tierSpan(k);
            // The tier's dark body, so no gaps show through the sprays.
            s.fillStyle = '#0c2416';
            s.beginPath();
            s.moveTo(cx - tierRadius(k, 0) * 0.9, a);
            for (let i = 0; i <= 20; i++)
                s.lineTo(cx - tierRadius(k, i / 20) * 0.9, lerp(a, b, i / 20) - (b - a) * 0.05);
            // The hem droops in scallops between the boughs.
            const R = tierRadius(k, 1) * 0.9;
            for (let i = 0; i <= 24; i++) {
                const u = i / 24;
                s.lineTo(
                    cx - R + 2 * R * u,
                    b -
                        (b - a) * 0.05 +
                        Math.sin(u * Math.PI) * (b - a) * 0.08 -
                        Math.abs(Math.sin(u * Math.PI * 5)) * (b - a) * 0.06,
                );
            }
            for (let i = 20; i >= 0; i--)
                s.lineTo(cx + tierRadius(k, i / 20) * 0.9, lerp(a, b, i / 20) - (b - a) * 0.05);
            s.closePath();
            s.fill();
            // The sprays, back to front in three slabs, each slab batched by tone.
            const list = fronds.filter((p) => p.k === k);
            const slabs = [
                list.filter((p) => p.z < -0.15),
                list.filter((p) => p.z >= -0.15 && p.z < 0.4),
                list.filter((p) => p.z >= 0.4),
            ];
            slabs.forEach((slab) => {
                const twigs = new Path2D();
                const byTone = TONES.map(() => new Path2D());
                slab.forEach((p) => {
                    const x0 = p.x - p.dx * p.len * 0.45,
                        y0 = p.y - p.dy * p.len * 0.45;
                    const x1 = p.x + p.dx * p.len * 0.55,
                        y1 = p.y + p.dy * p.len * 0.55 + p.len * 0.06;
                    twigs.moveTo(x0, y0);
                    twigs.lineTo(x1, y1);
                    const path = byTone[Math.min(TONES.length - 1, Math.floor(p.tone * TONES.length))];
                    // Pairs of needles along the twig, angled forward, shorter towards the tip.
                    const ang = Math.atan2(y1 - y0, x1 - x0);
                    for (let q = 0; q < 9; q++) {
                        const f = 0.05 + (q / 8) * 0.95;
                        const px = lerp(x0, x1, f),
                            py = lerp(y0, y1, f);
                        const nl = p.len * 0.3 * (1 - 0.55 * f);
                        for (const side of [-1, 1]) {
                            const na = ang + side * (0.75 + 0.15 * Math.sin(q * 2.3 + p.x));
                            path.moveTo(px, py);
                            path.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl + nl * 0.25);
                        }
                    }
                });
                s.strokeStyle = 'rgba(40,30,18,0.55)';
                s.lineWidth = Math.max(0.8, hw * 0.006);
                s.stroke(twigs);
                s.lineWidth = Math.max(0.9, hw * 0.0075);
                byTone.forEach((path, i) => {
                    s.strokeStyle = TONES[i];
                    s.stroke(path);
                });
            });
        }
    }

    // ---- Baubles: glass balls (glossy, matte, glittered and striped) and drops, hung on the near side of the tree.
    function placeDecos(): Deco[] {
        const out: Deco[] = [];
        const th = L.hem - L.top;
        const r0 = Math.max(6, L.hw * 0.062);
        const want = Math.round(26 + 18 * Math.min(1, L.hw / 260));
        for (let tries = 0; tries < 3000 && out.length < want; tries++) {
            const y = lerp(L.top + th * 0.12, L.hem - r0, Math.sqrt(Math.random()));
            const R = coneAt(y) * 0.86;
            const x = L.cx + rand(-R, R);
            const r = r0 * rand(0.75, 1.15) * (0.7 + 0.4 * ((y - L.top) / th));
            if (out.some((o) => Math.hypot(o.x - x, (o.y - y) * 1.2) < r0 * 2.8)) continue;
            out.push({
                x,
                y,
                r,
                kind: KINDS[out.length % KINDS.length],
                col: Math.floor(Math.random() * GLASS.length),
                shine: rand(0.35, 1.3),
            });
        }
        // Kinds and colours dealt out so like doesn't sit by like: each in turn (in a random order) takes the kind and
        // the colour its near neighbours have least of, weighed against how much of each is still to be dealt.
        const kindsLeft = new Map<Kind, number>();
        out.forEach((_, i) => {
            const kd = KINDS[i % KINDS.length];
            kindsLeft.set(kd, (kindsLeft.get(kd) ?? 0) + 1);
        });
        const dealt: Deco[] = [];
        [...out]
            .sort(() => Math.random() - 0.5)
            .forEach((d) => {
                const near = dealt
                    .map((o) => ({ o, dist: Math.hypot(o.x - d.x, (o.y - d.y) * 1.2) / r0 }))
                    .filter(({ dist }) => dist < 7);
                // A neighbour counts for more the nearer it is.
                const clash = (same: (o: Deco) => boolean) =>
                    near.reduce((sum, { o, dist }) => sum + (same(o) ? 1 / (dist * dist) : 0), 0);
                const best = <T>(options: T[], score: (v: T) => number) =>
                    options.map((v) => ({ v, s: score(v) + Math.random() * 1e-3 })).sort((a, b) => a.s - b.s)[0].v;
                d.kind = best(
                    [...kindsLeft].filter(([, left]) => left > 0).map(([kd]) => kd),
                    (kd) => clash((o) => o.kind === kd) - 0.002 * (kindsLeft.get(kd) ?? 0),
                );
                kindsLeft.set(d.kind, kindsLeft.get(d.kind)! - 1);
                d.col = best(
                    GLASS.map((_, i) => i),
                    (c) => clash((o) => o.col === c) + 0.5 * clash((o) => o.col === c && o.kind === d.kind),
                );
                dealt.push(d);
            });
        return out;
    }

    function paintDeco(s: CanvasRenderingContext2D, { x, y, r, kind, col, shine }: Deco) {
        const [c0, glassHi] = GLASS[col];
        // The duller the glass, the more its highlight takes its own colour.
        const hi = rgba(mixRGB(hex(c0), hex(glassHi), clamp01(0.3 + 0.55 * shine)));
        const thread = (len: number) => {
            s.strokeStyle = 'rgba(225,205,140,0.85)';
            s.lineWidth = Math.max(0.6, r * 0.07);
            s.beginPath();
            s.moveTo(x, y - len);
            s.lineTo(x, y - len - r * 0.9);
            s.stroke();
        };
        const cap = (yy: number) => {
            const cg = s.createLinearGradient(x - r * 0.25, 0, x + r * 0.25, 0);
            cg.addColorStop(0, '#8a6a22');
            cg.addColorStop(0.45, '#f2d27a');
            cg.addColorStop(1, '#6e521a');
            s.fillStyle = cg;
            s.fillRect(x - r * 0.24, yy - r * 0.13, r * 0.48, r * 0.26);
        };
        const gloss = (k = 1) => {
            s.fillStyle = `rgba(255,255,255,${Math.min(1, 0.85 * k * shine)})`;
            s.beginPath();
            s.ellipse(x - r * 0.38, y - r * 0.42, r * 0.18, r * 0.11, -0.6, 0, Math.PI * 2);
            s.fill();
            // The shiniest show the window's reflection as a crisp point too.
            if (shine > 0.95) {
                s.fillStyle = `rgba(255,255,255,${Math.min(1, (shine - 0.95) * 2.5 * k)})`;
                s.beginPath();
                s.arc(x - r * 0.2, y - r * 0.55, r * 0.05, 0, Math.PI * 2);
                s.fill();
            }
        };
        const ball = (fill: string | CanvasGradient) => {
            s.fillStyle = fill;
            s.beginPath();
            s.arc(x, y, r, 0, Math.PI * 2);
            s.fill();
        };
        const sphere = (base: string, light: string, dark: number) => {
            const bg = s.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.05);
            bg.addColorStop(0, light);
            bg.addColorStop(0.32, base);
            bg.addColorStop(1, shade(base, -dark));
            return bg;
        };
        switch (kind) {
            case 'ball':
            case 'matte':
            case 'glitter':
            case 'stripe': {
                thread(r * 1.05);
                if (kind === 'ball') ball(sphere(c0, hi, 0.55));
                else ball(sphere(c0, shade(c0, 0.3), 0.4));
                if (kind === 'glitter') {
                    s.save();
                    s.beginPath();
                    s.arc(x, y, r, 0, Math.PI * 2);
                    s.clip();
                    s.fillStyle = shade(c0, 0.55);
                    for (let i = 0; i < 46; i++) s.fillRect(x + rand(-r, r), y + rand(-r, r), r * 0.09, r * 0.09);
                    s.fillStyle = 'rgba(255,255,255,0.8)';
                    for (let i = 0; i < 14; i++) s.fillRect(x + rand(-r, r), y + rand(-r, r), r * 0.08, r * 0.08);
                    s.restore();
                }
                if (kind === 'stripe') {
                    s.save();
                    s.beginPath();
                    s.arc(x, y, r, 0, Math.PI * 2);
                    s.clip();
                    s.strokeStyle = col === 3 ? '#c4162a' : 'rgba(255,248,230,0.95)';
                    s.lineWidth = r * 0.16;
                    for (const off of [-0.45, 0, 0.45]) {
                        s.beginPath();
                        s.ellipse(x, y + off * r, r * 1.1, r * 0.22, 0, 0, Math.PI);
                        s.stroke();
                    }
                    const sh = s.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.2, x, y, r * 1.05);
                    sh.addColorStop(0, 'rgba(0,0,0,0)');
                    sh.addColorStop(1, 'rgba(0,0,0,0.4)');
                    s.fillStyle = sh;
                    s.fillRect(x - r, y - r, r * 2, r * 2);
                    s.restore();
                }
                if (kind !== 'matte') gloss(kind === 'ball' ? 1 : 0.6);
                cap(y - r * 1.03);
                break;
            }
            case 'drop': {
                // A teardrop, pointed at the bottom, with a soft spiral of light.
                thread(r * 1.25);
                s.beginPath();
                s.moveTo(x, y - r * 1.2);
                s.bezierCurveTo(x + r * 1.0, y - r * 0.6, x + r * 0.8, y + r * 0.6, x, y + r * 1.9);
                s.bezierCurveTo(x - r * 0.8, y + r * 0.6, x - r * 1.0, y - r * 0.6, x, y - r * 1.2);
                s.fillStyle = sphere(c0, hi, 0.55);
                s.fill();
                s.strokeStyle = 'rgba(255,255,255,0.35)';
                s.lineWidth = r * 0.1;
                s.beginPath();
                s.moveTo(x - r * 0.4, y - r * 0.6);
                s.quadraticCurveTo(x + r * 0.5, y + r * 0.1, x - r * 0.1, y + r * 1.2);
                s.stroke();
                gloss(0.8);
                cap(y - r * 1.25);
                break;
            }
        }
    }

    // ---- Presents under the tree.
    interface Box {
        x: number;
        y: number;
        bw: number;
        bh: number;
        dx: number;
        dy: number;
        col: string;
        rib: string;
    }
    const boxes = (): Box[] => {
        const { cx, hw, foot, pu } = L;
        // Drawn in closer on a narrow screen, so none goes over the edge.
        const spread = Math.min(
            1,
            ...PRESENTS.map(([ax, , bw0]) => {
                const bw = bw0 * pu * 1.32;
                return (L.w / 2 - 6 - bw / 2 - (ax > 0 ? bw * 0.28 : 0)) / (Math.abs(ax) * hw || 1);
            }),
        );
        return [...PRESENTS]
            .sort((a, b) => a[1] - b[1])
            .map(([ax, fz, bw0, bh0, col, rib]) => {
                const bw = bw0 * pu * 1.32,
                    bd = bw * 0.55;
                return {
                    x: cx + ax * hw * spread,
                    y: foot + fz * pu * 0.6,
                    bw,
                    bh: bh0 * pu * 1.32,
                    dx: bd * 0.5,
                    dy: -bd * 0.38,
                    col,
                    rib,
                };
            });
    };
    const lidOf = ({ x, y, bw, bh, dx, dy }: Box): Pt[] => [
        [x - bw / 2, y - bh],
        [x - bw / 2 + dx, y - bh + dy],
        [x + bw / 2 + dx, y - bh + dy],
        [x + bw / 2, y - bh],
    ];
    const bowAt = ({ x, y, bh, dx, dy }: Box): Pt => [x + dx / 2, y - bh + dy / 2];

    /** Those at the back (under the boughs) or those in front. */
    const isBack = (b: Box) => b.y < L.foot + L.pu * 0.15;
    // How much of the lights' glow each surface gives back, [soft, glint]: matte paper a little and barely a glint,
    // the gold and silver foil wraps more and a bright glint, the satin ribbon in between. And by which way it faces:
    // the lids up at the lights the most, the fronts less, the sides (turned away) least.
    const FOIL = new Set(['#d6a531', '#e9eef3']);
    const SHEEN = { paper: [0.4, 0.05], foil: [0.6, 0.95], ribbon: [0.5, 0.7] };
    const FACING = { lid: 1, front: 0.6, side: 0.3, bow: 0.8 };
    /**
     * Paints the presents at the back or in front. Or, given `sheen`, a mask of how much of the lights' glow each part
     * of them gives back (0 soft, 1 glint): white, as see-through as it is dull, each part covering what it hides.
     */
    function paintPresents(s: CanvasRenderingContext2D, back: boolean, sheen?: 0 | 1) {
        const mask = sheen !== undefined;
        boxes()
            .filter((b) => isBack(b) === back)
            .forEach((b) => {
                const { x, y, bw, bh, dx, dy, col, rib } = b;
                const Lx = x - bw / 2,
                    Rx = x + bw / 2,
                    T = y - bh;
                const wrap = FOIL.has(col) ? SHEEN.foil : SHEEN.paper;
                /** The fill: the colour itself, or in a mask the part's sheen. */
                const fillOf = (colour: string, stuff: number[], face: keyof typeof FACING) =>
                    mask ? `rgba(255,255,255,${stuff[sheen] * FACING[face]})` : colour;
                /** Fills a shape; in a mask, first clearing what it covers so it replaces rather than adds. */
                const put = (trace: () => void, fill: string) => {
                    s.beginPath();
                    trace();
                    if (mask) {
                        s.globalCompositeOperation = 'destination-out';
                        s.fillStyle = '#000';
                        s.fill();
                        s.globalCompositeOperation = 'source-over';
                    }
                    s.fillStyle = fill;
                    s.fill();
                };
                const poly = (pts: number[]) => () => {
                    s.moveTo(pts[0], pts[1]);
                    for (let i = 2; i < pts.length; i += 2) s.lineTo(pts[i], pts[i + 1]);
                    s.closePath();
                };
                const quad = (pts: number[], fill: string) => put(poly(pts), fill);
                const front = [Lx, y, Rx, y, Rx, T, Lx, T],
                    side = [Rx, y, Rx + dx, y + dy, Rx + dx, T + dy, Rx, T],
                    lid = [Lx, T, Rx, T, Rx + dx, T + dy, Lx + dx, T + dy];
                if (!mask) {
                    s.fillStyle = 'rgba(80,100,130,0.25)';
                    s.beginPath();
                    s.ellipse(x + dx * 0.4, y + 1, bw * 0.62, bw * 0.1, 0, 0, Math.PI * 2);
                    s.fill();
                }
                quad(front, fillOf(col, wrap, 'front'));
                quad(side, fillOf(shade(col, -0.3), wrap, 'side'));
                quad(lid, fillOf(shade(col, 0.2), wrap, 'lid'));
                // The ribbon round both ways and crossing on the lid.
                const rw = Math.max(2, bw * 0.12);
                quad([x - rw / 2, y, x + rw / 2, y, x + rw / 2, T, x - rw / 2, T], fillOf(rib, SHEEN.ribbon, 'front'));
                // And the other way, round the middle of its depth: across the lid and down the side.
                const h = rw / 2 / (bw * 0.55),
                    u0 = 0.5 - h,
                    u1 = 0.5 + h;
                quad(
                    [
                        Rx + dx * u0,
                        y + dy * u0,
                        Rx + dx * u1,
                        y + dy * u1,
                        Rx + dx * u1,
                        T + dy * u1,
                        Rx + dx * u0,
                        T + dy * u0,
                    ],
                    fillOf(shade(rib, -0.25), SHEEN.ribbon, 'side'),
                );
                quad(
                    [x - rw / 2, T, x + rw / 2, T, x + rw / 2 + dx, T + dy, x - rw / 2 + dx, T + dy],
                    fillOf(shade(rib, 0.15), SHEEN.ribbon, 'lid'),
                );
                quad(
                    [
                        Lx + dx * u0,
                        T + dy * u0,
                        Rx + dx * u0,
                        T + dy * u0,
                        Rx + dx * u1,
                        T + dy * u1,
                        Lx + dx * u1,
                        T + dy * u1,
                    ],
                    fillOf(shade(rib, 0.15), SHEEN.ribbon, 'lid'),
                );
                if (!mask) {
                    // A little shading: the front darkening towards the snow, the side further round from the light,
                    // and the lid's far edge in the shade of the boughs.
                    const shadeOver = (
                        pts: number[],
                        x0: number,
                        y0: number,
                        x1: number,
                        y1: number,
                        a: number,
                        z: number,
                    ) => {
                        const gr = s.createLinearGradient(x0, y0, x1, y1);
                        gr.addColorStop(0, `rgba(255,255,255,${a})`);
                        gr.addColorStop(0.45, 'rgba(0,0,0,0)');
                        gr.addColorStop(1, `rgba(10,14,30,${z})`);
                        s.beginPath();
                        poly(pts)();
                        s.fillStyle = gr;
                        s.fill();
                    };
                    shadeOver(front, x, T, x, y, 0.07, 0.24);
                    shadeOver(side, Rx, T, Rx + dx, y + dy, 0, 0.22);
                    shadeOver(lid, x, T, x + dx, T + dy, 0.06, 0.12);
                }
                // The bow: two loops, two tails and a knot.
                const [bx, by] = bowAt(b);
                const bowFill = fillOf(rib, SHEEN.ribbon, 'bow');
                s.strokeStyle = shade(rib, -0.35);
                s.lineWidth = Math.max(0.6, bw * 0.012);
                for (const sd of [-1, 1]) {
                    put(() => {
                        s.moveTo(bx, by);
                        s.lineTo(bx + sd * bw * 0.1, by + bw * 0.13);
                        s.lineTo(bx + sd * bw * 0.05, by + bw * 0.13);
                        s.closePath();
                    }, bowFill);
                    put(
                        () =>
                            s.ellipse(
                                bx + sd * bw * 0.12,
                                by - bw * 0.07,
                                bw * 0.13,
                                bw * 0.075,
                                sd * 0.45,
                                0,
                                Math.PI * 2,
                            ),
                        bowFill,
                    );
                    if (!mask) s.stroke();
                }
                put(() => s.arc(bx, by - bw * 0.02, Math.max(1.5, bw * 0.045), 0, Math.PI * 2), bowFill);
                if (mask) return;
                s.stroke();
                s.strokeStyle = 'rgba(30,20,10,0.25)';
                s.lineWidth = 0.6;
                s.strokeRect(Lx, T, bw, bh);
            });
    }

    // ---- The snow patch, as in the home page's scenes: an oval of mottled snow fading out at its edges, with a long
    // bank of snow across it, low on the left and building up to the right.
    function paintGround(s: CanvasRenderingContext2D, isNight: boolean) {
        const { x: gx, y: gy, rx, ry } = L.ground;
        const c = canvas((rx + 12) * 2 * dpr, (ry + 12) * 2 * dpr);
        const p = ctx2d(c);
        p.scale(dpr, dpr);
        p.translate(rx + 12, ry + 12);
        p.fillStyle = '#e6eff8';
        p.beginPath();
        p.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        p.fill();
        // Mottling, squashed flat as if seen at a low angle.
        const k = rx / 310;
        for (let i = 0; i < 170; i++) {
            const x = rand(-rx, rx),
                y = rand(-ry, ry),
                r = rand(8, 36) * k,
                col = pick(['#ffffff', '#d0deec', '#dde8f3']);
            p.save();
            p.translate(x, y);
            p.scale(1, 0.42);
            const rg = p.createRadialGradient(0, 0, 0, 0, 0, r);
            rg.addColorStop(0, col);
            rg.addColorStop(1, col + '00');
            p.globalAlpha = 0.5;
            p.fillStyle = rg;
            p.beginPath();
            p.arc(0, 0, r, 0, Math.PI * 2);
            p.fill();
            p.restore();
        }
        const lg = p.createLinearGradient(0, -ry, 0, ry);
        lg.addColorStop(0, 'rgba(255,255,255,0.35)');
        lg.addColorStop(1, 'rgba(120,150,190,0.16)');
        p.fillStyle = lg;
        p.fillRect(-rx - 12, -ry - 12, (rx + 12) * 2, (ry + 12) * 2);
        // The bank, behind the tree.
        p.beginPath();
        p.moveTo(-rx * 0.85, -ry * 0.2);
        for (let i = 0; i <= 50; i++) {
            const u = i / 50,
                x = lerp(-rx * 0.85, rx * 0.88, u);
            const hgt =
                ry * (0.08 + 0.55 * Math.pow(u, 1.6)) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), 0.5);
            p.lineTo(x, -ry * 0.2 - hgt + Math.sin(u * 9) * ry * 0.02);
        }
        p.lineTo(rx * 0.88, -ry * 0.2);
        p.closePath();
        const bg = p.createLinearGradient(0, -ry * 0.85, 0, -ry * 0.15);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.6, '#eef4fa');
        bg.addColorStop(1, 'rgba(214,226,240,0)');
        p.fillStyle = bg;
        p.fill();
        p.strokeStyle = 'rgba(150,175,205,0.45)';
        p.lineWidth = 1;
        p.stroke();
        // Fade it out towards the edge of the oval.
        p.globalCompositeOperation = 'destination-in';
        p.save();
        p.scale(1, ry / rx);
        const mg = p.createRadialGradient(0, 0, 0, 0, 0, rx);
        mg.addColorStop(0, 'rgba(0,0,0,1)');
        mg.addColorStop(0.5, 'rgba(0,0,0,0.96)');
        mg.addColorStop(0.78, 'rgba(0,0,0,0.55)');
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        p.fillStyle = mg;
        p.fillRect(-rx, -rx, rx * 2, rx * 2);
        p.restore();
        if (isNight) {
            // Blue-grey at night.
            p.globalCompositeOperation = 'source-atop';
            p.fillStyle = 'rgba(5,9,28,0.8)';
            p.fillRect(-rx - 12, -ry - 12, (rx + 12) * 2, (ry + 12) * 2);
        }
        s.drawImage(c, gx - rx - 12, gy - ry - 12, (rx + 12) * 2, (ry + 12) * 2);
        // The tree's shadow round its foot.
        const sg = s.createRadialGradient(gx, L.foot, 0, gx, L.foot, L.hw * 1.1);
        sg.addColorStop(0, isNight ? 'rgba(10,18,44,0.4)' : 'rgba(80,105,140,0.3)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        s.save();
        s.translate(gx, L.foot);
        s.scale(1, 0.2);
        s.translate(-gx, -L.foot);
        s.fillStyle = sg;
        s.beginPath();
        s.arc(gx, L.foot, L.hw * 1.1, 0, Math.PI * 2);
        s.fill();
        s.restore();
    }

    /** The presents in front, by day or by night. */
    function paintFront(isNight: boolean) {
        const c = canvas(L.w * dpr, L.h * dpr);
        const s = ctx2d(c);
        s.scale(dpr, dpr);
        paintPresents(s, false);
        if (isNight) {
            s.globalCompositeOperation = 'source-atop';
            s.fillStyle = 'rgba(8,16,44,0.62)';
            s.fillRect(0, 0, L.w, L.h);
        }
        return c;
    }

    /** The baubles on their own, by day or by night. */
    function paintDecos(isNight: boolean, decos: Deco[]) {
        const c = canvas(L.w * dpr, L.h * dpr);
        const s = ctx2d(c);
        s.scale(dpr, dpr);
        decos.forEach((d) => paintDeco(s, d));
        if (isNight) {
            s.globalCompositeOperation = 'source-atop';
            // Less than the needles: glass among the lights stays brighter.
            s.fillStyle = 'rgba(8,16,44,0.4)';
            s.fillRect(0, 0, L.w, L.h);
        }
        return c;
    }

    /** Paints the snow patch, the tree, its decorations and the presents into a picture, by day or by night. */
    function paintScene(isNight: boolean, fronds: Frond[]) {
        const c = canvas(L.w * dpr, L.h * dpr);
        const s = ctx2d(c);
        s.scale(dpr, dpr);
        paintGround(s, isNight);
        // The tree and what is round it on their own, so night can darken them without touching the snow.
        const t = canvas(L.w * dpr, L.h * dpr);
        const tc = ctx2d(t);
        tc.scale(dpr, dpr);
        paintPresents(tc, true);
        paintTree(tc, fronds);
        if (isNight) {
            tc.globalCompositeOperation = 'source-atop';
            tc.fillStyle = 'rgba(8,16,44,0.62)';
            tc.fillRect(0, 0, L.w, L.h);
        }
        s.setTransform(1, 0, 0, 1, 0, 0);
        s.drawImage(t, 0, 0);
        return c;
    }

    /** The masks of how much of the lights' glow the presents give back (see paintPresents), soft and in glints. */
    function paintSheen(fronds: Frond[], decos: Deco[]) {
        let x0 = Infinity,
            y0 = Infinity,
            x1 = -Infinity,
            y1 = -Infinity;
        boxes().forEach(({ x, y, bw, bh, dx, dy }) => {
            x0 = Math.min(x0, x - bw / 2 - 2);
            x1 = Math.max(x1, x + bw / 2 + dx + 2);
            y0 = Math.min(y0, y - bh + dy - bw * 0.25);
            y1 = Math.max(y1, y + 2);
        });
        const X = Math.floor(x0 * dpr),
            Y = Math.floor(y0 * dpr),
            W = Math.ceil(x1 * dpr) - X,
            H = Math.ceil(y1 * dpr) - Y;
        sheenAt = { x: X, y: Y };
        const make = () => {
            const s = ctx2d(canvas(W, H));
            s.setTransform(dpr, 0, 0, dpr, -X, -Y);
            return s;
        };
        sheenMasks = ([0, 1] as const).map((k) => {
            const s = make();
            paintPresents(s, true, k);
            // The boughs and their baubles hide the tops of those at the back.
            s.globalCompositeOperation = 'destination-out';
            paintTree(s, fronds);
            decos.forEach((d) => paintDeco(s, d));
            s.globalCompositeOperation = 'source-over';
            paintPresents(s, false, k);
            return s.canvas;
        });
        sheenLayer = make();
    }

    // ---- Where the snow settles: in caps on top of the sprays on the near side. Only on sprays that show: a map of which spray is in front at each pixel says which those are.
    function placeSnow(fronds: Frond[], decos: Deco[]) {
        const { w, h } = L;
        const OCCLUDE = 65535;
        const ids = canvas(w, h);
        const ic = ctx2d(ids, true);
        const fillId = (id: number) => (ic.fillStyle = `rgb(${id & 255},${id >> 8},0)`);
        const poly = (pts: Pt[]) => {
            ic.beginPath();
            pts.forEach(([x, y], i) => (i ? ic.lineTo(x, y) : ic.moveTo(x, y)));
            ic.closePath();
            ic.fill();
        };
        const bx = boxes();
        const lidIds = bx.map((_, i) => fronds.length + 2 + i);
        const present = (b: Box, i: number) => {
            fillId(OCCLUDE);
            ic.fillRect(b.x - b.bw / 2, b.y - b.bh, b.bw + b.dx, b.bh + 2);
            fillId(lidIds[i]);
            poly(lidOf(b));
        };
        bx.forEach((b, i) => isBack(b) && present(b, i));
        fillId(1);
        ic.fillRect(L.cx - L.hw * 0.04, L.top, L.hw * 0.08, L.foot - L.top);
        fronds.forEach((fr) => {
            fillId(fr.id);
            poly(fr.outline);
        });
        fillId(OCCLUDE);
        decos.forEach((d) => {
            ic.beginPath();
            ic.ellipse(d.x, d.y + d.r * 0.3, d.r * 1.25, d.r * 1.7, 0, 0, Math.PI * 2);
            ic.fill();
        });
        bx.forEach((b, i) => !isBack(b) && present(b, i));
        const data = ic.getImageData(0, 0, w, h).data;
        const idAt = (x: number, y: number) => {
            const xi = Math.round(x),
                yi = Math.round(y);
            if (xi < 0 || yi < 0 || xi >= w || yi >= h) return -1;
            const i = (yi * w + xi) * 4;
            return data[i + 3] === 255 && data[i + 2] === 0 ? data[i] + data[i + 1] * 256 : -1;
        };
        const out: SnowSpot[] = [];
        const near = new Map<number, SnowSpot[]>();
        fronds.forEach((p) => {
            if (p.z < -0.05 || Math.random() > 0.35) return;
            const sw = p.len * rand(0.45, 0.65);
            const x = p.x + p.dx * p.len * 0.05,
                y = p.y - p.len * 0.08;
            if (idAt(x, y + p.len * 0.1) !== p.id) return;
            const cx = Math.floor(x / 32),
                cy = Math.floor(y / 32);
            for (let i = -1; i <= 1; i++)
                for (let j = -1; j <= 1; j++) {
                    const cell = near.get((cx + i) * 4096 + cy + j);
                    if (cell?.some((o) => Math.abs(o.x - x) < sw * 0.55 && Math.abs(o.y - y) < sw * 0.25)) return;
                }
            const o: SnowSpot = {
                x,
                y,
                w: sw,
                h: p.len * rand(0.13, 0.19),
                // Tilted a little with the bough, its outer end lower (and never turned over).
                a: Math.abs(p.dx) > 0.3 ? Math.sign(p.dx) * Math.atan2(p.dy * 0.35, Math.abs(p.dx)) * 0.6 : 0,
                // Nearer boughs catch a little more.
                rate: rand(0.6, 1.3) * (0.7 + 0.4 * p.z),
                amt: 0,
                v: Math.floor(Math.random() * 4),
            };
            out.push(o);
            const key = cx * 4096 + cy;
            const cell = near.get(key);
            if (cell) cell.push(o);
            else near.set(key, [o]);
        });
        out.forEach((o) => (o.amt = clamp01(snowLevel * rand(0.7, 1.3))));
        spots = out;
        snowGrid = new Map();
        out.forEach((o) => {
            const key = Math.floor(o.x / 24) * 4096 + Math.floor(o.y / 24);
            const cell = snowGrid.get(key);
            if (cell) cell.push(o);
            else snowGrid.set(key, [o]);
        });
    }

    /**
     * The lights: one string spiralling down the tree, its bulbs evenly spaced along the lead (round the back too, so as
     * many to a length of lead at the narrow top as at the wide bottom), hanging where it swags between them.
     */
    function placeLights() {
        const TURNS = 5,
            BULBS_ON_LEAD = 70;
        // The lead, finely: its 3D path round the cone, and how far along it each point is.
        const N = 2000;
        const path: { x: number; y: number; z: number; R: number; d: number }[] = [];
        let d = 0;
        for (let i = 0; i <= N; i++) {
            const f = i / N;
            const y = L.top + (L.hem - L.top) * (0.09 + f * 0.86);
            const th = f * TURNS * Math.PI * 2 + 0.6;
            const R = coneAt(y) * 0.86;
            const p = { x: R * Math.sin(th), y, z: Math.cos(th), R, d: 0 };
            if (i) {
                const q = path[i - 1];
                d += Math.hypot(p.x - q.x, p.y - q.y, p.z * p.R - q.z * q.R);
            }
            p.d = d;
            path.push(p);
        }
        const gap = d / BULBS_ON_LEAD;
        bulbs = [];
        wire = [];
        let run: Pt[] = [];
        let n = 0,
            next = gap * 0.5;
        path.forEach((p) => {
            // A swag between each pair of bulbs.
            const frac = ((p.d - gap * 0.5) / gap) % 1;
            const sag = Math.sin(Math.PI * Math.max(0, frac)) * L.hw * 0.04;
            const x = L.cx + p.x,
                y = p.y + p.z * p.R * ELEV + sag;
            if (p.z > 0.08) run.push([x, y]);
            else if (run.length) {
                wire.push(run);
                run = [];
            }
            if (p.d >= next) {
                next += gap;
                if (p.z > 0.12) {
                    bulbs.push({
                        x,
                        y,
                        a: rand(-0.35, 0.35),
                        n,
                        u: 1 - p.d / d,
                        col: n % BULBS.length,
                        ph: rand(0, 6.3),
                        f1: rand(-0.3, 0.3),
                    });
                    n++;
                }
            }
        });
        if (run.length) wire.push(run);
        // Two more on a short loop of lead at the very top, midway between the highest bulb and the star.
        const highest = Math.min(...bulbs.map((p) => p.y)),
            y = (highest + L.star.y + L.star.r * 0.8) / 2,
            dxTop = Math.max(L.hw * 0.035, coneAt(y) * 0.6),
            loop: Pt[] = [];
        for (let i = 0; i <= 12; i++) {
            const u = i / 12;
            loop.push([L.cx + lerp(-dxTop, dxTop, u), y + Math.sin(Math.PI * u) * L.hw * 0.025]);
        }
        wire.push(loop);
        [-1, 1].forEach((sd, i) => {
            bulbs.push({
                x: L.cx + sd * dxTop,
                y,
                a: sd * 0.25,
                n,
                u: 1,
                // Red and green, so the pair don't look alike.
                col: i ? 1 : 0,
                ph: rand(0, 6.3),
                f1: rand(-0.3, 0.3),
            });
            n++;
        });
    }

    // Sprites, drawn once: each colour's glow and its lit bulb (as on the home page), a soft snowflake and the star.
    function paintSprites() {
        const R = 8 * Math.min(2, dpr);
        bulbArt = BULBS.map((col) => {
            const glow = canvas(18 * R, 18 * R);
            const g1 = ctx2d(glow);
            const gg = g1.createRadialGradient(9 * R, 9 * R, 0, 9 * R, 9 * R, 9 * R);
            gg.addColorStop(0, `rgba(${col},0.75)`);
            gg.addColorStop(1, `rgba(${col},0)`);
            g1.fillStyle = gg;
            g1.fillRect(0, 0, 18 * R, 18 * R);
            const bulb = canvas(8 * R, 14 * R);
            const g2 = ctx2d(bulb);
            g2.scale(R, R);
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
            return { glow, bulb };
        });
        capArt = [false, true].map(paintCaps);
        flakeArt = canvas(32, 32);
        const fg = ctx2d(flakeArt);
        const gr = fg.createRadialGradient(16, 16, 0, 16, 16, 16);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.45, 'rgba(255,255,255,0.9)');
        gr.addColorStop(0.7, 'rgba(225,235,248,0.35)');
        gr.addColorStop(1, 'rgba(200,215,235,0)');
        fg.fillStyle = gr;
        fg.fillRect(0, 0, 32, 32);
        starArt = paintStar();
    }

    /** The star on top: a classic five-pointed gold star, each point bevelled into a lit half and a shaded half. */
    function paintStar() {
        const r = L.star.r;
        const size = r * 2.2 * dpr;
        const c = canvas(size, size);
        const s = ctx2d(c);
        s.translate(size / 2, size / 2);
        s.scale(dpr, dpr);
        const inner = r * 0.42;
        const pt = (i: number, rad: number): Pt => {
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            return [Math.cos(a) * rad, Math.sin(a) * rad];
        };
        s.beginPath();
        for (let i = 0; i < 10; i++) s.lineTo(...pt(i, i % 2 ? inner : r));
        s.closePath();
        s.fillStyle = '#8a5a10';
        s.fill();
        s.lineJoin = 'round';
        s.lineWidth = r * 0.08;
        s.strokeStyle = '#a8741a';
        s.stroke();
        for (let i = 0; i < 10; i += 2) {
            const tip = pt(i, r * 0.97);
            for (const side of [-1, 1]) {
                const notch = pt(i + side, inner * 0.97);
                // Light from the upper left: the facet facing it pale gold, the other deeper.
                const mx = (tip[0] + notch[0]) / 2,
                    my = (tip[1] + notch[1]) / 2;
                const lit = clamp01(0.5 - (mx * 0.7 + my * 0.7) / r);
                const gr = s.createLinearGradient(0, 0, tip[0], tip[1]);
                gr.addColorStop(0, rgba(mixRGB([255, 236, 150], [255, 250, 220], lit)));
                gr.addColorStop(1, rgba(mixRGB([200, 130, 20], [255, 214, 90], lit)));
                s.fillStyle = gr;
                s.beginPath();
                s.moveTo(0, 0);
                s.lineTo(...tip);
                s.lineTo(...notch);
                s.closePath();
                s.fill();
            }
        }
        const hg = s.createRadialGradient(0, 0, 0, 0, 0, r * 0.4);
        hg.addColorStop(0, 'rgba(255,255,240,0.9)');
        hg.addColorStop(1, 'rgba(255,250,220,0)');
        s.fillStyle = hg;
        s.beginPath();
        s.arc(0, 0, r * 0.4, 0, Math.PI * 2);
        s.fill();
        return c;
    }

    // ---- Falling snow, near and far.
    function makeFlakes() {
        const n = Math.round(Math.max(60, Math.min(190, (L.w * L.h) / 8000)));
        flakes = Array.from({ length: n }, () => flake(true));
    }
    function flake(anywhere: boolean): Flake {
        const layer = pick([0, 0, 1, 1, 1, 2] as const);
        const k = Math.min(1.5, Math.max(0.7, Math.min(L.w, L.h) / 700));
        const x = rand(-20, L.w + 20);
        const { x: gx, y: gy, rx, ry } = L.ground;
        const u = (x - gx) / rx;
        // As in the home page's scenes, nothing falls below the land: over the patch a flake settles on it, and off to
        // either side it melts away at the land's level.
        const land = rand(-0.85, 0.9);
        const landY =
            Math.abs(u) < 0.9
                ? gy + ry * Math.sqrt(1 - u * u) * (layer === 0 ? -Math.abs(land) : land)
                : gy + land * ry * 0.3;
        return {
            x,
            y: anywhere ? rand(-20, landY) : rand(-40, -8),
            r: [rand(0.8, 1.5), rand(1.4, 2.4), rand(2.6, 4)][layer] * k,
            vy: [rand(14, 22), rand(22, 34), rand(36, 52)][layer] * k,
            sway: rand(6, 16) * k,
            ph: rand(0, 6.3),
            layer,
            landY,
        };
    }

    function build() {
        const box = view.parentElement ?? view;
        const w = box.clientWidth || window.innerWidth,
            h = box.clientHeight || window.innerHeight;
        // At most twice the screen's resolution, and no more than about 3.5 million pixels in all.
        dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.5e6 / (w * h)));
        view.width = Math.round(w * dpr);
        view.height = Math.round(h * dpr);
        // Held at the size it was drawn for: when the screen changes size (a phone's toolbar coming or going) it is
        // cropped or bordered by the card until it is drawn again, never stretched.
        view.style.width = `${w}px`;
        view.style.height = `${h}px`;
        L = layout(w, h, measure);
        const fronds = makeFronds();
        const decos = placeDecos();
        decoList = decos;
        scene = pair(paintScene(false, fronds), paintScene(true, fronds));
        front = pair(paintFront(false), paintFront(true));
        baubles = pair(paintDecos(false, decos), paintDecos(true, decos));
        paintSheen(fronds, decos);
        placeSnow(fronds, decos);
        placeLights();
        paintSprites();
        stars = Array.from({ length: Math.round(70 * Math.max(1, (w * h) / 900000)) }, () => ({
            x: rand(0, w),
            y: rand(0, L.ground.y - L.ground.ry) * Math.sqrt(Math.random()),
            r: rand(0.4, 1.3),
            ph: rand(0, 6.3),
        }));
        makeFlakes();
        onLayout?.(L.greeting, L.signature, w, h);
    }

    // ---- Fireworks, as on the home page's New Year scene: rockets with spark trails, then peony, willow, ring or
    // crackle bursts, drawn additively on the night sky. They rise from behind the far edge of the snow patch, and the
    // tree stands in front of them. They do not light the tree or the snow.
    const burst = (x: number, y: number, type: Rocket['type'], col: string) => {
        flashes.push({ x, y, age: 0 });
        const k = Math.max(0.6, Math.min(1.5, Math.min(L.w, L.h) / 700));
        const n = { peony: 160, willow: 110, ring: 90, crackle: 130 }[type];
        const tilt = rand(0, Math.PI),
            squash = rand(0.35, 0.7);
        for (let i = 0; i < n; i++) {
            let vx: number, vy: number;
            if (type === 'ring') {
                const a = (i / n) * Math.PI * 2,
                    sp = 210 * k;
                const rx = Math.cos(a) * sp,
                    ry = Math.sin(a) * sp * squash;
                vx = rx * Math.cos(tilt) - ry * Math.sin(tilt);
                vy = rx * Math.sin(tilt) + ry * Math.cos(tilt);
            } else {
                const a = rand(0, Math.PI * 2),
                    sp = (type === 'willow' ? 150 : 235) * k * (0.35 + 0.65 * Math.cbrt(Math.random()));
                vx = Math.cos(a) * sp;
                vy = Math.sin(a) * sp;
            }
            const willow = type === 'willow';
            sparks.push({
                x,
                y,
                vx,
                vy,
                age: 0,
                ph: rand(0, 6.3),
                life: willow ? rand(2.4, 3.2) : rand(1.3, 2.0),
                drag: willow ? 2.0 : 1.5,
                grav: (willow ? 38 : 65) * k,
                col: willow ? '255,196,92' : col,
                size: willow ? 1.6 : 2.1,
                crackle: type === 'crackle',
                trail: willow ? 0.09 : 0.045,
            });
        }
    };
    const launch = () => {
        const x1 = rand(L.w * 0.06, L.w * 0.94);
        const { x: gx, rx } = L.ground;
        rockets.push({
            x0: Math.max(gx - rx * 0.85, Math.min(gx + rx * 0.85, x1 + rand(-50, 50))),
            x1,
            y1: rand(L.h * 0.08, L.h * 0.45),
            age: 0,
            dur: rand(0.8, 1.15),
            type: pick(['peony', 'peony', 'willow', 'ring', 'crackle'] as const),
            col: pick(FIRE),
        });
    };
    const stepFireworks = (dt: number) => {
        const { x: gx, y: gy, rx, ry } = L.ground;
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        // Nothing shows in front of the snow: rockets rise from behind its far edge, and sparks that fall that low drop
        // out of sight behind it.
        g.beginPath();
        g.rect(0, 0, L.w, L.h);
        g.ellipse(gx, gy, rx * 0.97, ry * 0.92, 0, 0, Math.PI * 2);
        g.clip('evenodd');
        rockets.forEach((r) => {
            r.age += dt;
            const u = (r.x0 - gx) / rx;
            const y0 = gy - ry * 0.85 * Math.sqrt(Math.max(0, 1 - u * u));
            const f = clamp01(r.age / r.dur),
                x = lerp(r.x0, r.x1, f),
                y = lerp(y0, r.y1, easeOut(f));
            sparks.push({
                x,
                y,
                vx: rand(-15, 15),
                vy: rand(20, 50),
                age: 0,
                life: rand(0.3, 0.6),
                drag: 2,
                grav: 30,
                col: '255,190,120',
                size: 1.4,
                trail: 0.02,
                ph: 0,
            });
            g.fillStyle = 'rgba(255,230,190,0.9)';
            g.beginPath();
            g.arc(x, y, 1.8, 0, Math.PI * 2);
            g.fill();
            if (f >= 1) {
                r.done = true;
                burst(x, y, r.type, r.col);
            }
        });
        rockets = rockets.filter((r) => !r.done);
        flashes.forEach((fl) => {
            fl.age += dt;
            const a = 1 - fl.age / 0.3;
            if (a <= 0) return;
            const gr = g.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, 70);
            gr.addColorStop(0, `rgba(255,250,235,${0.45 * a * a})`);
            gr.addColorStop(1, 'rgba(255,240,200,0)');
            g.fillStyle = gr;
            g.fillRect(fl.x - 70, fl.y - 70, 140, 140);
        });
        flashes = flashes.filter((fl) => fl.age < 0.3);
        // Batched: one path per colour, size and step of brightness.
        const born: Spark[] = [],
            batch = new Map<string, number[]>();
        sparks.forEach((p) => {
            p.age += dt;
            const k = Math.exp(-p.drag * dt);
            p.vx *= k;
            p.vy = p.vy * k + p.grav * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            let a = Math.pow(clamp01(1 - p.age / p.life), 1.2);
            if (p.age > p.life * 0.55) a *= 0.55 + 0.45 * Math.sin(p.age * 38 + p.ph);
            if (p.crackle && !p.popped && p.age > p.life * 0.7) {
                p.popped = true;
                for (let i = 0; i < 2; i++)
                    born.push({
                        x: p.x,
                        y: p.y,
                        vx: rand(-40, 40),
                        vy: rand(-40, 40),
                        age: 0,
                        life: 0.18,
                        drag: 3,
                        grav: 0,
                        col: '255,255,255',
                        size: 2.4,
                        trail: 0.01,
                        ph: 0,
                    });
                p.age = p.life;
            }
            const q = Math.round(a * 10);
            if (q <= 0) return;
            const key = p.col + '|' + p.size + '|' + q;
            let b = batch.get(key);
            if (!b) batch.set(key, (b = []));
            b.push(p.x - p.vx * p.trail, p.y - p.vy * p.trail, p.x, p.y);
        });
        batch.forEach((b, key) => {
            const [col, size, q] = key.split('|');
            g.strokeStyle = `rgba(${col},${+q / 10})`;
            g.lineWidth = +size;
            g.beginPath();
            for (let i = 0; i < b.length; i += 4) {
                g.moveTo(b[i], b[i + 1]);
                g.lineTo(b[i + 2], b[i + 3]);
            }
            g.stroke();
        });
        sparks = sparks.filter((p) => p.age < p.life).concat(born);
        g.restore();
    };

    // ---- The lights' patterns, in turn, each blending into the next over two seconds: the home page's twinkle, a wave
    // running up the string, a chase in threes, each colour in turn, a gentle sparkle, and all on, breathing. Kept
    // slow, for anyone sensitive to flashing: no bulb changes faster than over a second or so.
    const PATS: [number, number][] = [
        [0, 10],
        [1, 9],
        [2, 8],
        [3, 9],
        [4, 9],
        [5, 7],
    ];
    const CYCLE = PATS.reduce((sum, [, d]) => sum + d, 0);
    const hash = (a: number, b: number) => {
        const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
        return s - Math.floor(s);
    };
    const pat = (i: number, p: Bulb, t: number) => {
        if (i === 0) {
            const u = ((((t * 0.8 + p.n * 0.09 + p.f1) / 3 - (p.n % 3)) % 3) + 3) % 3;
            return 1 - 0.55 * (u < 1 ? smooth(u / 0.3) * smooth((1 - u) / 0.3) : 0);
        }
        if (i === 1) return 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (p.u * 3 - t * 0.15)));
        if (i === 2) {
            // Each bulb in turn, in threes, a step every second and a half, easing from one to the next.
            const f = t * 0.7,
                e = f % 1,
                k = (((p.n - Math.floor(f)) % 3) + 3) % 3;
            return k === 0 ? 1 - 0.6 * smooth((e - 0.4) / 0.6) : k === 1 ? 0.4 + 0.6 * smooth((e - 0.4) / 0.6) : 0.4;
        }
        if (i === 3)
            return 0.3 + 0.75 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * (t * 0.15 - p.col / BULBS.length)), 3);
        if (i === 4) {
            // A few bulbs at a time swell up and fade back, over a second.
            const v = t * 1.0 + p.f1 * 3,
                step = Math.floor(v);
            return 0.5 + 0.75 * (hash(p.n, step) > 0.78 ? Math.sin(Math.PI * (v - step)) : 0);
        }
        return 0.88 + 0.12 * Math.sin(t * 0.9 + p.u * 2);
    };
    const bulbBright = (p: Bulb, t: number) => {
        if (still) return 1;
        let tc = t % CYCLE,
            cur = 0;
        while (tc >= PATS[cur][1]) {
            tc -= PATS[cur][1];
            cur++;
        }
        const nxt = (cur + 1) % PATS.length,
            mix = smooth((tc - (PATS[cur][1] - 2)) / 2);
        return mix > 0 ? pat(cur, p, t) * (1 - mix) + pat(nxt, p, t) * mix : pat(cur, p, t);
    };

    /**
     * A day picture and its night picture, trimmed to the part of the screen either has anything in (most of each is
     * empty), so each frame fills as few pixels as it can. The part is found on a small copy, with a margin.
     */
    function pair(day: HTMLCanvasElement, night: HTMLCanvasElement): Pair {
        const S = 8,
            sw = Math.ceil(day.width / S),
            sh = Math.ceil(day.height / S);
        const small = ctx2d(canvas(sw, sh), true);
        let x0 = sw,
            y0 = sh,
            x1 = -1,
            y1 = -1;
        [day, night].forEach((c) => {
            small.clearRect(0, 0, sw, sh);
            small.drawImage(c, 0, 0, sw, sh);
            const d = small.getImageData(0, 0, sw, sh).data;
            for (let y = 0; y < sh; y++)
                for (let x = 0; x < sw; x++)
                    if (d[(y * sw + x) * 4 + 3]) {
                        x0 = Math.min(x0, x);
                        x1 = Math.max(x1, x);
                        y0 = Math.min(y0, y);
                        y1 = Math.max(y1, y);
                    }
        });
        if (x1 < 0) x0 = y0 = x1 = y1 = 0;
        const X = Math.max(0, (x0 - 1) * S),
            Y = Math.max(0, (y0 - 1) * S),
            W = Math.min(day.width, (x1 + 2) * S) - X,
            H = Math.min(day.height, (y1 + 2) * S) - Y;
        const cut = (c: HTMLCanvasElement) => {
            const out = canvas(W, H);
            ctx2d(out).drawImage(c, -X, -Y);
            return out;
        };
        return { day: cut(day), night: cut(night), x: X, y: Y, mix: ctx2d(canvas(W, H)) };
    }

    /**
     * Draws a pair n of the way from day to night. Mixed on their own first and then drawn, so the soft edges of the
     * snow patch (partly see-through) change as smoothly as the rest.
     */
    function blend({ day, night, x, y, mix }: Pair, n: number) {
        if (n <= 0 || n >= 1) {
            g.drawImage(n <= 0 ? day : night, x, y);
            return;
        }
        mix.globalCompositeOperation = 'copy';
        mix.globalAlpha = 1 - n;
        mix.drawImage(day, 0, 0);
        // Added, not laid over: (1 - n) of one and n of the other, see-through parts included.
        mix.globalCompositeOperation = 'lighter';
        mix.globalAlpha = n;
        mix.drawImage(night, 0, 0);
        g.drawImage(mix.canvas, x, y);
    }

    // ---- Each frame.
    let t = 0;
    let wasNight = false;
    /** How far into night it is (0 day, 1 night), and whether it is the night phase. */
    const nightAt = (time: number): [number, boolean] => {
        // Day holds, then changes to night (the night phase, and its greeting, start as the change does), night holds
        // for as long once it has fully come in, then changes back.
        const c = time % CYCLE_DN,
            isNight = c >= PHASE && c < 2 * PHASE + FADE;
        if (still) return [isNight ? 1 : 0, isNight];
        // Eased gently at both ends, so the sky and the land slide from one to the other.
        const ease = (x: number) => {
            x = clamp01(x);
            return x * x * x * (x * (6 * x - 15) + 10);
        };
        return [
            c < PHASE
                ? 0
                : c < PHASE + FADE
                  ? ease((c - PHASE) / FADE)
                  : isNight
                    ? 1
                    : 1 - ease((c - 2 * PHASE - FADE) / FADE),
            isNight,
        ];
    };
    function frame(dt: number) {
        if (!still) t += dt;
        const [n, isNight] = nightAt(t);
        if (isNight !== wasNight) {
            wasNight = isNight;
            onPhase?.(isNight);
        }
        const { w, h } = L;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 1;

        // The sky: day fading to night, and the stars out, twinkling, as in the scenes.
        const hz = (L.ground.y - L.ground.ry * 0.55) / h;
        const skyOf = (stops: [string, number][]) => {
            const gr = g.createLinearGradient(0, 0, 0, h);
            stops.forEach(([c, at]) => gr.addColorStop(at <= 1 ? at * hz : hz + (at - 1) * (1 - hz), c));
            return gr;
        };
        // Only the sky that shows: by full night the day sky is wholly covered.
        if (n < 1) {
            g.fillStyle = skyOf(SKY_DAY);
            g.fillRect(0, 0, w, h);
        }
        if (n > 0) {
            g.globalAlpha = n;
            g.fillStyle = skyOf(SKY_NIGHT);
            g.fillRect(0, 0, w, h);
            // Batched in a few steps of brightness.
            const dots = Array.from({ length: 5 }, () => new Path2D());
            stars.forEach((st) => {
                const a = 0.45 + 0.4 * Math.sin((still ? 0 : t) * 1.5 + st.ph);
                const d = dots[Math.min(4, Math.floor(((a - 0.05) / 0.8) * 5))];
                d.moveTo(st.x + st.r, st.y);
                d.arc(st.x, st.y, st.r, 0, Math.PI * 2);
            });
            g.fillStyle = '#fff';
            dots.forEach((d, i) => {
                g.globalAlpha = n * (0.13 + 0.16 * i);
                g.fill(d);
            });
            g.globalAlpha = 1;
        }
        drawFlakes(dt, 0, n);
        const tc = t % CYCLE_DN;
        if (!still && isNight && tc >= PHASE + FIREWORKS_IN && tc < 2 * PHASE + FADE - 2 && t >= nextRocket) {
            launch();
            nextRocket = t + rand(0.45, 0.9);
        }
        if (rockets.length || sparks.length || flashes.length) stepFireworks(dt);

        // The snow patch, the tree, its decorations and the presents.
        g.setTransform(1, 0, 0, 1, 0, 0);
        blend(scene, n);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);

        drawSnow(dt, n);
        light(dt);
        drawPools(n);
        drawLights(n);
        g.setTransform(1, 0, 0, 1, 0, 0);
        blend(baubles, n);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawBaubleLight(n);
        drawStar(n);
        g.setTransform(1, 0, 0, 1, 0, 0);
        blend(front, n);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawSheen(n);
        drawFlakes(dt, 1, n);
        drawFlakes(dt, 2, n);
    }

    // Snow settles at SNOW_FILL's pace and melts a little all the time, so it builds up to a steady covering rather than
    // without end; each flake that lands adds a little more, which then melts back.
    const SNOW_STEADY = 0.75;
    const settle = (amt: number, rate: number, dt: number) =>
        Math.min(1, Math.max(0, amt + ((dt * rate) / SNOW_FILL) * (1 - amt / SNOW_STEADY)));

    /**
     * Caps of snow, drawn once: four lumpy mounds, each a few soft heaps run together, bright on top, cool and shaded
     * underneath where it curls over the bough, with a faint shadow below. By day and by night.
     */
    function paintCaps(isNight: boolean) {
        const W = 160,
            H = 72;
        const LUMPS = [
            [
                [0.3, 0.62, 0.22],
                [0.55, 0.5, 0.3],
                [0.78, 0.64, 0.2],
            ],
            [
                [0.25, 0.64, 0.18],
                [0.48, 0.55, 0.26],
                [0.72, 0.58, 0.24],
            ],
            [
                [0.35, 0.56, 0.28],
                [0.68, 0.6, 0.24],
            ],
            [
                [0.22, 0.66, 0.16],
                [0.42, 0.56, 0.22],
                [0.62, 0.52, 0.24],
                [0.82, 0.66, 0.16],
            ],
        ];
        const [hi, mid, low, shadow] = isNight
            ? ['#c4cfe6', '#a7b4d2', '#5f6f98', 'rgba(6,12,34,0.55)']
            : ['#ffffff', '#f1f5fa', '#a9bad0', 'rgba(60,85,120,0.4)'];
        return LUMPS.map((lumps) => {
            const c = canvas(W * 2, H * 2);
            const s = ctx2d(c);
            s.scale(2, 2);
            const mound = new Path2D();
            lumps.forEach(([x, y, r]) => {
                mound.moveTo(x * W + r * W, y * H);
                mound.ellipse(x * W, y * H, r * W, r * W * 0.7, 0, 0, Math.PI * 2);
            });
            // The shadow it casts on the needles just below (blurred once, here, not every frame).
            s.save();
            // Drawn off the canvas with its shadow cast back on (filter isn't in every browser's canvas; shadows are).
            s.shadowColor = shadow;
            // (Shadow offsets and blur are in canvas pixels, not scaled: the picture is drawn at twice size.)
            s.shadowBlur = 6;
            s.shadowOffsetY = (H * 2 + 5) * 2;
            s.translate(0, -H * 2);
            s.fillStyle = '#000';
            s.fill(mound);
            s.restore();
            // The snow, flat-bottomed where it rests on the bough.
            s.save();
            s.beginPath();
            s.rect(0, 0, W, H * 0.84);
            s.clip();
            const gr = s.createLinearGradient(0, H * 0.25, 0, H * 0.84);
            gr.addColorStop(0, hi);
            gr.addColorStop(0.45, mid);
            gr.addColorStop(1, low);
            s.fillStyle = gr;
            s.fill(mound);
            // Light from the upper left on each heap.
            lumps.forEach(([x, y, r]) => {
                const lg = s.createRadialGradient(x * W - r * W * 0.3, y * H - r * W * 0.35, 0, x * W, y * H, r * W);
                lg.addColorStop(0, isNight ? 'rgba(220,228,245,0.5)' : 'rgba(255,255,255,0.9)');
                lg.addColorStop(1, 'rgba(255,255,255,0)');
                s.fillStyle = lg;
                s.fill(mound);
            });
            s.restore();
            return c;
        });
    }

    function drawSnow(dt: number, n: number) {
        if (!still) snowLevel = settle(snowLevel, 1, dt);
        const sets: [HTMLCanvasElement[], number][] =
            n <= 0
                ? [[capArt[0], 1]]
                : n >= 1
                  ? [[capArt[1], 1]]
                  : [
                        [capArt[0], 1],
                        [capArt[1], n],
                    ];
        if (!still) spots.forEach((o) => (o.amt = settle(o.amt, o.rate, dt)));
        sets.forEach(([art, alpha]) => {
            g.globalAlpha = alpha;
            spots.forEach((o) => {
                const a = o.amt;
                if (a < 0.03) return;
                // A small tuft at first, spreading along the bough and heaping up as more settles.
                const k = Math.sqrt(a),
                    dw = o.w * k * 1.4,
                    dh = o.h * (0.55 + 0.45 * a) * k * 2.6;
                g.save();
                g.translate(o.x, o.y + dh * 0.2);
                g.rotate(o.a);
                g.drawImage(art[o.v], -dw / 2, -dh * 0.78, dw, dh);
                g.restore();
            });
        });
        g.globalAlpha = 1;
    }

    /**
     * This frame's lower bulbs and how much light each throws down, as a share scaled so that, all on together, they add
     * up to no more than the chase gives: so many glows laid over each other would otherwise wash the snow out white.
     */
    function light(dt: number) {
        const span = L.hem - L.top;
        let sum = 0,
            full = 0;
        lit = [];
        bulbs.forEach((p) => {
            // The lower a bulb, the nearer the snow and the presents and the more of its light reaches them.
            const low = clamp01((p.y - L.top) / span);
            if (low < 0.35) return;
            const b = Math.min(1.35, bulbBright(p, t));
            const w = b * b * low * low;
            sum += w;
            full += low * low;
            lit.push({ p, low, w });
        });
        const k = sum > 0 ? Math.min(1, (0.45 * full) / sum) : 1;
        // The pools on the snow follow the bulbs gently, over a second or so, as light from a whole string would: one
        // bulb swelling would otherwise make a wide stretch of the land pulse.
        const ease = 1 - Math.exp(-dt / 1.2);
        lit.forEach((l) => {
            l.w *= k;
            l.p.pool = l.p.pool === undefined || !dt ? l.w : l.p.pool + (l.w - l.p.pool) * ease;
        });
    }

    // How the baubles give back the lights near them, [soft, glint]: shiny glass a small bright glint, matte glass only
    // a soft glow, glitter some of each.
    const BAUBLE_SHEEN: Record<Kind, [number, number]> = {
        ball: [0.2, 0.9],
        stripe: [0.2, 0.65],
        glitter: [0.4, 0.55],
        matte: [0.4, 0.06],
        drop: [0.2, 0.8],
    };
    /** The lights near each bauble, caught on the side towards them: subtly, and more at night. */
    function drawBaubleLight(n: number) {
        const k = 0.35 + 0.65 * n;
        g.save();
        g.globalCompositeOperation = 'lighter';
        decoList.forEach(({ x, y, r, kind, shine }) => {
            const [soft, glint] = BAUBLE_SHEEN[kind],
                reach = r * 5;
            const near = bulbs.filter((p) => Math.abs(p.x - x) < reach && Math.abs(p.y - y) < reach);
            if (!near.length) return;
            g.save();
            g.beginPath();
            if (kind === 'drop') g.ellipse(x, y + r * 0.3, r * 0.8, r * 1.5, 0, 0, Math.PI * 2);
            else g.arc(x, y, r, 0, Math.PI * 2);
            g.clip();
            near.forEach((p) => {
                const d = Math.hypot(p.x - x, p.y - y);
                const fall = Math.pow(clamp01(1 - d / reach), 2);
                if (fall <= 0) return;
                const b = Math.min(1.35, bulbBright(p, t)),
                    ux = (p.x - x) / (d || 1),
                    uy = (p.y - y) / (d || 1),
                    a = k * b * b * fall,
                    glow = bulbArt[p.col].glow;
                // A soft wash over the near side, and the bulb's own small reflection in the glass.
                g.globalAlpha = Math.min(1, a * soft * (1 + 0.8 * n));
                g.drawImage(glow, x + ux * r * 0.8 - r * 1.2, y + uy * r * 0.8 - r * 1.2, r * 2.4, r * 2.4);
                g.globalAlpha = Math.min(1, a * glint * 1.5 * shine);
                g.drawImage(glow, x + ux * r * 0.6 - r * 0.22, y + uy * r * 0.6 - r * 0.22, r * 0.44, r * 0.44);
            });
            g.restore();
        });
        g.restore();
    }

    /** At night the lights throw soft pools of their colours on the snow round the foot of the tree. */
    function drawPools(n: number) {
        if (n <= 0) return;
        const { x: gx, y: gy, rx, ry } = L.ground;
        const front = Math.max(...boxes().map((bx) => bx.y));
        g.save();
        g.beginPath();
        g.ellipse(gx, gy, rx * 0.95, ry * 0.9, 0, 0, Math.PI * 2);
        g.clip();
        // Only on the snow in front, not over the presents under the boughs.
        g.beginPath();
        g.rect(0, L.foot + L.pu * 0.15, L.w, L.h);
        g.clip();
        g.globalCompositeOperation = 'lighter';
        lit.forEach(({ p, low }) => {
            // Each its own patch of colour, under its bulb and a little in front: small enough that they don't all
            // run together into grey.
            const pr = L.hw * (0.2 + 0.12 * low);
            g.globalAlpha = Math.min(1, n * 0.72 * (p.pool ?? 0));
            // On the open snow just in front of the presents, where it shows.
            const px = gx + (p.x - gx) * 1.25,
                py = front + L.pu * (0.05 + 0.5 * (p.f1 + 0.3));
            g.drawImage(bulbArt[p.col].glow, px - pr, py - pr * 0.28, pr * 2, pr * 0.56);
        });
        g.restore();
    }

    /**
     * The lights' glow on the presents, as much as each surface gives back: a soft wash, and a tighter glint on the
     * ribbon and the foil. By day too, though it shows far less than at night.
     */
    function drawSheen(n: number) {
        const s = sheenLayer,
            c = s.canvas,
            k = 0.3 + 0.7 * n;
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'lighter';
        sheenMasks.forEach((m, glint) => {
            s.setTransform(1, 0, 0, 1, 0, 0);
            s.globalCompositeOperation = 'source-over';
            s.globalAlpha = 1;
            s.clearRect(0, 0, c.width, c.height);
            s.setTransform(dpr, 0, 0, dpr, -sheenAt.x, -sheenAt.y);
            s.globalCompositeOperation = 'lighter';
            const r = L.hw * (glint ? 0.3 : 0.6);
            lit.forEach(({ p, w }) => {
                s.globalAlpha = Math.min(1, k * w * (glint ? 1.8 : 1.15));
                s.drawImage(bulbArt[p.col].glow, p.x - r, p.y - r, r * 2, r * 2);
            });
            s.setTransform(1, 0, 0, 1, 0, 0);
            s.globalAlpha = 1;
            s.globalCompositeOperation = 'destination-in';
            s.drawImage(m, 0, 0);
            g.drawImage(c, sheenAt.x, sheenAt.y);
        });
        g.restore();
    }

    function drawLights(n: number) {
        const scale = L.hw / 160;
        g.lineCap = g.lineJoin = 'round';
        g.strokeStyle = n > 0.5 ? 'rgba(8,16,12,0.85)' : 'rgba(22,40,28,0.85)';
        g.lineWidth = Math.max(1, 1.1 * scale);
        g.beginPath();
        wire.forEach((run) => run.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))));
        g.stroke();
        // Brighter by day, against the pale sky, than at night.
        const glowK = 1 - 0.15 * n,
            glowSize = 1.3 - 0.05 * n;
        bulbs.forEach((p) => {
            const b = Math.min(1.35, bulbBright(p, t));
            const art = bulbArt[p.col];
            g.save();
            g.translate(p.x, p.y);
            g.rotate(p.a + (still ? 0 : Math.sin(t * 1.3 + p.ph) * 0.06));
            g.scale(scale, scale);
            g.globalCompositeOperation = 'lighter';
            g.globalAlpha = Math.min(1, 1.15 * b * b * glowK);
            const gs = glowSize * (1 + 0.6 * Math.max(0, b - 1));
            g.drawImage(art.glow, -20 * gs, -11 * gs - 9 * (gs - 1), 40 * gs, 40 * gs);
            g.globalCompositeOperation = 'source-over';
            g.globalAlpha = 1;
            g.drawImage(art.bulb, -4, 0, 8, 14);
            // Dimmed: the glass goes dark, still showing its colour.
            if (b < 0.98) {
                g.fillStyle = `rgba(20,26,40,${0.55 * (1 - b)})`;
                g.beginPath();
                g.ellipse(0, 8, 3.3, 5, 0, 0, Math.PI * 2);
                g.fill();
            }
            g.restore();
        });
    }

    function drawStar(n: number) {
        const { x, y, r } = L.star;
        const pulse = still ? 1 : 1 + 0.05 * Math.sin(t * 1.6);
        // A soft warm glow behind it, a little stronger at night.
        const gr = r * (1.5 + 0.4 * n) * pulse;
        const glow = g.createRadialGradient(x, y, r * 0.3, x, y, gr);
        glow.addColorStop(0, `rgba(255,232,160,${0.4 + 0.25 * n})`);
        glow.addColorStop(1, 'rgba(255,214,120,0)');
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = glow;
        g.fillRect(x - gr, y - gr, gr * 2, gr * 2);
        g.restore();
        const sw = r * 2.2;
        g.drawImage(starArt, x - sw / 2, y - sw / 2, sw, sw);
    }

    function drawFlakes(dt: number, layer: 0 | 1 | 2, n: number) {
        g.globalAlpha = [0.55, 0.85, 0.95][layer] * (1 - 0.15 * n);
        for (const f of flakes) {
            if (f.layer !== layer) continue;
            if (!still) {
                if (f.land !== undefined) {
                    // Landed: it melts into the snow there.
                    f.land -= dt;
                    if (f.land <= 0) Object.assign(f, flake(false), { land: undefined });
                } else {
                    f.y += f.vy * dt;
                    f.x += Math.sin(t * 0.8 + f.ph) * f.sway * dt;
                    // The middle layer is as far away as the tree, and catches on its snowy boughs.
                    if (layer === 1 && f.y > L.top && f.y < L.foot) {
                        const cell = snowGrid.get(Math.floor(f.x / 24) * 4096 + Math.floor(f.y / 24));
                        const hit = cell?.find((o) => Math.abs(o.x - f.x) < o.w * 0.4 && Math.abs(o.y - f.y) < 3);
                        if (hit && Math.random() < 0.7) {
                            hit.amt = Math.min(1, hit.amt + 0.04);
                            f.land = 0.6;
                        }
                    }
                    if (f.land === undefined && f.y >= f.landY) f.land = 0.8;
                }
            }
            const r = f.r * (f.land !== undefined ? Math.max(0, f.land / 0.8) : 1);
            if (r > 0.1) g.drawImage(flakeArt, f.x - r * 1.6, f.y - r * 1.6, r * 3.2, r * 3.2);
        }
        g.globalAlpha = 1;
    }

    // ---- Running.
    build();
    let raf = 0,
        last = 0;
    const loop = (now: number) => {
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
        last = now;
        frame(dt);
        raf = requestAnimationFrame(loop);
    };
    let swapTimer = 0;
    if (still) {
        frame(0);
        // A still picture: day and night take turns every 15 seconds all the same, changing all at once.
        swapTimer = window.setInterval(() => {
            t += PHASE + FADE;
            frame(0);
        }, PHASE * 1000);
    } else raf = requestAnimationFrame(loop);
    // A hidden tab stops the clock (frames stop), so nobody misses a change.
    const onVisible = () => {
        last = 0;
    };
    document.addEventListener('visibilitychange', onVisible);
    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
            const box = view.parentElement ?? view;
            if (Math.abs(box.clientWidth - L.w) < 1 && Math.abs(box.clientHeight - L.h) < 1) return;
            build();
            if (still) frame(0);
        }, 150);
    });
    ro.observe(view.parentElement ?? view);

    return {
        destroy() {
            cancelAnimationFrame(raf);
            clearInterval(swapTimer);
            clearTimeout(resizeTimer);
            ro.disconnect();
            document.removeEventListener('visibilitychange', onVisible);
        },
    };
}
