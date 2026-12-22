// St David's Day: daffodils in the grass in a low early sun, a row of
// leeks on the right, and the red dragon of Wales flying past behind the star.
import { breeze } from '../elements/breeze.ts';
import { SPRING_SKY } from '../elements/daysky.ts';
import { dragonFire, flyDragon, standDragon } from '../elements/dragon.ts';
import { SPRING_GRASS } from '../elements/ground.ts';
import { bulb, drawTufts, plantMeadow, SPRING_GREENS } from '../elements/meadow.ts';
import type { Meadow } from '../elements/meadow.ts';
import { drawPaleSun } from '../elements/palesun.ts';
import { drawStems } from '../elements/stems.ts';
import { clamp01, easeOutBack } from '../../lib/util.ts';
import { PERCH } from '../star/moves/perch.ts';
import type { Scene } from '../types.ts';

// A leek standing in the grass at (x, y), about 150 px tall at scale 1: roots, a white shaft greening upwards and
// dark leaves folding out from the top.
const leek = (g: CanvasRenderingContext2D, x: number, y: number, k: number, lean: number, t: number, i: number) => {
    if (k <= 0.01) return;
    g.save();
    g.translate(x, y);
    g.rotate(lean);
    g.scale(k, k);
    // Its shadow on the grass.
    g.fillStyle = 'rgba(24,52,14,0.2)';
    [22, 14].forEach((r) => {
        g.beginPath();
        g.ellipse(-3, 4, r, r * 0.27, 0, 0, Math.PI * 2);
        g.fill();
    });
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
    // Round, and lit from the right.
    const round = g.createLinearGradient(-7, 0, 7, 0);
    round.addColorStop(0, 'rgba(70,80,50,0.42)');
    round.addColorStop(0.5, 'rgba(70,80,50,0.06)');
    round.addColorStop(0.8, 'rgba(255,248,220,0.3)');
    round.addColorStop(1, 'rgba(70,80,50,0.12)');
    g.fillStyle = round;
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

// Daffodils: a big drift on the left, and a few short ones before the star. (The leeks are on the right.)
const MEADOW: Meadow = {
    drifts: [
        {
            u: -0.58,
            depth: 0,
            wide: 0.3,
            deep: 0.55,
            tall: 158,
            kinds: Array.from({ length: 19 }, () => 'daffodil' as const),
            tufts: 7,
        },
        // (Leaves about the leeks' feet.)
        { u: 0.45, depth: 0.12, wide: 0.13, deep: 0.16, tall: 70, kinds: [], tufts: 5 },
        { u: 0.12, depth: 0.7, wide: 0.12, deep: 0.1, tall: 74, kinds: ['daffodil', 'daffodil', 'daffodil'], tufts: 2 },
    ],
    greens: SPRING_GREENS,
    grown: bulb,
};
/** Where the sun is (star pixels). */
const SUN = [776, 392] as const;

export const stdavid: Scene = {
    id: 'stdavid',
    label: "St David's Day",
    kind: 'occasion',
    turf: SPRING_GRASS,
    daySky: SPRING_SKY,
    sunlight: { at: SUN, reach: 380, colour: '#ffeec0', edges: 0.95, warmth: 0.5 },
    events: [
        { id: 'dragon', label: 'dragon', dur: 11.5 },
        // (Every few flights, it stops for a rest.)
        { id: 'landing', label: 'the dragon landing on the star', dur: PERCH.dur, oneIn: 3, move: 'perch' },
    ],
    when: '1st March',
    alt: 'The star in low early sunshine above a drift of daffodils and a row of leeks in the grass, and a red Welsh dragon flying past behind it, or now and then landing on one of its arms',
    shows: (d) => d.getMonth() === 2 && d.getDate() === 1,

    keyFrom: [760, 620, 620],
    props: (_, stand) => standDragon(stand),
    behindEvents: flyDragon,
    front: dragonFire,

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
        plantMeadow(world, MEADOW);
    },
    sun: (world) => drawPaleSun(world, SUN, 56, '255,240,200', 0.95),
    onStar(world) {
        drawTufts(world);
        drawStems(world);
    },
};
