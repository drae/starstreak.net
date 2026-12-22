// The Stars and Stripes, for the star: its middle star is the blue field, with the fifty stars on it, its arms the red and white
// stripes.
import type { FlagPaint } from './flying.ts';
import { PIECES, SH, SW } from './pieces.ts';

const RED = '#b3142b',
    WHITE = '#fffdf8',
    BLUE = '#182a68';

/** Fifty places in staggered rows on the middle star, clear of its edges, as far apart as they will go. */
const fifty = (g: CanvasRenderingContext2D, field: Path2D) => {
    const CLEAR = 11,
        fits = (x: number, y: number) =>
            Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).every((a) =>
                g.isPointInPath(field, x + Math.cos(a) * CLEAR, y + Math.sin(a) * CLEAR),
            );
    let best: [number, number][] = [];
    for (let gap = 40; gap > 18 && best.length < 50; gap -= 0.5)
        for (let down = 0; down < 1 && best.length < 50; down += 0.125) {
            const at: [number, number][] = [];
            for (let row = 0; row < 24; row++)
                for (let k = -10; k <= 10; k++) {
                    const x = 396.8 + (k + (row % 2) / 2) * gap,
                        y = 222 + (row + down) * gap * 0.8;
                    if (fits(x, y)) at.push([x, y]);
                }
            best = at;
        }
    // (Should there be a few more than fifty, those furthest from the middle go.)
    return best.sort((p, q) => Math.hypot(p[0] - 397, p[1] - 400) - Math.hypot(q[0] - 397, q[1] - 400)).slice(0, 50);
};

export const paintStripes: FlagPaint = (g) => {
    const field = new Path2D(PIECES[0][0]);
    for (let i = 0; i < 13; i++) {
        g.fillStyle = i % 2 ? WHITE : RED;
        g.fillRect(0, (i * SH) / 13, SW, SH / 13 + 1);
    }
    g.fillStyle = BLUE;
    // (A little over its edges, into the cuts.)
    g.fill(field);
    g.strokeStyle = BLUE;
    g.lineWidth = 6;
    g.stroke(field);
    g.fillStyle = '#fff';
    fifty(g, field).forEach(([x, y]) => {
        g.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 - Math.PI / 2,
                l = i % 2 ? 3.7 : 9.4;
            g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        }
        g.fill();
    });
};
