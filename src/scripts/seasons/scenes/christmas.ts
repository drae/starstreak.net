// Christmas: fairy lights round the star's arms, presents in the snow, and a sleigh flying past.
import { BoxGeometry, Group, Mesh, SphereGeometry, TorusGeometry } from 'three';
import { blizzard } from '../elements/blizzard.ts';
import { WINTER_SKY } from '../elements/daysky.ts';
import { SNOW } from '../elements/ground.ts';
import { drawLights } from '../elements/lights.ts';
import { drawSleigh } from '../elements/sleigh.ts';
import { fallSnow, lieSnow, startSnow } from '../elements/snow.ts';
import { standDrift, standTree } from '../elements/snowprops.ts';
import { fluff } from '../geometry.ts';
import { bake, canvasTex, std } from '../props.ts';
import type { Scene } from '../types.ts';

type Motif = 'stripes' | 'dots' | 'stars';
/** A present: its width, height and depth, its paper (colour, pattern, the pattern's colour), and its ribbon's colour. */
type Present = readonly [w: number, h: number, d: number, paper: string, motif: Motif, mark: string, ribbon: string];

// Wrapping paper.
const paperTex = (base: string, motif: Motif, col2: string) =>
    canvasTex(128, 128, (g, cw, ch) => {
        g.fillStyle = base;
        g.fillRect(0, 0, cw, ch);
        g.fillStyle = g.strokeStyle = col2;
        if (motif === 'stripes') {
            g.lineWidth = 9;
            for (let i = -cw; i < cw * 2; i += 30) {
                g.beginPath();
                g.moveTo(i, 0);
                g.lineTo(i + ch, ch);
                g.stroke();
            }
        }
        if (motif === 'dots')
            for (let y = 8; y < ch; y += 21)
                for (let x = (y / 21) % 2 ? 18 : 8; x < cw; x += 21) {
                    g.beginPath();
                    g.arc(x, y, 4.5, 0, Math.PI * 2);
                    g.fill();
                }
        if (motif === 'stars')
            for (let y = 16; y < ch; y += 32)
                for (let x = (y / 32) % 2 ? 32 : 16; x < cw; x += 32) {
                    g.beginPath();
                    for (let k = 0; k < 10; k++) {
                        const r = k % 2 ? 3.2 : 8,
                            a = (k / 10) * Math.PI * 2 - Math.PI / 2;
                        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
                    }
                    g.fill();
                }
    });

// A present: the box, a ribbon that goes right round it both ways, a bow with tails, and a cap of snow.
const makePresent = ([bw, bh, bd, base, motif, mark, ribbon]: Present) => {
    const grp = new Group();
    const tex = paperTex(base, motif, mark);
    tex.repeat.set(bw / 70, bh / 70);
    const body = new Mesh(new BoxGeometry(bw, bh, bd), std(0xffffff, { map: tex, roughness: 0.7 }));
    body.position.y = bh / 2;
    const rw = Math.max(5, bw * 0.13),
        ribMat = std(ribbon, { roughness: 0.35, metalness: 0.1 });
    const band1 = new Mesh(new BoxGeometry(bw + 1.4, bh + 1.4, rw), ribMat);
    const band2 = new Mesh(new BoxGeometry(rw, bh + 1.4, bd + 1.4), ribMat);
    band1.position.y = band2.position.y = bh / 2;
    const bowR = rw * 1.5;
    const loopGeo = new TorusGeometry(bowR, rw * 0.26, 10, 28);
    [-1, 1].forEach((sd) => {
        const loop = new Mesh(loopGeo, ribMat);
        loop.scale.set(1, 0.72, 1);
        loop.position.set(sd * bowR * 0.95, bh + bowR * 0.62, 0);
        loop.rotation.set(0, sd * 0.45, sd * 0.42);
        const tail = new Mesh(new BoxGeometry(rw * 0.85, 0.9, bowR * 1.7), ribMat);
        tail.position.set(sd * rw * 0.6, bh + 1.4, bowR * 0.75 * sd);
        tail.rotation.y = sd * 0.5;
        grp.add(loop, tail);
    });
    const knot = new Mesh(new SphereGeometry(rw * 0.6, 16, 12), ribMat);
    knot.position.y = bh + rw * 0.4;
    const cap = new Mesh(
        fluff(new SphereGeometry(1, 24, 12), 0.04),
        std(0xffffff, { roughness: 1, emissive: 0x1c2026 }),
    );
    cap.scale.set(bw * 0.4, 3.2, bd * 0.4);
    cap.position.set(-bw * 0.12, bh + 1, bd * 0.08);
    grp.add(body, band1, band2, knot, cap);
    return grp;
};

// Grouped on the left: a back row, a front row and one off to the side; one stacked on another.
const PRESENT_SET: [x: number, depth: number, present: Present, turn: number][] = [
    [20, 0.1, [58, 42, 50, '#b3202a', 'stripes', '#d94a4a', '#f2d06b'], 0.45],
    [105, 0.1, [50, 62, 50, '#1f6e43', 'stars', '#f2d06b', '#d63a3a'], -0.35],
    [185, 0.1, [44, 34, 44, '#d6a531', 'stripes', '#f5e0a0', '#1f6e43'], 0.2],
    [55, 0.8, [58, 40, 50, '#3a5fb0', 'dots', '#e9eef3', '#f0f0f0'], 0.6],
    [140, 0.8, [36, 48, 36, '#b3202a', 'stars', '#f6e7b0', '#e9eef3'], -0.15],
    [220, 0.8, [40, 30, 40, '#6b3fa0', 'dots', '#f2d06b', '#f2d06b'], 0.35],
    [268, 0.45, [30, 26, 30, '#c9ced6', 'stripes', '#eef1f5', '#b3202a'], -0.5],
];

export const christmas: Scene = {
    id: 'christmas',
    label: 'Christmas',
    kind: 'season',
    turf: SNOW,
    daySky: WINTER_SKY,
    events: [{ id: 'sleigh', label: 'sleigh', dur: 7.5 }, blizzard],
    when: 'On the site: 1 to 26 December; the presents are gone on Boxing Day',
    alt: 'The star in the snow with fairy lights wound round its arms, presents and a little tree with one red bauble on the snowy ground below, and a sleigh flying past behind it',
    shows: (d) => d.getMonth() === 11 && d.getDate() <= 26,

    reset: (world) => startSnow(world),
    props({ s }, stand) {
        standDrift(stand);
        standTree(stand);
        // On Boxing Day the presents have been opened.
        const now = new Date();
        if (now.getMonth() === 11 && now.getDate() === 26) return;
        PRESENT_SET.forEach(([x, depth, present, turn]) => {
            const g = bake(makePresent(present));
            g.rotation.y = turn;
            g.scale.setScalar(1.8);
            stand(g, 150 + (x - 150) * 1.38, { depth, shadow: present[0] * s * 1.38, zk: 120 });
        });
    },
    behindEvents: drawSleigh,
    onStar(world) {
        lieSnow(world);
        drawLights(world);
    },
    particles: fallSnow,
};
