// Easter.
import { gregorianEaster } from 'date-easter';
import { Group, LatheGeometry, Mesh, Vector2 } from 'three';
import { SPRING_SKY } from '../elements/daysky.ts';
import { SPRING_GRASS } from '../elements/ground.ts';
import { clamp01, easeOutBack, rand } from '../../lib/util.ts';
import { canvasTex, std } from '../props.ts';
import type { Scene } from '../types.ts';

// The painted eggs: [shell, pattern].
const EGGS: readonly (readonly [string, string])[] = [
    ['#ffd6e7', '#ff8fbf'],
    ['#d6f0ff', '#5aa9e6'],
    ['#fff1b8', '#f0b429'],
    ['#dcf5d2', '#58b56e'],
];

const eggTex = ([c0, c1]: readonly [string, string]) =>
    canvasTex(256, 128, (g, cw, ch) => {
        g.fillStyle = c0;
        g.fillRect(0, 0, cw, ch);
        g.strokeStyle = c1;
        g.lineWidth = 9;
        g.lineJoin = 'round';
        g.beginPath();
        for (let x = 0; x <= cw; x += 16) g.lineTo(x, ch * 0.52 + ((x / 16) % 2 ? -9 : 9));
        g.stroke();
        g.fillStyle = c1;
        for (let x = 10; x < cw; x += 32) {
            g.beginPath();
            g.arc(x, ch * 0.78, 5, 0, Math.PI * 2);
            g.fill();
            g.beginPath();
            g.arc(x + 16, ch * 0.28, 4, 0, Math.PI * 2);
            g.fill();
        }
    });
const makeEgg = (cols: readonly [string, string], size: number) => {
    const pts: Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
        const th = (i / 24) * Math.PI;
        pts.push(new Vector2(Math.max(0.001, Math.sin(th) * 38 * (1 + 0.13 * Math.cos(th))), (1 - Math.cos(th)) * 50));
    }
    const m = new Mesh(new LatheGeometry(pts, 40), std(0xffffff, { map: eggTex(cols), roughness: 0.45 }));
    const grp = new Group();
    grp.add(m);
    grp.scale.setScalar(size);
    return { egg: grp, shell: m };
};

export const easter: Scene = {
    id: 'easter',
    label: 'Easter',
    kind: 'occasion',
    tint: ['#b98cff', 0.18],
    turf: SPRING_GRASS,
    daySky: SPRING_SKY,
    events: [{ id: 'wiggle', label: 'ear wiggle', dur: 2.4 }],
    when: 'On the site: Good Friday to Easter Monday, worked out each year',
    alt: 'The star with bunny ears, and two painted eggs in the grass below',
    shows: (d) => {
        // Good Friday to Easter Monday.
        const { month, day } = gregorianEaster(d.getFullYear());
        const diff = Math.round(
            (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
                new Date(d.getFullYear(), month - 1, day).getTime()) /
                86400000,
        );
        return diff >= -2 && diff <= 1;
    },

    props({ X }, stand) {
        // [across, down the page, which egg, size, when it pops up, tilt]
        (
            [
                [300, 872, 0, 1.0, 0.6, -0.12],
                [660, 862, 1, 0.85, 1.0, 0.2],
                [110, 880, 2, 0.75, 1.3, 0.35],
                [470, 896, 3, 0.7, 1.6, -0.3],
            ] as const
        ).forEach(([x, y, i, size, pop, tilt]) => {
            const { egg, shell } = makeEgg(EGGS[i], size);
            egg.rotation.y = rand(-0.8, 0.8);
            stand(egg, x, {
                y,
                depth: (y - 870) / 100,
                zk: 300,
                shadow: 26 * size,
                step({ t, on }) {
                    const k = easeOutBack(clamp01((t - pop) / 0.7));
                    egg.scale.setScalar(Math.max(0.001, k) * size);
                    shell.rotation.z = tilt + on('wiggle') * 0.2 * Math.sin(t * 20 + X(x));
                },
            });
        });
    },
    ground({ fc, s, t, on, proj, onPiece, topY }) {
        // Ears on the top point, wherever it goes; eggs on the ground.
        const wig = on('wiggle');
        const [bx, by] = proj(1, 397, topY + 22, 26),
            [ux, uy] = proj(1, 397, topY - 80, 26);
        onPiece(fc, 1, () => {
            fc.save();
            fc.translate(bx, by);
            fc.rotate(Math.atan2(ux - bx, by - uy));
            fc.scale(s, s);
            [
                [-32, -1],
                [31, 1],
            ].forEach(([x, side]) => {
                fc.save();
                fc.translate(x, 0);
                fc.rotate(
                    side * (0.18 + Math.max(0, Math.sin(t * 3 + side)) * 0.12 + wig * 0.35 * Math.sin(t * 16 + side)),
                );
                fc.beginPath();
                fc.ellipse(0, -70, 26, 74, 0, 0, Math.PI * 2);
                fc.fillStyle = '#fff';
                fc.fill();
                fc.strokeStyle = '#b9cde0';
                fc.lineWidth = 3;
                fc.stroke();
                fc.beginPath();
                fc.ellipse(0, -66, 13, 56, 0, 0, Math.PI * 2);
                fc.fillStyle = '#ffc2d6';
                fc.fill();
                fc.restore();
            });
            fc.restore();
        });
    },
};
