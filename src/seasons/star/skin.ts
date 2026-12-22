// The skin of wet paint on the star (see paint.ts): the shape it is laid on. Each of the star's pieces as a solid, its faces and
// sides in small triangles, with all its edges and corners rounded once the paint has some thickness: each point is pushed out
// along its normal by how thick the paint is there (in the shader), and round an edge the normals fan out.
import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from 'three';
import { PIECES, outline } from './pieces.ts';

type P = [x: number, y: number];

// The steps round an edge, a quarter turn.
const ROUND = 4;
// No side of a triangle is longer than this (star pixels), and how many steps there are down the sides, front to back: for the
// top point, which drops slide down, and for the others.
const FINER = { fine: 9, sides: 16 },
    COARSE = { fine: 18, sides: 4 };

/** The skin for a star so deep. inside: whether a spot is on the star; below: for a spot, how low the star goes under it, when
 * the paint there has run off, and how that edge slopes (both given to the shader, with how far across it is, for the runs). All in star pixels from the star's middle, y up. */
export const makeSkin = (
    deep: number,
    inside: (x: number, y: number) => boolean,
    below: (x: number, y: number) => [foot: number, until: number, slope: number],
) => {
    const pos: number[] = [],
        nor: number[] = [],
        shift: number[] = [],
        ends: number[] = [],
        across: number[] = [],
        idx: number[] = [];
    const put = ([x, y]: P, z: number, n: [number, number, number], s: P, e: [number, number, number], c = x + z) => {
        pos.push(x, y, z);
        nor.push(...n);
        shift.push(...s);
        ends.push(...e);
        across.push(c);
        return pos.length / 3 - 1;
    };
    const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]),
        mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        key = (p: P) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
    for (const [d] of PIECES) {
        const { fine: FINE, sides: SIDES } = d === PIECES[1][0] ? FINER : COARSE;
        const pts = outline(d).map(([x, y]): P => [x - 397, 378 - y]);
        if (ShapeUtils.area(pts.map((p) => new Vector2(...p))) < 0) pts.reverse();
        const out = pts.map((a, i): P => {
            const b = pts[(i + 1) % pts.length],
                l = far(a, b);
            return [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
        });
        // Round its outline: each point, and the way out there (at a corner, several, fanning round).
        const round: { p: P; n: P; c: number }[] = [];
        // (Paint runs straight down a steep side, though that leans: so how far across a spot is there goes by its depth only.)
        const down = (i: number, p: P) =>
            Math.abs(out[i][0]) > 0.8 ? (pts[i][0] + pts[(i + 1) % pts.length][0]) / 2 : p[0];
        pts.forEach((a, i) => {
            const n0 = out[(i + pts.length - 1) % pts.length],
                n1 = out[i],
                b = pts[(i + 1) % pts.length],
                bend = Math.atan2(n0[0] * n1[1] - n0[1] * n1[0], n0[0] * n1[0] + n0[1] * n1[1]);
            const fan = bend > 0 ? Math.ceil(bend / 0.4) : 0,
                from = Math.atan2(n0[1], n0[0]);
            for (let k = 0; k <= fan; k++) {
                const at = from + (fan ? (bend * k) / fan : bend / 2);
                round.push({
                    p: a,
                    n: [Math.cos(at), Math.sin(at)],
                    c: down(k * 2 < fan ? (i + pts.length - 1) % pts.length : i, a),
                });
            }
            // (By halves, as its faces are cut.)
            let cuts = 1;
            while (far(a, b) / cuts > FINE) cuts *= 2;
            for (let k = 1; k < cuts; k++) {
                const p: P = [a[0] + ((b[0] - a[0]) * k) / cuts, a[1] + ((b[1] - a[1]) * k) / cuts];
                round.push({ p, n: n1, c: down(i, p) });
            }
        });
        // Where another piece is just across a gap, thick paint reaches over to it: which way.
        const over = new Map<string, P>();
        round.forEach(({ p, n }) => {
            const s = over.get(key(p)) ?? [0, 0];
            if (inside(p[0] + n[0] * 15, p[1] + n[1] * 15)) {
                s[0] += n[0];
                s[1] += n[1];
            }
            over.set(key(p), s);
        });
        over.forEach((s) => {
            const l = Math.max(1, Math.hypot(...s));
            s[0] /= l;
            s[1] /= l;
        });
        // Its sides, and the turns onto its faces.
        const rows: [z: number, lean: number][] = [];
        for (let k = 0; k <= ROUND; k++) rows.push([0, (k / ROUND) * (Math.PI / 2)]);
        for (let k = 1; k < SIDES; k++) rows.push([(-deep * k) / SIDES, Math.PI / 2]);
        for (let k = 0; k <= ROUND; k++) rows.push([-deep, Math.PI / 2 + (k / ROUND) * (Math.PI / 2)]);
        const first = pos.length / 3,
            R = rows.length;
        round.forEach(({ p, n, c }) => {
            const e = below(p[0] - n[0] * 3, p[1] - n[1] * 3),
                s = over.get(key(p))!;
            rows.forEach(([z, lean]) =>
                put(
                    p,
                    z,
                    [n[0] * Math.sin(lean), n[1] * Math.sin(lean), Math.cos(lean)],
                    s,
                    e,
                    (Math.sin(lean) > 0.8 ? c : p[0]) + z,
                ),
            );
        });
        round.forEach((_, i) => {
            const a = first + i * R,
                b = first + ((i + 1) % round.length) * R;
            for (let r = 0; r < R - 1; r++) idx.push(a + r, a + r + 1, b + r, b + r, a + r + 1, b + r + 1);
        });
        // Its faces, cut in halves until fine enough (the same for the two triangles at a side, so they still meet).
        const tris: [P, P, P][] = [];
        const cut = (a: P, b: P, c: P) => {
            const ab = far(a, b),
                bc = far(b, c),
                ca = far(c, a),
                most = Math.max(ab, bc, ca);
            if (most <= FINE) tris.push([a, b, c]);
            else if (most === ab) cutAt(a, b, c);
            else if (most === bc) cutAt(b, c, a);
            else cutAt(c, a, b);
        };
        const cutAt = (a: P, b: P, c: P) => {
            const m = mid(a, b);
            cut(a, m, c);
            cut(m, b, c);
        };
        ShapeUtils.triangulateShape(
            pts.map((p) => new Vector2(...p)),
            [],
        ).forEach(([a, b, c]) => cut(pts[a], pts[b], pts[c]));
        [0, -deep].forEach((z) => {
            const had = new Map<string, number>();
            const at = (p: P) => {
                const k = key(p);
                let i = had.get(k);
                if (i === undefined) {
                    i = put(p, z, [0, 0, z < 0 ? -1 : 1], over.get(k) ?? [0, 0], below(...p));
                    had.set(k, i);
                }
                return i;
            };
            tris.forEach(([a, b, c]) => idx.push(at(a), at(z < 0 ? c : b), at(z < 0 ? b : c)));
        });
    }
    const geo = new BufferGeometry(),
        give = (name: string, a: number[], n: number) =>
            geo.setAttribute(name, new BufferAttribute(new Float32Array(a), n));
    give('position', pos, 3);
    give('normal', nor, 3);
    give('aOver', shift, 2);
    give('aEnds', ends, 3);
    give('aAcross', across, 1);
    geo.setIndex(idx);
    return geo;
};
