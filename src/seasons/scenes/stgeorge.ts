// St George's Day: his banners in the mist of early morning, over a patch of grass with roses growing on it.
import { fillGlow } from '../elements/backdrop.ts';
import { raiseBanners, SUN } from '../elements/banner.ts';
import { drawLanding, startLanding } from '../elements/landing.ts';
import { drawRoses, plantRoses, rosesAt } from '../elements/roses.ts';
import { pick, rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

// Rose petals: [light side, dark side].
const PETALS = [
    ['#e0283a', '#7a0a18'],
    ['#d01c30', '#6a0814'],
    ['#ea3a48', '#8a1020'],
] as const;

interface Petal {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    spin: number;
    ph: number;
    fl: number;
    r: number;
    c0: string;
    c1: string;
}
// For each engine running it: the petals in the air.
const state = new WeakMap<World, { petals: Petal[] }>();

const drawPetals = (world: World, gustAmt: number) => {
    const { fc, w, h, s, t, dt, on } = world,
        own = state.get(world)!,
        pw = on('petals');
    // Now and then a strong breeze: it lifts petals off the open roses and carries them away, tumbling.
    if (pw > 0.05) {
        const rate = 11 * gustAmt * gustAmt;
        if (Math.random() < rate * dt) {
            const tips = rosesAt(world),
                src = tips.length ? pick(tips) : null;
            if (src) {
                const c = pick(PETALS);
                own.petals.push({
                    x: src[0] + rand(-4, 4) * s,
                    y: src[1] + rand(-4, 4) * s,
                    vx: rand(10, 40) * s,
                    vy: -rand(30, 70) * s,
                    rot: rand(0, 6.3),
                    spin: rand(-4, 4),
                    ph: rand(0, 6.3),
                    fl: rand(4, 9),
                    r: rand(5, 7.5) * s,
                    c0: c[0],
                    c1: c[1],
                });
            }
        }
    }
    own.petals.forEach((p) => {
        const wnd = (60 + 320 * gustAmt) * s;
        p.vx += (wnd - p.vx) * Math.min(1, dt * 1.2);
        p.vy += (Math.sin(t * 2.3 + p.ph) * 45 * s + (12 - 40 * gustAmt) * s - p.vy) * Math.min(1, dt * 1.5);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        p.ph += p.fl * dt;
        const sq = 0.2 + 0.8 * Math.abs(Math.cos(p.ph));
        fc.save();
        fc.translate(p.x, p.y);
        fc.rotate(p.rot);
        fc.scale(1, sq);
        const pgr = fc.createLinearGradient(0, -p.r, 0, p.r);
        pgr.addColorStop(0, p.c0);
        pgr.addColorStop(1, p.c1);
        fc.fillStyle = pgr;
        fc.beginPath();
        fc.moveTo(0, p.r);
        fc.bezierCurveTo(p.r * 1.1, p.r * 0.4, p.r * 0.9, -p.r, 0, -p.r * 0.7);
        fc.bezierCurveTo(-p.r * 0.9, -p.r, -p.r * 1.1, p.r * 0.4, 0, p.r);
        fc.fill();
        fc.restore();
    });
    own.petals = own.petals.filter((p) => p.x < w + 30 && p.y < h + 30 && p.y > -40);
};

/** How strong the breeze is (0 to 1): it comes and goes. */
const gustOf = ({ on, t }: World) => on('petals') * (0.7 + 0.3 * Math.sin(t * 1.4) ** 2);

export const stgeorge: Scene = {
    id: 'stgeorge',
    label: "St George's Day",
    kind: 'occasion',
    turf: {
        base: '#9db566',
        blobs: ['#8aa653', '#b7c67c', '#a5b45e'],
        sway: 0.6,
        grass: { n: 300, len: [5, 13], cols: ['#6f8f40', '#88a350', '#a3b566', '#5f8038'], wd: 1.1 },
    },
    daySky: [
        [0, '#8fb4d6'],
        [0.35, '#b9d0de'],
        [0.6, '#e2dfcd'],
        [0.76, '#f3e6c4'],
        [0.9, '#f1ebd6'],
        [1, '#edf0e4'],
    ],
    events: [{ id: 'petals', label: 'breeze', dur: 9 }],
    when: 'On the site: 23 April',
    alt: "St George's red cross on ivory, flying from spears in the golden mist of early morning: a long pennant either side of the star, and two shorter, swallow-tailed banners behind the left one, smaller and paler; a clump of red rose bushes on the grass on the left and one bush on the right, the low sun catching the edges of the star, rose petals coming down on it, and now and then a strong breeze that streams the banners out and carries petals away",
    shows: (d) => d.getMonth() === 3 && d.getDate() === 23,
    // (About where the sun is in the mist.)
    sunlight: { at: [SUN.x, 590], reach: 400, colour: '#ffe9ae', edges: 1, warmth: 0.7 },

    props: raiseBanners,
    reset(world) {
        state.set(world, { petals: [] });
        plantRoses(world);
        startLanding(world);
    },
    // Low, somewhere in the mist.
    sun(world) {
        const { bc, X, gy, gry, w, s, t } = world,
            x = X(SUN.x),
            y = gy - gry - SUN.up * s,
            r = Math.max(340, w * 0.5),
            a = 0.85 + 0.06 * Math.sin(t * 0.3),
            glow = bc.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, `rgba(255,250,228,${a})`);
        glow.addColorStop(0.1, `rgba(255,243,208,${a * 0.8})`);
        glow.addColorStop(0.4, `rgba(255,228,168,${a * 0.34})`);
        glow.addColorStop(1, 'rgba(255,220,150,0)');
        bc.fillStyle = glow;
        fillGlow(bc, world, x, y, r);
    },
    onStar(world) {
        drawLanding(world, PETALS);
        drawRoses(world, world.on('petals'));
    },
    ground(world) {
        drawPetals(world, gustOf(world));
    },
};
