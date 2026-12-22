// What hides what is drawn on the star: that is drawn flat, over the 3D star, so it is cut away here where a nearer piece
// covers it, or its own has turned its back.
import { Vector3 } from 'three';
import type { Camera, Object3D } from 'three';
import { LAYER_GAP, LAYERS, PIECES, outline } from './pieces.ts';

type Spot = [x: number, y: number];
/** Where a piece is on the screen: its outline there, from the glass up to the top of its relief (last), whether it faces away, and how
 * near its top is at a point of the screen (one over the distance: that runs evenly across a flat thing seen in perspective). */
interface Place {
    shapes: Spot[][];
    away: boolean;
    near: (at: Spot) => number;
}

const TOP = LAYERS * LAYER_GAP;
/** A piece counts as in front only if it is this much nearer (of the distance): less is only the relief, or two pieces touching. */
const NEARER = 0.004;
/** Seen from the side a piece is a block: its outline is taken every this many pixels through it, but no more than so often. */
const EVERY = 9,
    MOST = 5;

const inside = ([x, y]: Spot, shape: readonly Spot[]) => {
    let is = false;
    shape.forEach(([x0, y0], i) => {
        const [x1, y1] = shape[(i + 1) % shape.length];
        if (y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0) is = !is;
    });
    return is;
};

/** Points where two shapes overlap: each one's corners in the other, and where their sides cross (none if they don't). */
const overlap = (a: readonly Spot[], b: readonly Spot[]) => {
    const at = [...a.filter((p) => inside(p, b)), ...b.filter((p) => inside(p, a))];
    a.forEach(([x0, y0], i) => {
        const [x1, y1] = a[(i + 1) % a.length],
            ax = x1 - x0,
            ay = y1 - y0;
        b.forEach(([x2, y2], j) => {
            const [x3, y3] = b[(j + 1) % b.length],
                bx = x3 - x2,
                by = y3 - y2,
                across = ax * by - ay * bx;
            if (!across) return;
            const u = ((x2 - x0) * by - (y2 - y0) * bx) / across,
                v = ((x2 - x0) * ay - (y2 - y0) * ax) / across;
            if (u >= 0 && u <= 1 && v >= 0 && v <= 1) at.push([x0 + ax * u, y0 + ay * u]);
        });
    });
    return at;
};

/** The panes, the camera on them, and the size of the page. */
export const makeCovers = (
    panes: readonly { mesh: Object3D; cx: number; cy: number }[],
    camera: Camera,
    w: number,
    h: number,
) => {
    const at = new Vector3(),
        corners = PIECES.map(([d], k) => outline(d).map(([x, y]): Spot => [x - panes[k].cx, panes[k].cy - y]));
    // A point of a piece on the screen, and one over its distance.
    const see = (k: number, x: number, y: number, z: number): [x: number, y: number, near: number] => {
        at.set(x, y, z).applyMatrix4(panes[k].mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        const near = -1 / at.z;
        at.applyMatrix4(camera.projectionMatrix);
        return [(at.x + 1) * 0.5 * w, (1 - at.y) * 0.5 * h, near];
    };
    const place = (k: number): Place => {
        const [gx, gy] = see(k, 0, 0, 0),
            [ox, oy, o] = see(k, 0, 0, TOP),
            [ax, ay, a] = see(k, 100, 0, TOP),
            [bx, by, b] = see(k, 0, 100, TOP),
            // (How far its side shows.)
            slices = Math.min(MOST, Math.ceil(Math.hypot(ox - gx, oy - gy) / EVERY)),
            shapes = Array.from({ length: slices + 1 }, (_, i) =>
                corners[k].map(([x, y]): Spot => {
                    const [sx, sy] = see(k, x, y, slices ? (TOP * i) / slices : TOP);
                    return [sx, sy];
                }),
            ),
            // (Facing us, y goes up the piece but down the screen.)
            facing = (ax - ox) * (oy - by) - (ay - oy) * (ox - bx);
        return {
            shapes,
            away: facing < 0,
            near([x, y]) {
                // (Edge on, it is only as near as its middle.)
                if (Math.abs(facing) < 1) return o;
                const u = ((x - ox) * (oy - by) - (y - oy) * (ox - bx)) / facing,
                    v = ((ax - ox) * (y - oy) - (ay - oy) * (x - ox)) / -facing;
                return o + (a - o) * u + (b - o) * v;
            },
        };
    };

    // For each piece, the page less each shape in front of it: worked out when first asked for in a frame.
    let covers: Path2D[][] | null = null;
    const find = () => {
        const places = panes.map((_, k) => place(k)),
            without = places.map(({ shapes }) =>
                shapes.map((shape) => {
                    const path = new Path2D();
                    path.rect(-w, -h, 3 * w, 3 * h);
                    shape.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
                    path.closePath();
                    return path;
                }),
            ),
            found = places.map(({ away }, k) => (away ? [...without[k]] : []));
        places.forEach((p, k) => {
            for (let j = k + 1; j < places.length; j++) {
                const q = places[j],
                    spots = overlap(p.shapes.at(-1)!, q.shapes.at(-1)!);
                if (!spots.length) continue;
                const by = spots.reduce((sum, spot) => sum + p.near(spot) / q.near(spot) - 1, 0) / spots.length;
                if (by > NEARER) found[j].push(...without[k]);
                else if (by < -NEARER) found[k].push(...without[j]);
            }
        });
        return found;
    };
    return {
        /** Each frame, once the star is where it will be. */
        update() {
            covers = null;
        },
        /** See World.onPiece. */
        onPiece(g: CanvasRenderingContext2D, k: number, draw: () => void) {
            const over = k < 0 ? [] : (covers ??= find())[k];
            if (!over.length) {
                draw();
                return;
            }
            g.save();
            over.forEach((path) => g.clip(path, 'evenodd'));
            draw();
            g.restore();
        },
    };
};
