// Bonfire Night: a bonfire on the left with smoke and embers going up from it, a Catherine wheel on its post on the right, and
// fireworks behind the star. The fire, the wheel and each burst light the star and the ground.
import { fillGlow } from '../elements/backdrop.ts';
import { drawFireworks, fireLight, fireOnGround, resetFireworks } from '../elements/fireworks.ts';
import { standPyre } from '../elements/pyre.ts';
import { drawWheel, resetWheel, standWheel, turnWheel } from '../elements/wheel.ts';
import { clamp01, rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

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

// For each engine running it: where the fire stands (its foot, in CSS px), and what rises from it.
interface Fire {
    fireX: number;
    fireY: number;
    smoke: Bit[];
    flames: Flame[];
    embers: Ember[];
}
const state = new WeakMap<World, Fire>();
const own = (world: World) => {
    let st = state.get(world);
    if (!st) state.set(world, (st = { fireX: 0, fireY: 0, smoke: [], flames: [], embers: [] }));
    return st;
};
/** The fire's flicker. */
const flicker = (t: number) => 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3);
/** How hard the wheel is burning (0 to 1). */
const burning = (world: World) => Math.max(world.on('wheel'), world.on('finale'));
// Firework colours (r,g,b).
const COLOURS = ['255,90,80', '255,170,70', '80,220,190', '200,120,255', '255,230,90', '110,170,255'];

/** Where the fire is: star pixels across, and how near. */
const AT = 15,
    DEPTH = 0.2;
/** How big its flames are drawn: they are laid out in pixels for a star this many times its own size. */
const sizeOf = ({ s }: World) => s / 0.46;

// Soft round blobs, drawn once: a loose flame at each stage of its life, and a puff of smoke.
const STAGES = 6;
const blob = (stops: readonly (readonly [number, string])[]) => {
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const g = c.getContext('2d')!,
        soft = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    stops.forEach(([o, col]) => soft.addColorStop(o, col));
    g.fillStyle = soft;
    g.fillRect(0, 0, 48, 48);
    return c;
};
let blobs: { flames: HTMLCanvasElement[]; smoke: HTMLCanvasElement } | undefined;
const makeBlobs = () => ({
    flames: Array.from({ length: STAGES }, (_, i) => {
        const k = (i + 0.5) / STAGES;
        return blob([
            [0, `rgba(255,${Math.round(200 - 120 * k)},${Math.round(90 - 70 * k)},${0.55 * (1 - k)})`],
            [1, 'rgba(220,70,20,0)'],
        ]);
    }),
    smoke: blob([
        [0, 'rgba(150,140,140,1)'],
        [1, 'rgba(150,140,140,0)'],
    ]),
});

// Tongues of flame, this many across, licking up from the wood. (Drawn round 0, 0, the fire's foot.)
const drawTongues = (g: CanvasRenderingContext2D, t: number, many: number, much: number, front = false) => {
    for (let i = 0; i < many; i++) {
        const off = i / (many - 1) - 0.5,
            nz = 0.5 + 0.5 * Math.sin(t * 6.3 + i * 1.9) * Math.sin(t * 3.7 + i * 0.7),
            H = (55 + 110 * (1 - Math.abs(off) * 1.7)) * (0.65 + 0.4 * nz) * much,
            wd = 10 + 8 * (1 - Math.abs(off) * 1.5),
            bx = off * 74,
            sw = Math.sin(t * 4.2 + i * 2.1) * 8 + Math.sin(t * 9.5 + i) * 3,
            fg = g.createLinearGradient(0, 0, 0, -H);
        // (In front of the wood, coming out of it: nothing at the foot.)
        fg.addColorStop(0, front ? 'rgba(255,190,80,0)' : 'rgba(255,250,215,0.85)');
        fg.addColorStop(0.3, 'rgba(255,196,80,0.6)');
        fg.addColorStop(0.7, 'rgba(240,110,25,0.32)');
        fg.addColorStop(1, 'rgba(180,50,10,0)');
        g.fillStyle = fg;
        g.beginPath();
        g.moveTo(bx - wd, 0);
        g.bezierCurveTo(bx - wd * 1.1, -H * 0.35, bx + sw * 0.4 - wd * 0.4, -H * 0.7, bx + sw, -H);
        g.bezierCurveTo(bx + sw * 0.4 + wd * 0.4, -H * 0.7, bx + wd * 1.1, -H * 0.35, bx + wd, 0);
        g.closePath();
        g.fill();
    }
};
/** The body of the fire, behind its wood. */
const drawFire = (world: World) => {
    const { bc: g, t, dt, quality } = world,
        st = own(world),
        { fireX, fireY } = st,
        k = sizeOf(world),
        art = (blobs ??= makeBlobs());
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(fireX, fireY);
    g.scale(k, k);
    drawTongues(g, t, 11, 1);
    // Loose flames that break off the top and burn out as they rise.
    for (let i = 0; i < [30, 50, 70][quality] * dt; i++)
        st.flames.push({
            x: rand(-24, 24),
            y: -rand(30, 110),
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
        const u = f.age / f.life,
            r = f.r * (1 - 0.6 * u);
        if (u < 1) g.drawImage(art.flames[Math.floor(u * STAGES)], f.x - r * 0.7, f.y - r * 1.3, r * 1.4, r * 2.6);
    });
    st.flames = st.flames.filter((f) => f.age < f.life);
    g.restore();
};
/** What of it licks round the front of the wood, and its glare. */
const drawLicks = (world: World) => {
    const { fc: g, t } = world,
        { fireX, fireY } = own(world),
        k = sizeOf(world);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(fireX, fireY - 7 * k);
    g.scale(k, k);
    g.globalAlpha = 0.7;
    drawTongues(g, t * 1.1 + 40, 6, 0.8, true);
    g.globalAlpha = 1;
    const cg = g.createRadialGradient(0, -34, 2, 0, -34, 74);
    cg.addColorStop(0, `rgba(255,220,140,${0.34 * flicker(t)})`);
    cg.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = cg;
    g.fillRect(-74, -108, 148, 148);
    g.restore();
};

export const bonfire: Scene = {
    id: 'bonfire',
    label: 'Bonfire Night',
    kind: 'occasion',
    night: true,
    // (The last of the light, through everyone's smoke.)
    nightSky: [
        [0, '#050a1e'],
        [0.4, '#0e1836'],
        [0.6, '#262a50'],
        [0.76, '#574459'],
        [0.85, '#32314f'],
        [1, '#1b2647'],
    ],
    skyline: 0.76,
    turf: {
        base: '#3e352a',
        blobs: ['#2d271f', '#4b4033', '#352d24'],
        sway: 0.3,
        grass: { n: 110, len: [3, 8], cols: ['#45452d', '#575336'], wd: 1 },
    },
    // The fire's light.
    sunlight: { at: [AT, 770], reach: 260, colour: '#ff9a3c', edges: 1, warmth: 0.5, glass: 1, flicker },
    keyFrom: [-900, 260, 420],
    nightLight: { sky: '#5a5f96', ground: '#7a4a2c', key: '#ff9a4c', env: 0.35, dim: 0.5 },
    lampLit: 0.5,
    events: [
        { id: 'wheel', label: 'Catherine wheel', dur: 7 },
        { id: 'finale', label: 'finale', dur: 6 },
    ],
    when: 'On the site: 5 November',
    alt: 'The star at night, lit orange by a bonfire on its left with embers rising from it, a Catherine wheel on a post on its right, now and then spinning and throwing off sparks, and fireworks bursting behind, colouring the star as they go',
    shows: (d) => d.getMonth() === 10 && d.getDate() === 5,

    reset(world) {
        const st = own(world);
        st.fireX = world.X(AT);
        st.fireY = world.groundAt(st.fireX, DEPTH);
        st.smoke = [];
        st.flames = [];
        st.embers = [];
        resetFireworks(world);
        resetWheel(world);
    },

    props(_, stand) {
        standPyre(stand, AT, DEPTH, flicker);
        standWheel(stand);
    },

    // The light on the grass: the fire's, falling away from it, and the fireworks'.
    afterGround(world) {
        const { bc, gx, gy, grx, gry, t } = world,
            fl = flicker(t),
            from = Math.max(-0.8, (own(world).fireX - gx) / grx) * grx,
            pool = bc.createRadialGradient(from, 0, 0, from, 0, grx * 0.8);
        bc.save();
        bc.globalCompositeOperation = 'lighter';
        bc.translate(gx, gy);
        bc.scale(1, gry / grx);
        pool.addColorStop(0, `rgba(255,150,60,${0.5 * fl})`);
        pool.addColorStop(0.35, `rgba(225,110,40,${0.3 * fl})`);
        pool.addColorStop(1, 'rgba(180,70,20,0)');
        bc.fillStyle = pool;
        // (Out to where it ends, past the oval, so that it fades and doesn't stop.)
        bc.fillRect(from - grx * 0.8, -grx * 0.8, grx * 1.6, grx * 1.6);
        bc.restore();
        fireOnGround(world, 0.36);
    },

    sky(world) {
        // The fire's light on the night.
        const { bc, t, w } = world,
            { fireX, fireY } = own(world);
        const fl = flicker(t);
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
            { fireX, fireY } = st,
            k = sizeOf(world),
            { smoke } = (blobs ??= makeBlobs());
        // A faint smoke going up behind the star.
        if (Math.random() < dt * 5)
            st.smoke.push({
                x: fireX + rand(-8, 8),
                y: fireY - 120 * k,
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
            bc.globalAlpha = 0.16 * Math.sin(Math.PI * clamp01(p.age / p.life));
            bc.drawImage(smoke, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        });
        bc.restore();
        st.smoke = st.smoke.filter((p) => p.age < p.life);
        // The rockets come thick and fast in the finale.
        drawFireworks(world, COLOURS, () => (world.on('finale') > 0.2 ? rand(0.08, 0.16) : rand(0.3, 0.7)));
        turnWheel(world, burning(world));
        fireLight(world);
        drawFire(world);
    },

    ground(world) {
        drawLicks(world);
        drawWheel(world, burning(world));
    },

    particles(world) {
        const { fc, t, dt, quality } = world,
            st = own(world),
            { fireX, fireY } = st,
            k = sizeOf(world);
        for (let i = 0; i < [30, 50, 70][quality] * dt; i++)
            st.embers.push({
                x: fireX + rand(-20, 20) * k,
                y: fireY - rand(40, 120) * k,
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
