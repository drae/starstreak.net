// Electricity: crackles run along the seams round the middle star, more and more; then in each notch an arc climbs out between
// two arms, stretching until it snaps off their tips (a Jacob's ladder), and the crackles die away.
import type { Group } from 'three';
import { clamp01, lerp, rand, smooth } from '../../../lib/util.ts';
import { makeArcs } from '../arcs.ts';
import type { Point, Way } from '../arcs.ts';
import { PIECES, SH, SW, outline } from '../pieces.ts';
import type { Picture } from '../picture.ts';
import type { StarUniforms } from '../uniforms.ts';
import { shower } from './types.ts';
import type { Move } from './types.ts';

// The middle of the star (star pixels).
const MIDDLE: Point = [396.8, 400.2];
// When the arcs start to climb, one notch after another (in this order, across the star), and how long each takes.
const CLIMB = 1.3,
    CLIMB_GAP = 0.4,
    CLIMB_FOR = 1.35,
    ORDER = [0, 2, 4, 1, 3];
// How often the arcs jump to a new line (seconds).
const JUMP = 0.055;

const between =
    ([x0, y0]: Point, [x1, y1]: Point, bow = 0): Way =>
    (f) => {
        // (Bowed: pushed away from the middle of the star, most halfway.)
        const x = lerp(x0, x1, f),
            y = lerp(y0, y1, f),
            ln = Math.hypot(x - MIDDLE[0], y - MIDDLE[1]) || 1,
            by = bow * 4 * f * (1 - f);
        return [x + ((x - MIDDLE[0]) / ln) * by, y + ((y - MIDDLE[1]) / ln) * by];
    };

/** Each notch's rungs, from its bottom to the arms' tips: the points on the two arms' facing edges. */
const findRungs = ({ piece }: Picture) => {
    const onStar = (x: number, y: number) =>
        x >= 0 && y >= 0 && x < SW && y < SH && piece[Math.floor(y) * SW + Math.floor(x)] >= 0;
    return Array.from({ length: 5 }, (_, n) => {
        const mid = -Math.PI / 2 + ((n + 0.5) * 2 * Math.PI) / 5,
            rungs: [Point, Point][] = [];
        for (let r = 170; r < 470; r += 4) {
            const [a, b] = [-1, 1].map((way): Point | null => {
                for (let turn = 0; turn < Math.PI / 5; turn += 0.008) {
                    const x = MIDDLE[0] + r * Math.cos(mid + way * turn),
                        y = MIDDLE[1] + r * Math.sin(mid + way * turn);
                    if (onStar(x, y)) return [x, y];
                }
                return null;
            });
            // (Close together, it is still in the seam between them.)
            if (a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) > 16) rungs.push([a, b]);
        }
        return rungs;
    });
};

/** The seam round the middle star: the point so many star pixels round it. */
const findSeam = () => {
    const pts = outline(PIECES[0][0]),
        sides = pts.map(([x, y], i) => {
            const [x1, y1] = pts[(i + 1) % pts.length];
            return { x, y, x1, y1, len: Math.hypot(x1 - x, y1 - y) };
        }),
        length = sides.reduce((sum, { len }) => sum + len, 0);
    return {
        length,
        at(d: number): Point {
            d = ((d % length) + length) % length;
            for (const { x, y, x1, y1, len } of sides) {
                if (d <= len) return [lerp(x, x1, d / len), lerp(y, y1, d / len)];
                d -= len;
            }
            return pts[0];
        },
    };
};

export const arc = (picture: Picture, U: StarUniforms, root: Group): Move => {
    const arcs = makeArcs(U),
        showing = shower([arcs.mesh]),
        notches = findRungs(picture),
        seam = findSeam();
    root.add(arcs.mesh);

    // The crackles in the seam: where each is, how long, which way it runs, and when it began and ends.
    const crackles = Array.from({ length: 9 }, () => ({ at: 0, len: 0, run: 0, from: 0, to: 0 }));
    let last = 0,
        jumped = 0,
        flicker = 1;

    const crackle = (s: number) => {
        const many = crackles.length * (0.2 + 0.8 * smooth(s / 2)) * (1 - smooth((s - 3.9) / 1));
        crackles.forEach((c, i) => {
            if (s > c.to) {
                c.at = rand(0, seam.length);
                c.len = rand(60, 190);
                c.run = rand(-260, 260);
                c.from = s + rand(0, 0.2);
                c.to = c.from + rand(0.15, 0.45);
            }
            if (i >= many || s < c.from) return;
            const from = c.at + c.run * (s - c.from),
                bright = 0.85 * flicker * smooth((c.to - s) / 0.12);
            arcs.add((f) => seam.at(from + c.len * f), { jag: 20, bright, wide: 22 });
        });
    };
    const climb = (s: number) => {
        notches.forEach((rungs, n) => {
            const u = (s - CLIMB - ORDER.indexOf(n) * CLIMB_GAP) / CLIMB_FOR;
            if (u <= 0 || u >= 1) return;
            // It lingers low down, then runs away outwards; at the tips it stretches, thins and snaps.
            const [a, b] = rungs[Math.floor(clamp01(u / 0.88) ** 1.7 * (rungs.length - 1))],
                gap = Math.hypot(a[0] - b[0], a[1] - b[1]),
                over = clamp01((u - 0.8) / 0.2);
            arcs.add(between(a, b, gap * (0.05 + 0.25 * over)), {
                jag: Math.min(10 + gap * 0.3, gap * 0.45),
                bright: smooth(u / 0.08) * (1 - smooth(over)) * (0.75 + 0.25 * flicker),
                // (Narrower across a short gap, or its glow would swallow it.)
                wide: Math.min(44, 12 + gap * 0.3) - 10 * over,
            });
        });
    };
    return {
        dur: 5,
        show(m) {
            showing(() => m !== null);
            if (!m) {
                last = 0;
                return;
            }
            const { s } = m;
            // (Begun again: its crackles start afresh.)
            if (s < 0.1 || s < last) {
                jumped = s;
                crackles.forEach((c) => {
                    c.to = -1;
                });
            }
            last = s;
            if (s - jumped > JUMP) {
                jumped = s;
                flicker = rand(0.55, 1);
                arcs.jump();
            }
            arcs.clear();
            if (s < 4.95) {
                crackle(s);
                climb(s);
            }
            arcs.done();
        },
    };
};
