// Fireworks, for the scenes with rockets in their sky (Bonfire Night, New Year): rockets with spark trails, then peony,
// willow, ring or crackle bursts, drawn additively on the night sky.
import { clamp01, easeOut, pick, rand } from '../../lib/util.ts';
import type { World } from '../world.ts';

type Shell = 'peony' | 'willow' | 'ring' | 'crackle';

export interface Spark {
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    life: number;
    drag: number;
    grav: number;
    /** 'r,g,b'. */
    col: string;
    size: number;
    /** How far back its streak reaches (seconds of its flight). */
    trail: number;
    ph: number;
    crackle?: boolean;
    popped?: boolean;
}

export interface Rocket {
    x0: number;
    /** Where on the land's far edge it rises from, set as it leaves. */
    y0?: number;
    x1: number;
    y1: number;
    /** Below 0 while it waits. */
    age: number;
    dur: number;
    type?: Shell;
    col?: string;
    /** What it does at the top, instead of bursting. */
    then?: (st: Fireworks, x: number, y: number) => void;
    done?: boolean;
}

export interface Fireworks {
    rockets: Rocket[];
    sparks: Spark[];
    flashes: { x: number; y: number; age: number }[];
    /** When the next one goes up (scene seconds). */
    next: number;
}

const state = new WeakMap<World, Fireworks>();
/** The fireworks in this world's sky. */
export const fireworksOf = (world: World) => {
    let st = state.get(world);
    if (!st) state.set(world, (st = { rockets: [], sparks: [], flashes: [], next: 0.4 }));
    return st;
};
/** An empty sky, the first rocket about to go: call it from the reset of every scene with fireworks. */
export const resetFireworks = (world: World) => {
    state.set(world, { rockets: [], sparks: [], flashes: [], next: 0.4 });
};

const burst = (st: Fireworks, x: number, y: number, type: Shell, col: string) => {
    st.flashes.push({ x, y, age: 0 });
    const n = { peony: 160, willow: 110, ring: 90, crackle: 130 }[type];
    const tilt = rand(0, Math.PI),
        squash = rand(0.35, 0.7);
    for (let i = 0; i < n; i++) {
        let vx: number, vy: number;
        if (type === 'ring') {
            const a = (i / n) * Math.PI * 2,
                sp = 210;
            const rx = Math.cos(a) * sp,
                ry = Math.sin(a) * sp * squash;
            vx = rx * Math.cos(tilt) - ry * Math.sin(tilt);
            vy = rx * Math.sin(tilt) + ry * Math.cos(tilt);
        } else {
            const a = rand(0, Math.PI * 2),
                sp = (type === 'willow' ? 150 : 235) * (0.35 + 0.65 * Math.cbrt(Math.random()));
            vx = Math.cos(a) * sp;
            vy = Math.sin(a) * sp;
        }
        st.sparks.push({
            x,
            y,
            vx,
            vy,
            age: 0,
            ph: rand(0, 6.3),
            life: type === 'willow' ? rand(2.4, 3.2) : rand(1.3, 2.0),
            drag: type === 'willow' ? 2.0 : 1.5,
            grav: type === 'willow' ? 38 : 65,
            col: type === 'willow' ? '255,196,92' : col,
            size: type === 'willow' ? 1.6 : 2.1,
            crackle: type === 'crackle',
            trail: type === 'willow' ? 0.09 : 0.045,
        });
    }
};
const launch = (st: Fireworks, palette: readonly string[], x1: number, y1: number) => {
    st.rockets.push({
        x0: x1 + rand(-50, 50),
        x1,
        y1,
        age: 0,
        dur: rand(0.8, 1.15),
        type: pick<Shell>(['peony', 'peony', 'willow', 'ring', 'crackle']),
        col: pick(palette),
    });
};
const step = (st: Fireworks, world: World) => {
    const { bc: g, w, h, dt, gx, gy, grx, gry, groundAt } = world;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    // Nothing shows in front of the land: rockets rise from behind its far edge, and sparks that fall
    // that low drop out of sight behind it.
    g.beginPath();
    g.rect(0, 0, w, h);
    g.ellipse(gx, gy, grx * 0.97, gry * 0.92, 0, 0, Math.PI * 2);
    g.clip('evenodd');
    st.rockets.forEach((r) => {
        r.age += dt;
        if (r.age < 0) return;
        if (r.y0 === undefined) {
            r.x0 = Math.max(gx - grx * 0.85, Math.min(gx + grx * 0.85, r.x0));
            r.y0 = groundAt(r.x0, -0.85);
        }
        const f = clamp01(r.age / r.dur),
            x = r.x0 + (r.x1 - r.x0) * f,
            y = r.y0 + (r.y1 - r.y0) * easeOut(f);
        st.sparks.push({
            x,
            y,
            vx: rand(-15, 15),
            vy: rand(20, 50),
            age: 0,
            life: rand(0.3, 0.6),
            drag: 2,
            grav: 30,
            col: '255,190,120',
            size: 1.4,
            trail: 0.02,
            ph: 0,
        });
        g.fillStyle = 'rgba(255,230,190,0.9)';
        g.beginPath();
        g.arc(x, y, 1.8, 0, Math.PI * 2);
        g.fill();
        if (f >= 1) {
            r.done = true;
            if (r.then) r.then(st, x, y);
            else burst(st, x, y, r.type!, r.col!);
        }
    });
    st.rockets = st.rockets.filter((r) => !r.done);
    st.flashes.forEach((fl) => {
        fl.age += dt;
        const a = 1 - fl.age / 0.3;
        if (a <= 0) return;
        const gr = g.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, 70);
        gr.addColorStop(0, `rgba(255,250,235,${0.45 * a * a})`);
        gr.addColorStop(1, 'rgba(255,240,200,0)');
        g.fillStyle = gr;
        g.fillRect(fl.x - 70, fl.y - 70, 140, 140);
    });
    st.flashes = st.flashes.filter((fl) => fl.age < 0.3);
    // Sparks are drawn in batches, one path per colour, size and step of brightness, not one stroke each.
    const born: Spark[] = [],
        batch = new Map<string, number[]>();
    st.sparks.forEach((p) => {
        p.age += dt;
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy = p.vy * k + p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        let a = Math.pow(clamp01(1 - p.age / p.life), 1.2);
        if (p.age > p.life * 0.55) a *= 0.55 + 0.45 * Math.sin(p.age * 38 + p.ph);
        if (p.crackle && !p.popped && p.age > p.life * 0.7) {
            p.popped = true;
            for (let i = 0; i < 2; i++)
                born.push({
                    x: p.x,
                    y: p.y,
                    vx: rand(-40, 40),
                    vy: rand(-40, 40),
                    age: 0,
                    life: 0.18,
                    drag: 3,
                    grav: 0,
                    col: '255,255,255',
                    size: 2.4,
                    trail: 0.01,
                    ph: 0,
                });
            p.age = p.life;
        }
        const q = Math.round(a * 10);
        if (q <= 0) return;
        const key = p.col + '|' + p.size + '|' + q;
        let b = batch.get(key);
        if (!b) batch.set(key, (b = []));
        b.push(p.x - p.vx * p.trail, p.y - p.vy * p.trail, p.x, p.y);
    });
    batch.forEach((b, key) => {
        const [col, size, q] = key.split('|');
        g.strokeStyle = `rgba(${col},${+q / 10})`;
        g.lineWidth = +size;
        g.beginPath();
        for (let i = 0; i < b.length; i += 4) {
            g.moveTo(b[i], b[i + 1]);
            g.lineTo(b[i + 2], b[i + 3]);
        }
        g.stroke();
    });
    st.sparks = st.sparks.filter((p) => p.age < p.life).concat(born);
    g.restore();
};
/** One frame of the fireworks: rockets in these colours ('r,g,b'), the next one gap() seconds after each. */
export const drawFireworks = (world: World, palette: readonly string[], gap: () => number) => {
    const { t, w, H0 } = world,
        st = fireworksOf(world);
    if (t >= st.next) {
        launch(st, palette, rand(w * 0.08, w * 0.92), rand(H0 * 0.08, H0 * 0.45));
        st.next = t + gap();
    }
    step(st, world);
};
