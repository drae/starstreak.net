// New Year: fireworks over the snow, some bursting into the digits of the new year in an arc over the star.
import { today } from '../../lib/today.ts';
import { drawFireworks, fireLight, fireOnGround, fireworksOf, resetFireworks } from '../elements/fireworks.ts';
import { SNOW } from '../elements/ground.ts';
import { fallSnow, lieSnow, startSnow } from '../elements/snow.ts';
import { standDrift } from '../elements/snowprops.ts';
import { standTree } from '../elements/xmastree.ts';
import { clamp01, easeOut, rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

/** A spark of the message: from its burst (bx, by) to its place (tx, ty), then falling. */
interface Glyph {
    tx: number;
    ty: number;
    bx: number;
    by: number;
    born: number;
    ph: number;
    arc: number;
    fall: number;
    vy: number;
    fallFrom?: number;
    dead?: boolean;
}

// For each engine running it: the message's sparks.
const state = new WeakMap<World, { glyphs: Glyph[] }>();
const own = (world: World) => {
    let st = state.get(world);
    if (!st) state.set(world, (st = { glyphs: [] }));
    return st;
};
// Firework colours (r,g,b).
const COLOURS = ['255,206,100', '255,240,205', '120,175,255', '255,140,80', '205,140,255', '255,110,150'];

// One digit of the year, turned to follow the arc, its sparks flying in from where its rocket burst.
const spellDigit = (
    st: { glyphs: Glyph[] },
    ch: string,
    size: number,
    cx: number,
    cy: number,
    rot: number,
    bx: number,
    by: number,
    t: number,
) => {
    const R = Math.ceil(size * 0.9),
        c = document.createElement('canvas');
    c.width = c.height = R * 2;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.translate(R, R);
    g.rotate(rot);
    g.font = `900 ${size}px Lato, Helvetica, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText(ch, 0, size * 0.04);
    const d = g.getImageData(0, 0, R * 2, R * 2).data;
    for (let y = 0; y < R * 2; y += 4)
        for (let x = 0; x < R * 2; x += 4) {
            if (d[(y * R * 2 + x) * 4 + 3] > 128)
                st.glyphs.push({
                    tx: cx - R + x + rand(-0.8, 0.8),
                    ty: cy - R + y + rand(-0.8, 0.8),
                    bx,
                    by,
                    born: t + rand(0, 0.15),
                    ph: rand(0, 6.3),
                    arc: rand(-30, 30),
                    fall: 0,
                    vy: 0,
                });
        }
};

export const newyear: Scene = {
    id: 'newyear',
    label: 'New Year',
    kind: 'occasion',
    night: true,
    turf: SNOW,
    // A clear cold night, paler low down over the snow, which is blue in it; the fireworks bring the colour.
    nightSky: [
        [0, '#060a20'],
        [0.35, '#0d1638'],
        [0.58, '#1f2b60'],
        [0.7, '#3d4684'],
        [0.76, '#56558f'],
        [0.84, '#34407a'],
        [1, '#26356c'],
    ],
    skyline: 0.76,
    snowShade: '#97a5d2',
    nightLight: { sky: '#8d9cd6', ground: '#6272ac', key: '#b9c8ff', env: 0.5, dim: 0.62 },
    lampLit: 0.55,
    rime: 0.5,
    events: [{ id: 'message', label: 'firework message', dur: 8.5 }],
    when: '31st December–1st January',
    alt: 'The star at night, a little frost on its glass, over snowy ground, where a Christmas tree with baubles, lights and a gold star stands by a snowdrift, with fireworks bursting into the digits of the new year in an arc over its top, lighting the star and the snow in their colours',
    shows: (d) => (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() === 1),

    reset(world) {
        startSnow(world, { calm: 45, start: 130, lying: 0.3 });
        own(world).glyphs = [];
        resetFireworks(world);
    },

    onEvent(world) {
        const { ev, s, X, Y } = world;
        if (!ev || ev.name !== 'message') return;
        const t = ev.start,
            st = own(world),
            fireworks = fireworksOf(world);
        const d = today(),
            year = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear();
        // The digits sit on an arc round the star's centre, from over the left arm, over the top point, to over the right arm.
        // (A flat arch in star pixels: there is little sky above the top point.)
        const digits = String(year).split(''),
            size = Math.round(200 * s);
        digits.forEach((ch, i) => {
            const th = Math.PI * (0.8 - 0.6 * (i / (digits.length - 1))),
                dx = X(397 + Math.cos(th) * 460),
                dy = Y(262 - Math.sin(th) * 275);
            const rot = 0.55 * Math.atan2(275 * Math.cos(th), 460 * Math.sin(th));
            const delay = i * 0.5,
                dur = rand(0.95, 1.1);
            fireworks.rockets.push({
                x0: dx + rand(-25, 25),
                x1: dx,
                y1: dy,
                age: -delay,
                dur,
                then: (sky, x, y) => {
                    sky.flashes.push({ x, y, age: 0 });
                    // (It lights them for as long as it hangs there.)
                    const left = ev.dur - 1.6 - delay - dur;
                    sky.flares.push({
                        x,
                        y,
                        col: '255,190,96',
                        power: 0.3,
                        age: 0,
                        life: left + 1.3,
                        hold: left / (left + 1.3),
                    });
                    for (let k = 0; k < 26; k++) {
                        const a = (k / 26) * Math.PI * 2,
                            v = rand(90, 150);
                        sky.sparks.push({
                            x,
                            y,
                            vx: Math.cos(a) * v,
                            vy: Math.sin(a) * v,
                            age: 0,
                            life: rand(0.5, 0.8),
                            drag: 2.4,
                            grav: 50,
                            col: '255,214,120',
                            size: 1.6,
                            trail: 0.04,
                            ph: rand(0, 6.3),
                        });
                    }
                    spellDigit(st, ch, size, dx, dy, rot, x, y, t + delay + dur);
                },
            });
        });
    },

    behindEvents(world) {
        drawFireworks(world, COLOURS, () => rand(0.45, 0.9));
        fireLight(world);
    },
    afterGround: (world) => fireOnGround(world),

    // (The tree stands in front of the star.)
    propsOver: true,
    props(_, stand) {
        standDrift(stand);
        standTree(stand);
    },

    onStar: lieSnow,

    particles(world) {
        fallSnow(world);
        const { fc, ev, t, dt } = world,
            st = own(world);
        if (!st.glyphs.length) return;
        // The message: sparks fly into place, hold and twinkle, then drop away.
        const fallAt = ev && ev.name === 'message' ? ev.start + ev.dur - 1.6 : t;
        fc.save();
        fc.globalCompositeOperation = 'lighter';
        // Batched like the sparks: one glow path and one core path per step of brightness.
        const gb: number[][] = [];
        st.glyphs.forEach((g) => {
            const age = t - g.born;
            if (age < 0) return;
            const f = easeOut(age / 1.0);
            const x = g.bx + (g.tx - g.bx) * f;
            let y = g.by + (g.ty - g.by) * f + Math.sin(Math.PI * clamp01(age / 1.0)) * g.arc;
            let a = 0.75 + 0.25 * Math.sin(t * 22 + g.ph);
            if (t > fallAt) {
                if (g.fallFrom === undefined) g.fallFrom = t;
                g.vy += 140 * dt;
                g.fall += g.vy * dt;
                y += g.fall;
                a *= clamp01(1 - (t - g.fallFrom) / 1.5);
            }
            if (a <= 0) {
                g.dead = true;
                return;
            }
            const q = Math.round(a * 10);
            if (q > 0) (gb[q] || (gb[q] = [])).push(x, y);
        });
        gb.forEach((b, q) => {
            if (!b) return;
            fc.fillStyle = `rgba(255,190,80,${0.05 * q})`; // (one fill no longer stacks where neighbours overlap)
            fc.beginPath();
            for (let i = 0; i < b.length; i += 2) {
                fc.moveTo(b[i] + 4.2, b[i + 1]);
                fc.arc(b[i], b[i + 1], 4.2, 0, Math.PI * 2);
            }
            fc.fill();
            fc.fillStyle = `rgba(255,244,200,${q / 10})`;
            fc.beginPath();
            for (let i = 0; i < b.length; i += 2) {
                fc.moveTo(b[i] + 1.6, b[i + 1]);
                fc.arc(b[i], b[i + 1], 1.6, 0, Math.PI * 2);
            }
            fc.fill();
        });
        fc.restore();
        st.glyphs = st.glyphs.filter((g) => !g.dead);
    },
};
