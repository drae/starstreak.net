// Bonfire Night: a bonfire on the left with smoke and embers going up from it, and fireworks behind the star.
import { fillGlow } from '../elements/backdrop.ts';
import { drawFireworks, resetFireworks } from '../elements/fireworks.ts';
import { clamp01, rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

interface Stick {
    bx: number;
    by: number;
    tx: number;
    ty: number;
    w: number;
    front: boolean;
}
/** Something rising from the fire: a puff of smoke, a loose flame or an ember. */
interface Bit {
    x: number;
    y: number;
    vx: number;
    r: number;
    age: number;
    life: number;
}
type Flame = Bit & { vy: number };
type Ember = Flame & { ph: number };

// For each engine running it: the fire's sticks, where it stands (its foot, in CSS px), and what rises from it.
interface Fire {
    sticks: Stick[];
    fireX: number;
    fireY: number;
    smoke: Bit[];
    flames: Flame[];
    embers: Ember[];
}
const state = new WeakMap<World, Fire>();
const own = (world: World) => {
    let st = state.get(world);
    if (!st) state.set(world, (st = { sticks: [], fireX: 0, fireY: 0, smoke: [], flames: [], embers: [] }));
    return st;
};
// Firework colours (r,g,b).
const COLOURS = ['255,90,80', '255,170,70', '80,220,190', '200,120,255', '255,230,90', '110,170,255'];

// The bonfire: sticks in a cone, flames that lick and flicker.
const drawSticks = (world: World, front: boolean, glow: number) => {
    const g = world.fc,
        { sticks, fireX, fireY } = own(world);
    g.lineCap = 'round';
    sticks.forEach((k) => {
        if (k.front !== front) return;
        g.strokeStyle = front ? 'rgba(40,18,6,0.8)' : '#1b0f07';
        g.lineWidth = k.w;
        g.beginPath();
        g.moveTo(fireX + k.bx, fireY + k.by);
        g.lineTo(fireX + k.tx, fireY + k.ty);
        g.stroke();
        // The side facing the fire glows.
        g.strokeStyle = `rgba(255,${(150 + 60 * glow) | 0},70,${0.35 + 0.3 * glow})`;
        g.lineWidth = Math.max(0.7, k.w * 0.4);
        const f = 0.55;
        g.beginPath();
        g.moveTo(fireX + k.bx * 0.96, fireY + k.by);
        g.lineTo(fireX + k.bx + (k.tx - k.bx) * f, fireY + k.by + (k.ty - k.by) * f);
        g.stroke();
    });
};
const drawFire = (world: World) => {
    const { fc: g, t, dt } = world,
        st = own(world),
        { fireX, fireY } = st;
    const glow = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3);
    // Light pooled on the ground round it.
    g.save();
    g.translate(fireX, fireY);
    g.scale(1, 0.3);
    const pg = g.createRadialGradient(0, 0, 4, 0, 0, 120);
    pg.addColorStop(0, `rgba(255,150,60,${0.55 * glow})`);
    pg.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = pg;
    g.beginPath();
    g.arc(0, 0, 120, 0, Math.PI * 2);
    g.fill();
    g.restore();
    drawSticks(world, false, glow);
    drawSticks(world, true, glow);
    g.save();
    g.globalCompositeOperation = 'lighter';
    // The body of the fire: tongues that lick up through the sticks.
    for (let i = 0; i < 11; i++) {
        const off = i / 10 - 0.5,
            nz = 0.5 + 0.5 * Math.sin(t * 6.3 + i * 1.9) * Math.sin(t * 3.7 + i * 0.7);
        const H = (55 + 110 * (1 - Math.abs(off) * 1.7)) * (0.65 + 0.4 * nz),
            wd = 10 + 8 * (1 - Math.abs(off) * 1.5),
            bx = fireX + off * 74,
            base = fireY;
        const sw = Math.sin(t * 4.2 + i * 2.1) * 8 + Math.sin(t * 9.5 + i) * 3;
        const fg = g.createLinearGradient(0, base, 0, base - H);
        fg.addColorStop(0, 'rgba(255,250,215,0.85)');
        fg.addColorStop(0.3, 'rgba(255,196,80,0.6)');
        fg.addColorStop(0.7, 'rgba(240,110,25,0.32)');
        fg.addColorStop(1, 'rgba(180,50,10,0)');
        g.fillStyle = fg;
        g.beginPath();
        g.moveTo(bx - wd, base);
        g.bezierCurveTo(bx - wd * 1.1, base - H * 0.35, bx + sw * 0.4 - wd * 0.4, base - H * 0.7, bx + sw, base - H);
        g.bezierCurveTo(bx + sw * 0.4 + wd * 0.4, base - H * 0.7, bx + wd * 1.1, base - H * 0.35, bx + wd, base);
        g.closePath();
        g.fill();
    }
    // Loose flames that break off the top and burn out as they rise.
    for (let i = 0; i < 70 * dt; i++)
        st.flames.push({
            x: fireX + rand(-24, 24),
            y: fireY - rand(30, 110),
            vx: rand(-12, 12),
            vy: -rand(70, 130),
            r: rand(7, 13),
            age: 0,
            life: rand(0.45, 0.9),
        });
    st.flames.forEach((f) => {
        f.age += dt;
        f.x += (f.vx + Math.sin(t * 6 + f.r) * 15) * dt;
        f.y += f.vy * dt;
        const k = f.age / f.life,
            r = f.r * (1 - 0.6 * k);
        const fg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
        fg.addColorStop(0, `rgba(255,${(200 - 120 * k) | 0},${(90 - 70 * k) | 0},${0.5 * (1 - k)})`);
        fg.addColorStop(1, 'rgba(220,70,20,0)');
        g.fillStyle = fg;
        g.beginPath();
        g.ellipse(f.x, f.y, r * 0.7, r * 1.3, 0, 0, Math.PI * 2);
        g.fill();
    });
    st.flames = st.flames.filter((f) => f.age < f.life);
    const cg = g.createRadialGradient(fireX, fireY - 30, 2, fireX, fireY - 30, 60);
    cg.addColorStop(0, `rgba(255,235,170,${0.45 * glow})`);
    cg.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = cg;
    g.beginPath();
    g.arc(fireX, fireY - 30, 60, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // Logs lying across the front and a heap of glowing embers, over the foot of the flames.
    g.save();
    const heap = g.createLinearGradient(0, fireY - 10, 0, fireY + 8);
    heap.addColorStop(0, '#5a1e08');
    heap.addColorStop(1, '#170a04');
    g.fillStyle = heap;
    g.beginPath();
    g.moveTo(fireX - 62, fireY + 6);
    for (let i = 0; i <= 14; i++) {
        const x = fireX - 62 + i * (124 / 14);
        g.lineTo(x, fireY - 3 - Math.sin(i * 1.7) * 3 - (1 - Math.abs(i - 7) / 7) * 7);
    }
    g.lineTo(fireX + 62, fireY + 6);
    g.quadraticCurveTo(fireX, fireY + 13, fireX - 62, fireY + 6);
    g.fill();
    [
        [-58, 6, -4, -10],
        [56, 8, 6, -6],
        [-26, 10, 34, 8],
        [-8, 4, 40, -9],
    ].forEach(([x1, y1, x2, y2]) => {
        const lg = g.createLinearGradient(0, fireY + Math.min(y1, y2) - 4, 0, fireY + Math.max(y1, y2) + 4);
        lg.addColorStop(0, '#6a3214');
        lg.addColorStop(1, '#1e0f07');
        g.strokeStyle = lg;
        g.lineWidth = 7;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(fireX + x1, fireY + y1);
        g.lineTo(fireX + x2, fireY + y2);
        g.stroke();
        g.strokeStyle = `rgba(255,140,50,${0.5 + 0.3 * glow})`;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(fireX + x1, fireY + y1 - 3);
        g.lineTo(fireX + x2, fireY + y2 - 3);
        g.stroke();
    });
    g.restore();
    // Embers glowing in the bed.
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
        const a = i * 2.4,
            r = 6 + (i % 5) * 5,
            fl = 0.5 + 0.5 * Math.sin(t * 7 + i * 1.3);
        g.fillStyle = `rgba(255,${(110 + 60 * fl) | 0},40,${0.5 * fl})`;
        g.beginPath();
        g.ellipse(fireX + Math.cos(a) * r, fireY + 2 + Math.sin(a) * r * 0.22, 3.5, 1.6, 0, 0, Math.PI * 2);
        g.fill();
    }
    g.restore();
};

export const bonfire: Scene = {
    id: 'bonfire',
    label: 'Bonfire Night',
    kind: 'occasion',
    night: true,
    turf: {
        base: '#3e352a',
        blobs: ['#2d271f', '#4b4033', '#352d24'],
        sway: 0.3,
        grass: { n: 110, len: [3, 8], cols: ['#45452d', '#575336'], wd: 1 },
    },
    events: [{ id: 'finale', label: 'finale', dur: 4.5 }],
    when: 'On the site: 5 November',
    alt: 'The star at night above a bonfire, with fireworks and embers rising',
    shows: (d) => d.getMonth() === 10 && d.getDate() === 5,

    init(world) {
        // Sticks leaning in to a point, some crossing past it, set once.
        own(world).sticks = Array.from({ length: 26 }, (_, i) => {
            const a = (i / 26) * Math.PI * 2 + rand(-0.12, 0.12),
                r = rand(40, 52);
            return {
                bx: Math.cos(a) * r,
                by: Math.sin(a) * r * 0.26 + 3,
                tx: rand(-8, 8) - Math.cos(a) * rand(-4, 10),
                ty: -rand(100, 130),
                w: rand(1.2, 2.4),
                front: Math.sin(a) > 0,
            };
        });
    },

    reset(world) {
        const st = own(world);
        st.fireX = world.X(15);
        st.fireY = world.groundAt(st.fireX, 0.2);
        st.smoke = [];
        st.flames = [];
        st.embers = [];
        resetFireworks(world);
    },

    sky(world) {
        // The fire's light on the night.
        const { bc, t, w } = world,
            { fireX, fireY } = own(world);
        const fl = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3);
        const gr = bc.createRadialGradient(fireX, fireY - 20, 10, fireX, fireY - 20, w * 0.62);
        gr.addColorStop(0, `rgba(255,140,40,${0.75 * fl})`);
        gr.addColorStop(0.5, `rgba(220,80,20,${0.3 * fl})`);
        gr.addColorStop(1, 'rgba(200,60,20,0)');
        bc.fillStyle = gr;
        fillGlow(bc, world, fireX, fireY - 20, w * 0.62);
    },

    behindEvents(world) {
        const { bc, t, dt } = world,
            st = own(world),
            { fireX, fireY } = st;
        // A faint smoke going up behind the star.
        if (Math.random() < dt * 5)
            st.smoke.push({
                x: fireX + rand(-8, 8),
                y: fireY - 120,
                r: rand(8, 12),
                age: 0,
                life: rand(5, 8),
                vx: rand(4, 12),
            });
        bc.save();
        st.smoke.forEach((p) => {
            p.age += dt;
            p.x += (p.vx + Math.sin(t * 0.7 + p.r) * 6) * dt;
            p.y -= 26 * dt;
            p.r += 7 * dt;
            const a = 0.16 * Math.sin(Math.PI * clamp01(p.age / p.life));
            const rg = bc.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
            rg.addColorStop(0, `rgba(150,140,140,${a})`);
            rg.addColorStop(1, 'rgba(150,140,140,0)');
            bc.fillStyle = rg;
            bc.beginPath();
            bc.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            bc.fill();
        });
        bc.restore();
        st.smoke = st.smoke.filter((p) => p.age < p.life);
        // The rockets come thick and fast in the finale.
        drawFireworks(world, COLOURS, () => (world.on('finale') > 0.2 ? rand(0.08, 0.16) : rand(0.3, 0.7)));
    },

    ground(world) {
        drawFire(world);
    },

    particles(world) {
        const { fc, t, dt } = world,
            st = own(world),
            { fireX, fireY } = st;
        for (let i = 0; i < 70 * dt && st.embers.length < 170; i++)
            st.embers.push({
                x: fireX + rand(-20, 20),
                y: fireY - rand(40, 120),
                vx: rand(-25, 25),
                vy: -rand(80, 210),
                age: 0,
                life: rand(1.2, 3.2),
                r: rand(0.6, 1.5),
                ph: rand(0, 6.3),
            });
        fc.save();
        fc.globalCompositeOperation = 'lighter';
        fc.lineCap = 'round';
        st.embers.forEach((p) => {
            p.age += dt;
            p.vy *= 1 - 0.35 * dt;
            const vx = p.vx + Math.sin(t * 2 + p.ph) * 18;
            p.x += vx * dt;
            p.y += p.vy * dt;
            const a = clamp01(1 - p.age / p.life) * (0.55 + 0.45 * Math.sin(t * 13 + p.ph * 5));
            fc.strokeStyle = `rgba(255,${(170 + 60 * Math.sin(p.ph)) | 0},70,${a})`;
            fc.lineWidth = p.r;
            fc.beginPath();
            fc.moveTo(p.x, p.y);
            fc.lineTo(p.x - vx * 0.03, p.y - p.vy * 0.03);
            fc.stroke();
        });
        fc.restore();
        st.embers = st.embers.filter((p) => p.age < p.life);
    },
};
