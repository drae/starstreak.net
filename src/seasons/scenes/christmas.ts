// Christmas: fairy lights round the star's arms, presents in the snow, and a sleigh flying past.
import {
    BoxGeometry,
    BufferAttribute,
    DoubleSide,
    Group,
    Mesh,
    PlaneGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { smooth } from '../../lib/util.ts';
import { blizzard } from '../elements/blizzard.ts';
import { WINTER_SKY } from '../elements/daysky.ts';
import { SNOW } from '../elements/ground.ts';
import { drawLights, lightStar } from '../elements/lights.ts';
import { drawSleigh, standSleigh } from '../elements/sleigh.ts';
import { fallSnow, lieSnow, startSnow } from '../elements/snow.ts';
import { snowShadow, standDrift, standTree } from '../elements/snowprops.ts';
import { drawWinterSun, WINTER_SUN } from '../elements/wintersun.ts';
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

// A box with its edges rounded, darker towards its foot, where less light gets to it.
const softBox = (w: number, h: number, d: number, r: number) => {
    const geo = mergeVertices(new RoundedBoxGeometry(w, h, d, 2, r)),
        { position } = geo.attributes,
        shade = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
        const k = 0.5 + 0.5 * smooth(position.getY(i) / h + 0.5);
        // (Its shadows are blue, from the snow and the sky.)
        shade.set([k * 0.94, k * 0.97, Math.min(1, k * 1.06)], i * 3);
    }
    geo.setAttribute('color', new BufferAttribute(shade, 3));
    return geo;
};
// A little snow the wind has pushed up against something, highest along the middle and thinning away to nothing all round.
const nudge = (across: number, along: number, high: number) => {
    const geo = new PlaneGeometry(across, along, 18, 24).rotateX(-Math.PI / 2),
        { position } = geo.attributes,
        fade = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
        const u = (position.getX(i) / across) * 2,
            v = (position.getZ(i) / along) * 2,
            k = smooth(1 - Math.hypot(u, v * (1 + 0.12 * Math.sin(u * 5 + along))));
        position.setY(i, high * k);
        fade.set([1, 1, 1, Math.min(1, k * 4)], i * 4);
    }
    geo.setAttribute('color', new BufferAttribute(fade, 4));
    geo.computeVertexNormals();
    return geo;
};

// A present: the box, a ribbon that goes right round it both ways, a bow with tails, and a little snow blown up against it.
const makePresent = ([bw, bh, bd, base, motif, mark, ribbon]: Present) => {
    const grp = new Group();
    const tex = paperTex(base, motif, mark);
    tex.repeat.set(bw / 70, bh / 70);
    const body = new Mesh(softBox(bw, bh, bd, 2.2), std(0xffffff, { map: tex, roughness: 0.42, vertexColors: true }));
    body.position.y = bh / 2;
    const rw = Math.max(5, bw * 0.13),
        satin = { roughness: 0.28, metalness: 0.12 },
        ribMat = std(ribbon, { ...satin, side: DoubleSide }),
        bandMat = std(ribbon, { ...satin, vertexColors: true });
    const band1 = new Mesh(softBox(bw + 1.6, bh + 1.6, rw, 0.8), bandMat);
    const band2 = new Mesh(softBox(rw, bh + 1.6, bd + 1.6, 0.8), bandMat);
    band1.position.y = band2.position.y = bh / 2;
    // (Its loops are broad bands, not cords.)
    const bowR = rw * 1.5;
    const loopGeo = new TorusGeometry(bowR, rw * 0.15, 8, 28);
    [-1, 1].forEach((sd) => {
        const loop = new Mesh(loopGeo, ribMat);
        loop.scale.set(1.08, 0.72, 3.4);
        loop.position.set(sd * bowR * 1, bh + bowR * 0.66, 0);
        loop.rotation.set(0, sd * 0.4, sd * 0.42);
        const tail = new Mesh(new BoxGeometry(rw * 0.85, 0.9, bowR * 1.7), ribMat);
        tail.position.set(sd * rw * 0.6, bh + 1.6, bowR * 0.75 * sd);
        tail.rotation.y = sd * 0.5;
        grp.add(loop, tail);
    });
    const knot = new Mesh(new SphereGeometry(rw * 0.66, 16, 12), ribMat);
    knot.scale.z = 1.2;
    knot.position.y = bh + rw * 0.5;
    // (The wind, and the snow with it, is from the left.)
    const drift = new Mesh(
        nudge(bw * 0.3 + 16, bd * 1.35, 5 + bh * 0.09),
        std(0xe3eaf5, { roughness: 1, emissive: 0x20262f, vertexColors: true, transparent: true, depthWrite: false }),
    );
    drift.position.x = -bw / 2;
    const shadow = snowShadow(bw * 2.3, bd * 1.9);
    grp.add(body, band1, band2, knot);
    const whole = new Group();
    whole.add(bake(grp), shadow, drift);
    return { whole, shadow };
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
    // (Less of both than in Winter: here the fairy lights are what lights it.)
    sunlight: { at: WINTER_SUN, reach: 420, colour: '#eef6ff', edges: 0.7, warmth: 0.25 },
    rime: 0.75,
    // (More from the side than most: it gives the presents a bright side and a dark one.)
    keyFrom: [-900, 620, 420],
    events: [{ id: 'sleigh', label: 'sleigh', dur: 7.5 }, blizzard],
    when: 'On the site: 1 to 26 December; the presents are gone on Boxing Day',
    alt: 'The star in the snow under a pale sun, frost on its glass and fairy lights wound round its arms, colouring the glass about them, with presents and a little tree with one red bauble on the snowy ground below, and a sleigh flying past behind it',
    shows: (d) => d.getMonth() === 11 && d.getDate() <= 26,

    reset: (world) => startSnow(world),
    props({ s }, stand) {
        standDrift(stand);
        standTree(stand);
        standSleigh(stand);
        // On Boxing Day the presents have been opened.
        const now = new Date();
        if (now.getMonth() === 11 && now.getDate() === 26) return;
        PRESENT_SET.forEach(([x, depth, present, turn]) => {
            const { whole, shadow } = makePresent(present);
            whole.rotation.y = turn;
            whole.scale.setScalar(1.8);
            // (Always to the right of it and a little back, however it is turned.)
            const out = present[0] * 0.34;
            shadow.rotation.y = -turn;
            shadow.position.set(out * Math.cos(turn), 0, out * Math.sin(turn));
            stand(whole, 150 + (x - 150) * 1.38, { depth, shadow: present[0] * s * 1.38, zk: 120 });
        });
    },
    sun: drawWinterSun,
    behindEvents(world) {
        drawSleigh(world);
        lightStar(world);
    },
    onStar(world) {
        lieSnow(world);
        drawLights(world);
    },
    particles: fallSnow,
};
