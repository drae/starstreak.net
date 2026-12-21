// St Andrew's saltire, drawn on the sky by two jets.
import { clamp01, smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';

/** The jets and their trails, during that event. */
export const drawJets = ({ bc, ev, t, w, s, X, Y }: World) => {
    if (ev?.name !== 'saltire') return;
    // Two jets cross high over the star, one after the other, on shallow diagonals that meet just above the top
    // point, so their contrails draw a white saltire on the blue: thin behind each plane, spreading and softening
    // as they age, drifting a little, then fading away.
    const f = (t - ev.start) / ev.dur,
        cx = X(397),
        cy = Y(-30),
        sl = 0.56,
        fade = 1 - smooth((f - 0.82) / 0.18),
        ext = w * 0.8;
    [
        [-1, 0, 0.32],
        [1, 0.1, 0.42],
    ].forEach(([dir, f0, f1]) => {
        const x0 = cx + dir * ext,
            y0 = cy - ext * sl,
            x1 = cx - dir * ext,
            y1 = cy + ext * sl;
        const p = clamp01((f - f0) / (f1 - f0)),
            L = Math.hypot(x1 - x0, y1 - y0),
            T = (f1 - f0) * ev.dur,
            nx = -(y1 - y0) / L,
            ny = (x1 - x0) / L;
        if (p <= 0) return;
        const at = (u: number, age: number) => {
            const wob = Math.sin(u * 14 + t * 0.4) * Math.min(1, age / 8) * 4 * s;
            return [x0 + (x1 - x0) * u + nx * wob, y0 + (y1 - y0) * u + ny * wob];
        };
        bc.save();
        bc.lineCap = 'butt';
        const N = 80;
        for (let pass = 0; pass < 2; pass++)
            for (let k2 = 0; k2 < N; k2++) {
                const u0 = (k2 / N) * p,
                    u1 = ((k2 + 1) / N) * p,
                    um = (u0 + u1) / 2;
                const age = (p - um) * T + Math.max(0, f - f1) * ev.dur,
                    near = smooth(((p - um) * L) / (22 * s));
                // As they age they spread, thin and break up into patches, the oldest end going first.
                const dis = smooth((age - 4) / 8),
                    patch = 1 - dis * (0.55 + 0.45 * Math.sin(um * 47 + k2 * 0.3 + dir) * Math.sin(um * 19 + t * 0.2));
                const a = 0.9 * near * fade * (1 - 0.35 * Math.min(1, age / 6)) * (1 - dis) * Math.max(0, patch),
                    wd = (2.5 + 19 * Math.min(1, age / 9) ** 0.8 + 8 * dis) * s;
                const [ax2, ay2] = at(u0, age),
                    [bx3, by3] = at(u1, age);
                bc.strokeStyle = pass ? `rgba(255,255,255,${a})` : `rgba(255,255,255,${a * 0.22})`;
                bc.lineWidth = pass ? wd : wd * 2.8;
                bc.beginPath();
                bc.moveTo(ax2, ay2);
                bc.lineTo(bx3, by3);
                bc.stroke();
            }
        if (p < 1) {
            // The jet itself, small and high, catching the sun.
            const [px2, py2] = at(p, 0);
            bc.translate(px2, py2);
            bc.rotate(Math.atan2(y1 - y0, x1 - x0));
            bc.scale(s * 1.5, s * 1.5);
            bc.fillStyle = '#f4f7fa';
            bc.strokeStyle = 'rgba(90,110,130,0.7)';
            bc.lineWidth = 0.6;
            bc.beginPath();
            bc.ellipse(0, 0, 9, 1.6, 0, 0, Math.PI * 2);
            bc.fill();
            bc.stroke();
            bc.beginPath();
            bc.moveTo(1, 0);
            bc.lineTo(-4, -8);
            bc.lineTo(-6, -8);
            bc.lineTo(-3, 0);
            bc.lineTo(-6, 8);
            bc.lineTo(-4, 8);
            bc.closePath();
            bc.fill();
            bc.stroke();
            bc.beginPath();
            bc.moveTo(-7, 0);
            bc.lineTo(-9.5, -3.5);
            bc.lineTo(-10.5, -3.5);
            bc.lineTo(-9.5, 0);
            bc.lineTo(-10.5, 3.5);
            bc.lineTo(-9.5, 3.5);
            bc.closePath();
            bc.fill();
            bc.stroke();
        }
        bc.restore();
    });
};
