// Halloween: dusk under a big moon and wispy clouds, bats, glowing pumpkins in the grass, and a witch flying past.
import { rand, clamp01, easeOutBack } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

interface Bat {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    ph: number;
    /** The smaller, further bats fly behind the star. */
    behind: boolean;
}

interface Cloud {
    img: HTMLCanvasElement;
    x: number;
    y: number;
    v: number;
    a: number;
}

// What the scene keeps between frames, for each engine running it.
const state = new WeakMap<World, { bats: Bat[]; clouds: Cloud[] }>();
const own = (world: World) => {
    let st = state.get(world);
    if (!st) state.set(world, (st = { bats: [], clouds: [] }));
    return st;
};

const bat = (g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, ph: number) => {
    const flap = Math.sin(t * 14 + ph);
    g.save();
    g.translate(x, y);
    g.fillStyle = '#0e0818';
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(-r * 0.5, -r * 0.6 * flap, -r * 1.3, -r * 0.2 * flap);
    g.quadraticCurveTo(-r * 0.9, r * 0.1, -r * 0.7, r * 0.35);
    g.quadraticCurveTo(-r * 0.4, r * 0.15, 0, r * 0.4);
    g.quadraticCurveTo(r * 0.4, r * 0.15, r * 0.7, r * 0.35);
    g.quadraticCurveTo(r * 0.9, r * 0.1, r * 1.3, -r * 0.2 * flap);
    g.quadraticCurveTo(r * 0.5, -r * 0.6 * flap, 0, 0);
    g.fill();
    g.beginPath();
    g.ellipse(0, r * 0.1, r * 0.22, r * 0.35, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
};

// Pumpkins and squashes sitting on the ground at (x, y), lit from inside when carved. About 90 px wide at scale 1.
const GOURDS: Record<string, { wx: number; ry: number; cols: readonly string[]; deep?: boolean }> = {
    round: { wx: 1, ry: 32, cols: ['#c4560f', '#e06a14', '#ee7a1c'] },
    tall: { wx: 0.72, ry: 44, cols: ['#b84d0c', '#d8640f', '#e8741a'] },
    plump: { wx: 1.12, ry: 34, cols: ['#bf520e', '#dc6612', '#ec781c'] },
    yellow: { wx: 1, ry: 28, cols: ['#d29a12', '#ebb626', '#f6ca44'], deep: true },
    gold: { wx: 0.95, ry: 30, cols: ['#c97a10', '#e8951c', '#f5aa2e'], deep: true },
};

const face = (g: CanvasRenderingContext2D, kind: string) => {
    g.beginPath();
    if (kind === 'classic') {
        g.moveTo(-24, -8);
        g.lineTo(-10, -8);
        g.lineTo(-17, -20);
        g.closePath();
        g.moveTo(10, -8);
        g.lineTo(24, -8);
        g.lineTo(17, -20);
        g.closePath();
        g.moveTo(-4, 0);
        g.lineTo(4, 0);
        g.lineTo(0, -6);
        g.closePath();
        g.moveTo(-28, 8);
        g.quadraticCurveTo(0, 2, 28, 8);
        g.lineTo(22, 16);
        g.lineTo(16, 11);
        g.lineTo(9, 20);
        g.lineTo(2, 13);
        g.lineTo(-5, 21);
        g.lineTo(-12, 13);
        g.lineTo(-19, 19);
        g.closePath();
    } else if (kind === 'happy') {
        g.arc(-12, -9, 6, 0, Math.PI * 2);
        g.moveTo(18, -9);
        g.arc(12, -9, 6, 0, Math.PI * 2);
        g.moveTo(-21, 3);
        g.quadraticCurveTo(0, 28, 21, 3);
        g.quadraticCurveTo(0, 14, -21, 3);
    } else if (kind === 'scary') {
        g.moveTo(-26, -12);
        g.lineTo(-6, -4);
        g.lineTo(-13, -18);
        g.closePath();
        g.moveTo(26, -12);
        g.lineTo(6, -4);
        g.lineTo(13, -18);
        g.closePath();
        g.moveTo(-26, 4);
        g.lineTo(26, 4);
        g.lineTo(20, 18);
        g.lineTo(13, 10);
        g.lineTo(7, 22);
        g.lineTo(0, 12);
        g.lineTo(-7, 22);
        g.lineTo(-13, 10);
        g.lineTo(-20, 18);
        g.closePath();
    } else if (kind === 'surprised') {
        g.ellipse(-11, -9, 5, 8, 0, 0, Math.PI * 2);
        g.moveTo(16, -9);
        g.ellipse(11, -9, 5, 8, 0, 0, Math.PI * 2);
        g.moveTo(7, 12);
        g.ellipse(0, 12, 7, 9, 0, 0, Math.PI * 2);
    } else if (kind === 'sleepy') {
        g.moveTo(-17, -7);
        g.quadraticCurveTo(-10, 2, -3, -7);
        g.quadraticCurveTo(-10, -2, -17, -7);
        g.moveTo(3, -7);
        g.quadraticCurveTo(10, 2, 17, -7);
        g.quadraticCurveTo(10, -2, 3, -7);
        g.moveTo(-9, 5);
        g.quadraticCurveTo(0, 15, 9, 5);
        g.quadraticCurveTo(0, 9, -9, 5);
    }
    g.fill();
};

const gourd = (
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    sc: number,
    t: number,
    seed: number,
    kind: string,
    look: string,
) => {
    if (sc <= 0.01) return;
    const fl = 0.8 + 0.2 * Math.sin(t * 13 + seed) * Math.sin(t * 7.7 + seed * 2);
    g.save();
    if (look) {
        const glow = g.createRadialGradient(x, y, 4, x, y, 110 * sc);
        glow.addColorStop(0, `rgba(255,150,40,${0.32 * fl})`);
        glow.addColorStop(1, 'rgba(255,120,30,0)');
        g.fillStyle = glow;
        g.fillRect(x - 110 * sc, y - 110 * sc, 220 * sc, 220 * sc);
    }
    g.translate(x, y);
    g.scale(sc, sc);
    let cy: number, top: number, fw: number, fh: number;
    if (kind === 'butternut') {
        // A butternut squash: a round bulb with a long neck, standing up.
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.beginPath();
        g.ellipse(0, 2, 30, 6, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#d9a75c';
        g.beginPath();
        g.moveTo(-14, -34);
        g.quadraticCurveTo(-32, -26, -28, -12);
        g.quadraticCurveTo(-24, 0, 0, 0);
        g.quadraticCurveTo(24, 0, 28, -12);
        g.quadraticCurveTo(32, -26, 14, -34);
        g.quadraticCurveTo(12, -66, 8, -74);
        g.quadraticCurveTo(0, -80, -8, -74);
        g.quadraticCurveTo(-12, -66, -14, -34);
        g.fill();
        g.fillStyle = 'rgba(255,240,200,0.25)';
        g.beginPath();
        g.ellipse(-6, -50, 3, 18, 0, 0, Math.PI * 2);
        g.fill();
        cy = -15;
        top = -76;
        fw = 1.05;
        fh = 1.05;
    } else {
        const d = GOURDS[kind];
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.beginPath();
        g.ellipse(0, 2, 50 * d.wx, 8, 0, 0, Math.PI * 2);
        g.fill();
        [
            [-30, 22, 0],
            [30, 22, 0],
            [-16, 26, 1],
            [16, 26, 1],
            [0, 27, 2],
        ].forEach(([dx, rx, c]) => {
            g.fillStyle = d.cols[c];
            g.beginPath();
            g.ellipse(dx * d.wx, -d.ry, rx * d.wx, d.ry, 0, 0, Math.PI * 2);
            g.fill();
        });
        g.strokeStyle = 'rgba(60,30,5,0.4)';
        g.lineWidth = 1.5;
        [-22, -8, 8, 22].forEach((dx) => {
            g.beginPath();
            g.moveTo(dx * 0.4 * d.wx, -d.ry * 1.94);
            g.quadraticCurveTo(dx * 1.25 * d.wx, -d.ry, dx * 0.4 * d.wx, -2);
            g.stroke();
        });
        cy = -d.ry;
        top = -d.ry * 1.9;
        fw = Math.min(1, d.wx);
        fh = d.ry / 32;
    }
    g.fillStyle = '#4b6b1e';
    g.beginPath();
    g.moveTo(-4, top + 2);
    g.quadraticCurveTo(-2, top - 12, 8, top - 16);
    g.lineTo(10, top - 11);
    g.quadraticCurveTo(3, top - 8, 4, top + 2);
    g.closePath();
    g.fill();
    if (look) {
        g.translate(0, cy);
        g.scale(fw, Math.max(0.7, fh));
        // Light pumpkins get a deeper glow so their faces still stand out.
        g.fillStyle =
            GOURDS[kind] && GOURDS[kind].deep
                ? `rgb(${(200 + 40 * fl) | 0},${(70 + 40 * fl) | 0},10)`
                : `rgb(255,${(190 + 50 * fl) | 0},${(60 + 60 * fl) | 0})`;
        g.shadowColor = 'rgba(255,170,40,0.95)';
        g.shadowBlur = 12 * fl;
        face(g, look);
    }
    g.restore();
};

// A witch on a broom in silhouette, with her cat on the front, facing +x, about 190 px long at scale 1.
const witchFly = (g: CanvasRenderingContext2D, x: number, y: number, ang: number, sc: number, t: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.scale(sc, sc);
    g.fillStyle = g.strokeStyle = '#0e0818';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-58, 4);
    g.lineTo(52, -2);
    g.stroke();
    g.beginPath();
    g.moveTo(-54, 1);
    g.quadraticCurveTo(-76, -10, -96, -5 + Math.sin(t * 9) * 2);
    g.lineTo(-94, 15 + Math.sin(t * 9 + 1) * 2);
    g.quadraticCurveTo(-76, 17, -54, 8);
    g.closePath();
    g.fill();
    const flap = Math.sin(t * 11) * 4;
    g.beginPath();
    g.moveTo(-7, -25);
    g.quadraticCurveTo(-30, -24 + flap, -46, -14 + flap);
    g.quadraticCurveTo(-34, -8, -14, -2);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(-17, 1);
    g.lineTo(-7, -27);
    g.lineTo(8, -25);
    g.lineTo(11, 1);
    g.closePath();
    g.fill();
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(7, 0);
    g.lineTo(17, 7);
    g.lineTo(20, 9);
    g.stroke();
    g.beginPath();
    g.moveTo(4, -20);
    g.lineTo(19, -6);
    g.stroke();
    g.beginPath();
    g.arc(2, -32, 6.5, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(7, -33);
    g.lineTo(13, -30);
    g.lineTo(7, -29);
    g.fill();
    g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(-2, -33 + i * 3);
        g.quadraticCurveTo(-12, -30 + i * 3 + flap * 0.4, -20, -26 + i * 4 + flap * 0.6);
        g.stroke();
    }
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(-13, -36);
    g.lineTo(17, -39);
    g.stroke();
    g.beginPath();
    g.moveTo(-6, -37);
    g.lineTo(8, -38.5);
    g.quadraticCurveTo(2, -50, -6, -60);
    g.quadraticCurveTo(-12, -62 + flap * 0.3, -19, -58 + flap * 0.3);
    g.quadraticCurveTo(-8, -52, -6, -37);
    g.fill();
    g.beginPath();
    g.ellipse(34, -9, 5.5, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(37, -18, 4.6, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(34, -21);
    g.lineTo(34.5, -27);
    g.lineTo(37, -22);
    g.moveTo(38, -22);
    g.lineTo(41, -26.5);
    g.lineTo(41, -20);
    g.fill();
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(29, -5);
    g.quadraticCurveTo(20, -8, 22 + Math.sin(t * 5) * 2, -20);
    g.stroke();
    g.restore();
};

export const halloween: Scene = {
    id: 'halloween',
    label: 'Halloween',
    kind: 'occasion',
    night: true,
    turf: {
        base: '#4b4a37',
        blobs: ['#3c3c2c', '#5b5a42', '#44432f'],
        sway: 0.4,
        grass: { n: 170, len: [4, 11], cols: ['#46512f', '#5a623e', '#6a6844'], wd: 1 },
    },
    events: [{ id: 'witch', label: 'witch on a broom', dur: 8.5 }],
    when: 'On the site: 31 October',
    alt: 'The star at dusk under a moon and wispy clouds, with bats, glowing pumpkins in the grass below, and a witch flying past on a broom',
    shows: (d) => d.getMonth() === 9 && d.getDate() === 31,
    nightSky: [
        [0, '#16113a'],
        [0.6, '#2a2150'],
        [1, '#3d2e62'],
    ],

    init(world) {
        const { w, H0, dpr } = world;
        const st = own(world);
        // Wispy clouds, each drawn once to its own canvas: [width, height, height up the sky, start x, opacity].
        st.clouds = (
            [
                [230, 34, 0.1],
                [300, 40, 0.24],
                [200, 30, 0.33],
                [280, 42, 0.2, -60, 0.8],
                [240, 38, 0.36, -140, 0.75],
            ] as [number, number, number, number?, number?][]
        ).map(([cw, ch, fy, fx, fa], i) => {
            const c = document.createElement('canvas');
            c.width = (cw + 80) * dpr;
            c.height = (ch + 60) * dpr;
            const g = c.getContext('2d')!;
            g.scale(dpr, dpr);
            g.filter = 'blur(7px)';
            g.fillStyle = 'rgba(200,180,220,0.55)';
            for (let j = 0; j < 7; j++) {
                g.beginPath();
                g.ellipse(
                    40 + cw * (0.1 + 0.8 * (j / 6)),
                    30 + ch * 0.5 + rand(-ch * 0.2, ch * 0.2),
                    cw * rand(0.12, 0.22),
                    ch * rand(0.18, 0.32),
                    rand(-0.1, 0.1),
                    0,
                    Math.PI * 2,
                );
                g.fill();
            }
            return {
                img: c,
                x: fx !== undefined ? fx : rand(-cw, w),
                y: H0 * fy,
                v: fx !== undefined ? rand(3, 5) : rand(6, 14),
                a: fa || (i % 2 ? 0.35 : 0.5),
            };
        });
    },

    reset(world) {
        const { w, H0 } = world;
        const st = own(world);
        st.bats = [];
        for (let i = 0; i < 3; i++)
            st.bats.push({
                x: rand(-300, w),
                y: rand(30, H0 * 0.7),
                vx: rand(70, 120),
                vy: 0,
                r: i === 0 ? rand(10, 12) : rand(6.5, 8.5),
                ph: rand(0, 6.3),
                behind: i > 0,
            });
    },

    sky(world) {
        const { bc, w, H0, t, dt, dpr } = world;
        const { bats, clouds } = own(world);
        // A big moon with a glow, and wispy clouds drifting across it.
        const mx = w * 0.68,
            my = H0 * 0.25,
            mr = 100;
        const gl = bc.createRadialGradient(mx, my, mr * 0.9, mx, my, mr * 2.2);
        gl.addColorStop(0, 'rgba(255,238,200,0.35)');
        gl.addColorStop(1, 'rgba(255,238,200,0)');
        bc.fillStyle = gl;
        bc.fillRect(mx - mr * 2.2, my - mr * 2.2, mr * 4.4, mr * 4.4);
        bc.fillStyle = '#f5edd2';
        bc.beginPath();
        bc.arc(mx, my, mr, 0, Math.PI * 2);
        bc.fill();
        bc.fillStyle = 'rgba(205,192,160,0.55)';
        [
            [-14, -10, 9],
            [12, 8, 12],
            [-6, 20, 6],
            [18, -16, 5],
            [-24, 8, 4],
            [-28, -22, 3],
            [26, 24, 5],
        ].forEach(([dx, dy, r]) => {
            const k = mr / 46;
            bc.beginPath();
            bc.arc(mx + dx * k, my + dy * k, r * k, 0, Math.PI * 2);
            bc.fill();
        });
        // The smaller, further bats fly behind the star.
        bats.forEach((b) => {
            if (!b.behind) return;
            b.x += b.vx * 0.8 * dt;
            b.y += (b.vy + Math.sin(t * 2.5 + b.ph) * 30) * dt;
            if (b.x > w + 40) {
                b.x = rand(-300, -30);
                b.y = rand(H0 * 0.15, H0 * 0.6);
            }
            bat(bc, b.x, b.y, b.r, t, b.ph);
        });
        clouds.forEach((c) => {
            c.x += c.v * dt;
            if (c.x > w + 40) c.x = -c.img.width / dpr - 40;
            bc.globalAlpha = c.a;
            bc.drawImage(c.img, c.x, c.y, c.img.width / dpr, c.img.height / dpr);
        });
        bc.globalAlpha = 1;
    },

    behindEvents(world) {
        const { ev, bc, w, H0, t, trail } = world;
        if (!ev || ev.name !== 'witch') return;
        // Across the moon, then over the star and behind the hat, bobbing as she goes.
        const f = (t - ev.start) / ev.dur,
            sc = 1.1;
        const x = -170 + (w + 340) * f,
            y = H0 * 0.5 - H0 * 0.36 * Math.sin(Math.PI * f) + Math.sin(t * 3) * 6;
        const ang = Math.atan2(-H0 * 0.36 * Math.PI * Math.cos(Math.PI * f), w + 340) * 0.7 + Math.cos(t * 3) * 0.05;
        trail.push({
            x: x - Math.cos(ang) * 90 * sc,
            y: y - Math.sin(ang) * 90 * sc + rand(-6, 8),
            vx: rand(-15, 5),
            vy: rand(-6, 14),
            age: 0,
            life: rand(0.7, 1.4),
            r: rand(1, 2.4),
            col: Math.random() < 0.5 ? '#9be15d' : '#c58bff',
        });
        witchFly(bc, x, y, ang, sc, t);
    },

    ground(world) {
        const { fc, X, Y, s, t } = world;
        // Pumpkins and squashes on the ground, the carved ones flickering.
        const pop = (d: number) => easeOutBack(clamp01((t - d) / 0.7));
        (
            [
                [30, 852, 1.1, 'plump', 'surprised', 0.3],
                [130, 880, 1.5, 'round', 'classic', 0.5],
                [222, 858, 0.95, 'yellow', 'scary', 0.6],
                [585, 856, 1.15, 'butternut', 'sleepy', 0.7],
                [672, 882, 1.35, 'tall', 'scary', 0.9],
                [770, 858, 1.0, 'gold', 'happy', 1.1],
            ] as [x: number, y: number, size: number, kind: string, face: string, delay: number][]
        )
            .sort((a, b) => a[1] - b[1])
            .forEach(([x, y, size, kind, look2, d], i) =>
                gourd(fc, X(x), Y(y), s * size * pop(d), t, i * 1.7, kind, look2),
            );
    },

    particles(world) {
        const { fc, w, H0, t, dt } = world;
        const { bats } = own(world);
        bats.forEach((b) => {
            if (b.behind) return;
            b.x += b.vx * dt;
            b.y += (b.vy + Math.sin(t * 2.5 + b.ph) * 40) * dt;
            if (b.x > w + 40) {
                b.x = rand(-300, -30);
                b.y = rand(30, H0 * 0.7);
            }
            bat(fc, b.x, b.y, b.r, t, b.ph);
        });
    },
};
