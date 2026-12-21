// Summer's visitors: bees going from flower to flower, and now and then butterflies.
import { rand, smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { stemsOf } from './stems.ts';
import type { Stem } from './stems.ts';

/** A stem whose flower is open. */
type Open = Stem & { tip: [number, number] };
interface Visitor {
    x: number;
    y: number;
    vx: number;
    vy: number;
    ph: number;
    /** What it is doing, and for how much longer. */
    state: string;
    timer: number;
    /** The flower it is going to or on, the one it was on last, and where beside it it waits. */
    target: Open | null;
    last: Open | null;
    ox: number;
    oy: number;
    /** Which way it faces on a flower: 1 right, -1 left. */
    face: number;
}
interface Bee extends Visitor {
    /** When it arrives, and when it looks for its next flower. */
    enter: number;
    next: number;
    /** Where it lifts off to, where it goes away to, and when it comes back. */
    lx: number;
    ly: number;
    ax: number;
    ay: number;
    back: number;
}
interface Fly extends Visitor {
    delay: number;
    since: number;
    /** How long it rests on a flower. */
    rest: number;
    col: [string, string, string];
    tilt: number;
    /** Which side it leaves by. */
    out: number;
    dead?: boolean;
}

// For each engine running it: who is about.
const state = new WeakMap<World, { bees: Bee[]; flies: Fly[] }>();

const drawBee = (g: CanvasRenderingContext2D, b: Bee, t: number) => {
    const face = b.vx >= 0 ? 1 : -1;
    g.save();
    g.translate(b.x, b.y);
    g.scale(face * 1.2, 1.2);
    g.rotate(Math.max(-0.45, Math.min(0.45, b.vy * 0.005)) * face);
    const bg = g.createLinearGradient(0, -3.8, 0, 3.8);
    bg.addColorStop(0, '#f6c84a');
    bg.addColorStop(1, '#b57a12');
    g.fillStyle = bg;
    g.beginPath();
    g.ellipse(-0.5, 0.4, 5.6, 3.6, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.beginPath();
    g.ellipse(-0.5, 0.4, 5.6, 3.6, 0, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#2a1e10';
    g.fillRect(-2.2, -4, 1.6, 9);
    g.fillRect(0.9, -4, 1.4, 9);
    g.fillRect(-7, -4, 1.9, 9);
    g.restore();
    g.fillStyle = '#2a1e10';
    g.beginPath();
    g.arc(5.2, 0.6, 2.3, 0, Math.PI * 2);
    g.fill();
    // Wings: a blur that flickers.
    const sit = b.state === 'sit',
        fl = sit ? 0.42 : 0.55 + 0.45 * Math.abs(Math.sin(t * 70 + b.ph));
    g.fillStyle = 'rgba(232,242,255,0.55)';
    g.strokeStyle = 'rgba(110,130,150,0.45)';
    g.lineWidth = 0.5;
    // Sitting, the wings fold back along the body.
    (sit
        ? [
              [-2.6, 1.35],
              [-1.6, 1.15],
          ]
        : [
              [-0.5, 0.5],
              [1.5, 0.15],
          ]
    ).forEach(([wx, ra]) => {
        g.beginPath();
        g.ellipse(wx, -3.6 * fl, 2.6, 4.6 * fl, ra, 0, Math.PI * 2);
        g.fill();
        g.stroke();
    });
    g.restore();
};
// Butterflies' wings: [middle, base, edge].
const FLY: [string, string, string][] = [
    ['#ec7a2a', '#9b3c12', '#3a2414'],
    ['#f7f5ea', '#d8d4bd', '#3b3a36'],
    ['#8fb4ee', '#4d73c6', '#2e3550'],
];
const drawFly = (g: CanvasRenderingContext2D, f: Fly, t: number) => {
    const sc = 1.25;
    const sit = f.state === 'sit',
        rate = f.state === 'land' ? 9 : f.state === 'circle' ? 12 : 15;
    const ang = sit ? 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.7 + f.ph)) : 0.7 + 0.62 * Math.sin(t * rate + f.ph);
    const [c0, c1, edge] = f.col;
    g.save();
    g.translate(f.x, f.y);
    g.rotate(sit ? f.tilt : Math.max(-0.4, Math.min(0.4, f.vx * 0.004)));
    g.scale(sc, sc);
    [-1, 1].forEach((side) => {
        g.save();
        g.scale(side * Math.max(0.06, Math.cos(ang)), 1);
        const gr = g.createRadialGradient(0, 0, 1, 0, 0, 17);
        gr.addColorStop(0, c1);
        gr.addColorStop(0.45, c0);
        gr.addColorStop(0.88, c0);
        gr.addColorStop(1, edge);
        g.fillStyle = gr;
        g.strokeStyle = edge;
        g.lineWidth = 0.7;
        g.beginPath();
        g.moveTo(0, 1);
        g.bezierCurveTo(9, 1, 14, 6, 11, 11);
        g.bezierCurveTo(7, 14, 2, 9, 0, 3);
        g.fill();
        g.stroke();
        g.beginPath();
        g.moveTo(0, -1);
        g.bezierCurveTo(4, -10, 14, -15, 17, -11);
        g.bezierCurveTo(17, -5, 10, 0, 0, 1);
        g.fill();
        g.stroke();
        g.fillStyle = edge;
        g.beginPath();
        g.moveTo(17, -11);
        g.bezierCurveTo(16, -7, 14, -6, 12, -6);
        g.bezierCurveTo(13, -9, 14, -12, 17, -11);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.85)';
        [
            [14.5, -9.5],
            [12.4, -11.2],
        ].forEach(([x, y]) => {
            g.beginPath();
            g.arc(x, y, 0.8, 0, Math.PI * 2);
            g.fill();
        });
        g.restore();
    });
    g.fillStyle = '#2b2118';
    g.beginPath();
    g.ellipse(0, 1.5, 1.2, 6.5, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#2b2118';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(-0.4, -4.5);
    g.quadraticCurveTo(-2, -8, -3.4, -10);
    g.moveTo(0.4, -4.5);
    g.quadraticCurveTo(2, -8, 3.4, -10);
    g.stroke();
    g.restore();
};

/** As the scene begins: four bees, arriving one by one. */
export const startBees = (world: World) => {
    const { w, h } = world,
        st: { bees: Bee[]; flies: Fly[] } = { bees: [], flies: [] };
    state.set(world, st);
    for (let i = 0; i < 4; i++)
        st.bees.push({
            x: i % 2 ? w + 20 : -20,
            y: rand(h * 0.2, h * 0.6),
            vx: 0,
            vy: 0,
            enter: 5 + i * 3,
            state: 'wander',
            target: null,
            next: 0,
            ph: rand(0, 6.3),
            face: 1,
            ox: 0,
            oy: 0,
            timer: 0,
            last: null,
            lx: 0,
            ly: 0,
            ax: 0,
            ay: 0,
            back: 0,
        });
};

/** One or two butterflies set off. */
export const sendButterflies = (world: World) => {
    const { ev, w, h } = world,
        t = ev!.start,
        st = state.get(world)!;
    const n = Math.random() < 0.6 ? 2 : 1,
        cols = [...FLY].sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) {
        const left = Math.random() < 0.5;
        st.flies.push({
            x: left ? -30 : w + 30,
            y: rand(h * 0.15, h * 0.55),
            vx: 0,
            vy: 0,
            state: 'wander',
            delay: t + i * 1.6,
            rest: rand(3.5, 5.5),
            col: cols[i],
            ph: rand(0, 6.3),
            target: null,
            tilt: rand(-0.25, 0.25),
            out: left ? 1 : -1,
            since: t + i * 1.6,
            face: 1,
            ox: 0,
            oy: 0,
            timer: 0,
            last: null,
        });
    }
};

export const drawInsects = (world: World) => {
    const { fc, t, dt, w, h } = world,
        st = state.get(world)!;
    const open = stemsOf(world).filter((f): f is Open => f.tip !== null && f.open > 0.85);
    const all: Visitor[] = [...st.bees, ...st.flies];
    // Each flower takes one visitor at a time: whoever has it, from choosing it until they leave it.
    const claim = (a: Visitor) => {
        const free = open.filter((f) => f !== a.last && !all.some((o) => o !== a && o.target === f));
        if (!free.length) return false;
        free.sort((p, q) => Math.hypot(p.tip[0] - a.x, p.tip[1] - a.y) - Math.hypot(q.tip[0] - a.x, q.tip[1] - a.y));
        a.target = free[Math.random() < 0.6 ? 0 : Math.min(free.length - 1, 1)];
        return true;
    };
    // Steer towards a point; the closer it is, the slower, so nothing snaps into place.
    const steer = (
        a: Visitor,
        tx: number,
        ty: number,
        maxSp: number,
        gain: number,
        resp: number,
        wob: [number, number],
    ) => {
        const dx = tx - a.x,
            dy = ty - a.y,
            d = Math.hypot(dx, dy) || 1,
            sp = Math.min(maxSp, d * gain);
        a.vx += ((dx / d) * sp + wob[0] - a.vx) * Math.min(1, dt * resp);
        a.vy += ((dy / d) * sp + wob[1] - a.vy) * Math.min(1, dt * resp);
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        return d;
    };
    const headOf = (f: Open) => [f.tip[0], f.tip[1] - 2];
    const settle = (a: Visitor, px: number, py: number, k: number) => {
        // Riding a swaying flower: follow it smoothly rather than being pinned to it.
        const nx = a.x + (px - a.x) * Math.min(1, dt * k),
            ny = a.y + (py - a.y) * Math.min(1, dt * k);
        a.vx = ((nx - a.x) / Math.max(dt, 1e-3)) * 0.2 + a.face * 2;
        a.vy = 0;
        a.x = nx;
        a.y = ny;
    };

    // Butterflies: flutter in, circle the flower, drift down onto it, rest with the wings opening and closing, then go.
    st.flies.forEach((f) => {
        if (t < f.delay) return;
        if (f.target && !open.includes(f.target)) {
            f.target = null;
            f.state = 'wander';
        }
        const calm = (d: number) => Math.min(1, d / 40);
        if (f.state === 'wander') {
            steer(f, w / 2 + Math.sin(t * 0.5 + f.ph) * w * 0.25, h * 0.3, 70, 1.2, 2.5, [
                Math.sin(t * 2.1 + f.ph) * 30,
                Math.sin(t * 7.5 + f.ph) * 55,
            ]);
            if (claim(f)) {
                f.state = 'approach';
                f.ox = (f.x < f.target!.tip[0] ? -1 : 1) * rand(24, 38);
                f.oy = -rand(24, 34);
            } else if (t - f.since > 9) f.state = 'leave';
        } else if (f.state === 'approach') {
            const [hx, hy] = headOf(f.target!),
                tx = hx + f.ox,
                ty = hy + f.oy;
            const d = Math.hypot(tx - f.x, ty - f.y);
            steer(f, tx, ty, 80, 1.5, 2.5, [
                Math.sin(t * 2.1 + f.ph) * 30 * calm(d),
                Math.sin(t * 7.5 + f.ph) * 55 * calm(d),
            ]);
            if (d < 8) {
                f.state = 'circle';
                f.timer = rand(1.4, 2.4);
            }
        } else if (f.state === 'circle') {
            const [hx, hy] = headOf(f.target!);
            steer(f, hx + Math.cos(t * 1.8 + f.ph) * 20, hy - 24 + Math.sin(t * 3.6 + f.ph) * 6, 60, 2.2, 3, [
                0,
                Math.sin(t * 9 + f.ph) * 18,
            ]);
            if ((f.timer -= dt) <= 0) f.state = 'land';
        } else if (f.state === 'land') {
            const [hx, hy] = headOf(f.target!);
            const d = steer(f, hx, hy - 6, 22, 1.6, 3, [
                0,
                Math.sin(t * 9 + f.ph) * 10 * calm(Math.hypot(hx - f.x, hy - 6 - f.y)),
            ]);
            if (d < 1.5) {
                f.state = 'sit';
                f.timer = f.rest;
            }
        } else if (f.state === 'sit') {
            const [hx, hy] = headOf(f.target!);
            settle(f, hx, hy - 6, 10);
            f.vx = 0;
            if ((f.timer -= dt) <= 0) {
                f.last = f.target;
                f.target = null;
                f.state = 'leave';
                f.vy = -40;
            }
        } else {
            steer(f, f.out > 0 ? w + 70 : -70, h * 0.05, 85, 1.5, 2, [
                Math.sin(t * 2.1 + f.ph) * 25,
                Math.sin(t * 7.5 + f.ph) * 50,
            ]);
            if (f.x < -50 || f.x > w + 50 || f.y < -50) f.dead = true;
        }
        drawFly(fc, f, t);
    });
    st.flies = st.flies.filter((f) => !f.dead);

    // Bees: zigzag over, hang in the air near the flower making a few tries at it, touch down,
    // crawl about on it a little, then lift off and go looking for the next.
    st.bees.forEach((b) => {
        if (t < b.enter) return;
        if (b.target && !open.includes(b.target)) {
            b.target = null;
            b.state = 'wander';
        }
        const zig = (k: number): [number, number] => [
            Math.sin(t * 5.3 + b.ph) * 40 * k,
            Math.cos(t * 6.1 + b.ph) * 35 * k,
        ];
        if (b.state === 'away') {
            steer(b, b.ax, b.ay, 95, 2, 3.5, zig(1));
            if (t > b.back) b.state = 'wander';
        } else if (b.state === 'wander') {
            steer(
                b,
                w / 2 + Math.sin(t * 0.3 + b.ph) * w * 0.3,
                h * 0.35 + Math.cos(t * 0.4 + b.ph) * h * 0.12,
                90,
                2,
                3.5,
                zig(1),
            );
            if (t >= b.next && claim(b)) {
                b.state = 'approach';
                b.ox = (b.x < b.target!.tip[0] ? -1 : 1) * rand(12, 20);
                b.oy = -rand(10, 16);
            }
        } else if (b.state === 'approach') {
            const [hx, hy] = headOf(b.target!),
                tx = hx + b.ox,
                ty = hy + b.oy,
                d = Math.hypot(tx - b.x, ty - b.y);
            steer(b, tx, ty, 95, 2.2, 3.5, zig(Math.min(1, d / 50)));
            if (d < 5) {
                b.state = 'hover';
                b.timer = rand(1.2, 2.6);
            }
        } else if (b.state === 'hover') {
            // Hanging in the air beside it, edging in and backing off.
            const [hx, hy] = headOf(b.target!),
                dip = 0.7 * smooth(Math.sin(t * 2.3 + b.ph) * 1.4);
            const tx = hx + b.ox * (1 - dip) + Math.sin(t * 3.1 + b.ph) * 3,
                ty = hy + b.oy * (1 - dip) + Math.cos(t * 2.7 + b.ph) * 2.5;
            steer(b, tx, ty, 50, 4, 5, [0, 0]);
            b.vx = b.vx * 0.9 + (hx - b.x) * 0.1;
            if ((b.timer -= dt) <= 0) b.state = 'land';
        } else if (b.state === 'land') {
            const [hx, hy] = headOf(b.target!),
                d = steer(b, hx, hy - 1, 18, 2.5, 5, [0, 0]);
            if (d < 1.2) {
                b.state = 'sit';
                b.timer = rand(2, 4.5);
                b.face = b.vx >= 0 ? 1 : -1;
            }
        } else if (b.state === 'sit') {
            const [hx, hy] = headOf(b.target!);
            settle(b, hx + Math.sin(t * 0.9 + b.ph) * 2.4, hy - 1 + Math.cos(t * 1.3 + b.ph) * 1.4, 8);
            b.vx = b.face * 4;
            if ((b.timer -= dt) <= 0) {
                b.state = 'lift';
                b.lx = b.x + rand(-20, 20);
                b.ly = b.y - rand(24, 34);
            }
        } else if (b.state === 'lift') {
            const d = steer(b, b.lx, b.ly, 60, 3, 4, [0, 0]);
            if (d < 5) {
                b.last = b.target;
                b.target = null;
                b.next = t + rand(0.4, 1.4);
                if (Math.random() < 0.25) {
                    b.state = 'away';
                    b.back = t + rand(3, 5);
                    b.ax = Math.random() < 0.5 ? -40 : w + 40;
                    b.ay = rand(h * 0.1, h * 0.5);
                } else b.state = 'wander';
            }
        }
        drawBee(fc, b, t);
    });
};
