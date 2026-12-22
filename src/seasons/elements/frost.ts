// Midwinter's frost on the star's glass.
import { rand } from '../../lib/util.ts';
import { PIECES, SW, SH } from '../star/pieces.ts';
import type { World } from '../world.ts';

// Frost on the glass, as on a window on a cold morning: thick and soft along the edges of every pane and
// heaviest at the five points, with feathery fronds growing in from the edges. Drawn once in the star's own
// terms, then laid over the star through its centre piece, like the frosted glass behind it.
const makeFrost = (pieceAt: World['pieceAt']) => {
    const FS = 2,
        c = document.createElement('canvas');
    c.width = SW * FS;
    c.height = SH * FS;
    const g = c.getContext('2d')!;
    g.scale(FS, FS);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const paths = PIECES.map(([d]) => new Path2D(d)),
        all = new Path2D();
    paths.forEach((pp) => all.addPath(pp));
    paths.forEach((pp) => {
        g.save();
        g.clip(pp);
        [48, 44, 40, 36, 32, 28, 24, 20, 17, 14, 11, 8, 6, 4]
            .map((lw) => [lw, 0.045])
            .concat([[2.5, 0.3]])
            .forEach(([lw, a]) => {
                g.strokeStyle = `rgba(238,246,255,${a})`;
                g.lineWidth = lw;
                g.stroke(pp);
            });
        g.restore();
    });
    g.save();
    g.clip(all);
    for (let q = 0; q < 5; q++) {
        const an = -Math.PI / 2 + (q * 2 * Math.PI) / 5;
        let r = 100,
            tx = 397,
            ty = 378;
        for (; r < 500; r += 2) {
            const x = 397 + Math.cos(an) * r,
                y = 378 + Math.sin(an) * r,
                k2 = pieceAt(x, y);
            if (k2 !== undefined && k2 >= 0) {
                tx = x;
                ty = y;
            }
        }
        const rg = g.createRadialGradient(tx, ty, 0, tx, ty, 110);
        rg.addColorStop(0, 'rgba(240,248,255,0.55)');
        rg.addColorStop(0.45, 'rgba(240,248,255,0.2)');
        rg.addColorStop(1, 'rgba(240,248,255,0)');
        g.fillStyle = rg;
        g.fillRect(tx - 110, ty - 110, 220, 220);
    }
    const br = (x: number, y: number, a: number, len: number, d: number) => {
        const x2 = x + Math.sin(a) * len,
            y2 = y - Math.cos(a) * len;
        g.strokeStyle = `rgba(250,253,255,${0.8 - d * 0.14})`;
        g.lineWidth = Math.max(0.35, 1.2 - d * 0.3);
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo((x + x2) / 2 + Math.cos(a) * len * 0.08, (y + y2) / 2 + Math.sin(a) * len * 0.08, x2, y2);
        g.stroke();
        if (d >= 3 || len < 3) return;
        for (let q = 1; q <= 4; q++) {
            const f2 = q / 5,
                px2 = x + Math.sin(a) * len * f2,
                py2 = y - Math.cos(a) * len * f2;
            [-1, 1].forEach((sd) =>
                br(px2, py2, a + sd * rand(0.6, 1.0), len * (0.42 - f2 * 0.26) * rand(0.8, 1.15), d + 1),
            );
        }
    };
    let made = 0;
    for (let i2 = 0; i2 < 20000 && made < 75; i2++) {
        const x = rand(10, 784),
            y = rand(5, 750),
            k2 = pieceAt(x, y);
        if (k2 === undefined || k2 < 0) continue;
        let ox = 0,
            oy = 0;
        for (let q = 0; q < 8; q++) {
            const an = (q * Math.PI) / 4,
                k3 = pieceAt(x + Math.cos(an) * 5, y + Math.sin(an) * 5);
            if (k3 !== k2) {
                ox += Math.cos(an);
                oy += Math.sin(an);
            }
        }
        if (!ox && !oy) continue;
        // Pointing in from the edge, a little to one side or the other.
        const a = Math.atan2(-ox, oy) + rand(-0.45, 0.45);
        g.save();
        g.clip(paths[k2]);
        br(x, y, a, rand(34, 80), 0);
        g.restore();
        made++;
    }
    g.restore();
    // Cut into one picture per pane (just its box, clipped to its outline), so each pane carries its own frost
    // wherever it goes when the star moves.
    const box = PIECES.map(() => [SW, SH, 0, 0]);
    for (let y = 0; y < SH; y++)
        for (let x = 0; x < SW; x++) {
            const k2 = pieceAt(x, y) ?? -1;
            if (k2 < 0) continue;
            const b = box[k2];
            if (x < b[0]) b[0] = x;
            if (y < b[1]) b[1] = y;
            if (x > b[2]) b[2] = x;
            if (y > b[3]) b[3] = y;
        }
    return box.map(([x0, y0, x1, y1], k2) => {
        x0 = Math.max(0, x0 - 2);
        y0 = Math.max(0, y0 - 2);
        x1 = Math.min(SW, x1 + 3);
        y1 = Math.min(SH, y1 + 3);
        const pc = document.createElement('canvas');
        pc.width = Math.ceil((x1 - x0) * FS);
        pc.height = Math.ceil((y1 - y0) * FS);
        const pg = pc.getContext('2d')!;
        pg.scale(FS, FS);
        pg.translate(-x0, -y0);
        pg.clip(paths[k2]);
        pg.drawImage(c, 0, 0, SW, SH);
        return { c: pc, x0, y0, bw: x1 - x0, bh: y1 - y0 };
    });
};

// For each engine running it: its frost, drawn the first time it shows.
const state = new WeakMap<World, ReturnType<typeof makeFrost>>();

export const drawFrost = (world: World) => {
    const { fc, dpr, pres, proj, onPiece, panes } = world;
    let tex = state.get(world);
    if (!tex) state.set(world, (tex = makeFrost(world.pieceAt)));
    // Each pane's frost mapped through that pane: it stays on the glass through every move.
    fc.save();
    fc.globalAlpha = 0.66 * pres;
    tex.forEach((ft, k2) => {
        const m = panes[k2],
            [ox, oy] = proj(k2, m.cx, m.cy, 24),
            [ax, ay] = proj(k2, m.cx + 100, m.cy, 24),
            [bx2, by2] = proj(k2, m.cx, m.cy + 100, 24);
        const a1 = (ax - ox) / 100,
            b1 = (ay - oy) / 100,
            c1 = (bx2 - ox) / 100,
            d1 = (by2 - oy) / 100;
        onPiece(fc, k2, () => {
            fc.setTransform(
                dpr * a1,
                dpr * b1,
                dpr * c1,
                dpr * d1,
                dpr * (ox - a1 * m.cx - c1 * m.cy),
                dpr * (oy - b1 * m.cx - d1 * m.cy),
            );
            fc.drawImage(ft.c, ft.x0, ft.y0, ft.bw, ft.bh);
        });
    });
    fc.restore();
};
