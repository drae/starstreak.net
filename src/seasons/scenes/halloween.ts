// Halloween: dusk under a big moon and wispy clouds, bats, carved pumpkins glowing in the grass, and a witch flying past. The candles,
// the moon and the witch's trail light the star.
import { rand, smooth } from '../../lib/util.ts';
import { fillGlow } from '../elements/backdrop.ts';
import { candlesOnGrass, patchLight, pumpkinShadows, standPumpkins } from '../elements/pumpkins.ts';
import { SH, SW } from '../star/pieces.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

/** A bat: how far through its beat its wings are, and its own offset; and its size (star pixels). */
interface Bat {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    beat: number;
    ph: number;
    /** The smaller, further ones, behind the star, circle about the moon. */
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
const state = new WeakMap<World, { bats: Bat[]; clouds: Cloud[]; shine: HTMLCanvasElement; moonOnly: boolean }>();
const own = (world: World) => {
    let st = state.get(world);
    if (!st)
        state.set(world, (st = { bats: [], clouds: [], shine: document.createElement('canvas'), moonOnly: false }));
    return st;
};

/** A bat, r from its middle to well along a wing, its wings so far up (1) or down (-1), leaning by that angle, black. */
const drawBat = (g: CanvasRenderingContext2D, x: number, y: number, r: number, up: number, lean: number) => {
    // (The wings fold in a little on the way up, and their tips trail the beat.)
    const wide = 1 - 0.2 * Math.max(0, up),
        wing = (side: number, u: number, v: number): [number, number] => [
            side * u * wide,
            v - up * (0.5 * u + 0.16 * u * u),
        ];
    g.save();
    g.translate(x, y);
    g.rotate(lean);
    g.scale(r, r);
    g.fillStyle = '#07040d';
    [-1, 1].forEach((side) => {
        const at = (u: number, v: number) => wing(side, u, v);
        g.beginPath();
        g.moveTo(...at(0.08, -0.08));
        g.quadraticCurveTo(...at(0.34, -0.2), ...at(0.6, -0.4));
        g.quadraticCurveTo(...at(1.05, -0.38), ...at(1.42, 0.1));
        // (Its trailing edge, scalloped between the fingers.)
        g.quadraticCurveTo(...at(1.12, 0), ...at(1, 0.34));
        g.quadraticCurveTo(...at(0.8, 0.08), ...at(0.6, 0.4));
        g.quadraticCurveTo(...at(0.42, 0.16), ...at(0.1, 0.32));
        g.closePath();
        g.fill();
    });
    g.beginPath();
    g.ellipse(0, 0.08, 0.15, 0.32, 0, 0, Math.PI * 2);
    g.moveTo(0.15, -0.24);
    g.arc(0, -0.24, 0.15, 0, Math.PI * 2);
    [-1, 1].forEach((side) => {
        g.moveTo(side * 0.14, -0.26);
        g.lineTo(side * 0.15, -0.54);
        g.lineTo(side * 0.01, -0.36);
    });
    g.fill();
    g.restore();
};
/** Beats its wings, in bursts with a glide between, and draws it. */
const flyBat = (g: CanvasRenderingContext2D, b: Bat, { t, dt, s }: World) => {
    const glide = smooth((Math.sin(t * 1.1 + b.ph * 3) - 0.55) / 0.3);
    b.beat += dt * 17 * (1 - 0.85 * glide);
    const up = Math.sin(b.beat) * (1 - 0.6 * glide) + 0.25 * glide;
    drawBat(g, b.x, b.y - up * b.r * s * 0.12, b.r * s, up, Math.max(-0.45, Math.min(0.45, b.vx * 0.0022)));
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

/** Where the two lots of pumpkins are: the middle of each, across (star pixels). */
const LEFT = 127,
    RIGHT = 676;

/** The moon: its middle and how far across from there (star pixels). */
const MOON = [712, 66] as const,
    MOON_R = 146;
/** Its face, drawn once: grey seas, a few bright craters, and its edge a little darker. */
const makeMoon = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d')!,
        dab = (x: number, y: number, r: number, col: string, a: number) => {
            const soft = g.createRadialGradient(x, y, r * 0.35, x, y, r);
            soft.addColorStop(0, `rgba(${col},${a})`);
            soft.addColorStop(1, `rgba(${col},0)`);
            g.fillStyle = soft;
            g.fillRect(x - r, y - r, r * 2, r * 2);
        };
    g.beginPath();
    g.arc(256, 256, 255, 0, Math.PI * 2);
    g.fillStyle = '#f6eed4';
    g.fill();
    g.clip();
    (
        [
            [170, 150, 92],
            [255, 165, 62],
            [320, 190, 58],
            [345, 250, 62],
            [400, 170, 40],
            [120, 240, 88],
            [140, 320, 66],
            [215, 335, 50],
            [385, 300, 40],
        ] as const
    ).forEach(([x, y, r]) => {
        for (let i = 0; i < 5; i++)
            dab(x + rand(-0.3, 0.3) * r, y + rand(-0.3, 0.3) * r, r * rand(0.6, 1), '176,162,134', 0.24);
    });
    (
        [
            [235, 430, 15],
            [175, 215, 9],
            [110, 190, 6],
            [300, 390, 7],
            [330, 110, 6],
        ] as const
    ).forEach(([x, y, r]) => {
        for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2 + rand(-0.3, 0.3),
                far = r * rand(1.5, 5);
            dab(x + Math.cos(a) * far * 0.5, y + Math.sin(a) * far * 0.5, r * 1.6, '255,250,232', 0.24);
        }
        dab(x, y, r, '255,253,240', 0.5);
    });
    const limb = g.createRadialGradient(256, 256, 170, 256, 256, 256);
    limb.addColorStop(0, 'rgba(150,120,80,0)');
    limb.addColorStop(1, 'rgba(150,120,80,0.34)');
    g.fillStyle = limb;
    g.fillRect(0, 0, 512, 512);
    return c;
};
let moonArt: HTMLCanvasElement | undefined;

/** Where she is then, and how she leans: one long, shallow climb, in behind the star and out across the middle of the moon, slowing a
 * little as she crosses it. */
const witchAt = ({ ev, w, X, Y, s, starX }: World, t: number) => {
    const sc = 1.6 * s,
        long = w + 400 * sc,
        moon = (X(MOON[0]) + 200 * sc) / long,
        f = (t - ev!.start) / ev!.dur,
        x = -200 * sc + long * (f - (0.45 * Math.sin((f - moon) * Math.PI * 2)) / (Math.PI * 2)),
        off = starX(x) - MOON[0],
        // (Levelling off on either side, so that on a wide page she keeps to the sky.)
        most = off < 0 ? 280 : 130,
        level = Math.tanh((0.25 * off) / most);
    return {
        x,
        y: Y(MOON[1] + 16 - most * level) + Math.sin(t * 2.6) * 5 * sc,
        ang: -Math.atan(0.25 * (1 - level ** 2)) + Math.cos(t * 2.6) * 0.04,
        sc,
    };
};
// A puff of the mist behind her, in each of its colours.
const MIST = ['130,255,80', '165,80,255'];
const makeMist = (col: string) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!,
        soft = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    [0, 0.25, 0.5, 0.75, 1].forEach((o) => soft.addColorStop(o, `rgba(${col},${(1 - o) ** 1.6})`));
    g.fillStyle = soft;
    g.fillRect(0, 0, 64, 64);
    return c;
};
let mistArt: HTMLCanvasElement[] | undefined;

// The soft light the moon, and the witch's trail as she passes, throw on the star near them: its picture is this many times the star's size.
const SMALL = 0.2;
const shineOn = (world: World, trail: readonly (readonly [x: number, y: number])[] | null) => {
    const st = own(world),
        { shine } = st;
    world.glow = { canvas: shine, much: 1 };
    // (The moon's alone never changes.)
    if (!trail && st.moonOnly) return;
    st.moonOnly = !trail;
    const wide = Math.round(SW * SMALL),
        g = shine.getContext('2d')!;
    if (shine.width !== wide) {
        shine.width = wide;
        shine.height = Math.round(SH * SMALL);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, shine.width, shine.height);
    g.globalCompositeOperation = 'lighter';
    g.scale(SMALL, SMALL);
    const throwOn = (x: number, y: number, r: number, col: string, a: number) => {
        const soft = g.createRadialGradient(x, y, 0, x, y, r);
        [0, 0.25, 0.5, 0.75, 1].forEach((o) => soft.addColorStop(o, `rgba(${col},${a * (1 - o) ** 1.4})`));
        g.fillStyle = soft;
        g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    throwOn(...MOON, 480, '255,240,206', 0.85);
    trail?.forEach(([x, y], i) => throwOn(x, y, 290, i ? '170,80,255' : '110,255,60', i ? 0.9 : 1));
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
    // The light of the pumpkins on its left. (Those on the right are its lamp: see behindEvents.)
    sunlight: {
        at: [LEFT, 835],
        reach: 200,
        colour: '#ff9a3c',
        edges: 0.95,
        warmth: 0.5,
        glass: 1,
        flicker: (t) => patchLight(t, 0),
    },
    // The moon, on the pumpkins.
    keyFrom: [620, 620, 330],
    nightLight: { sky: '#7a72c4', ground: '#8a4a20', key: '#ffeccb', env: 0.6, dim: 0.3 },
    propsOver: true,
    events: [{ id: 'witch', label: 'witch on a broom', dur: 8.5 }],
    when: 'On the site: 31 October',
    alt: 'The star at dusk under a moon and wispy clouds, its edges silvered by it and its feet lit orange by the carved pumpkins glowing in the grass, with bats about and a witch flying past on a broom, behind the star and across the moon',
    shows: (d) => d.getMonth() === 9 && d.getDate() === 31,
    nightSky: [
        [0, '#16113a'],
        [0.42, '#2a2150'],
        [0.62, '#4b2f66'],
        [0.76, '#83476c'],
        [0.85, '#533463'],
        [1, '#372a5a'],
    ],
    skyline: 0.76,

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
        for (let i = 0; i < 8; i++) {
            const behind = i > 2,
                way = i % 2 ? -1 : 1;
            st.bats.push({
                x: rand(0, w),
                y: rand(0.08, 0.6) * H0,
                vx: way * rand(90, 140),
                vy: 0,
                r: behind ? rand(15, 23) : rand(30, 42),
                beat: rand(0, 6.3),
                ph: rand(0, 6.3),
                behind,
            });
        }
    },

    sky(world) {
        const { bc, w, X, Y, s, t, dt, dpr } = world;
        const { bats, clouds } = own(world);
        // A big moon with a glow, and wispy clouds drifting across it.
        const mx = X(MOON[0]),
            my = Y(MOON[1]),
            mr = MOON_R * s,
            gl = bc.createRadialGradient(mx, my, mr * 0.9, mx, my, mr * 2.6);
        gl.addColorStop(0, 'rgba(255,238,200,0.38)');
        gl.addColorStop(0.35, 'rgba(255,232,200,0.14)');
        gl.addColorStop(1, 'rgba(255,238,200,0)');
        bc.fillStyle = gl;
        fillGlow(bc, world, mx, my, mr * 2.6);
        bc.drawImage((moonArt ??= makeMoon()), mx - mr, my - mr, mr * 2, mr * 2);
        // The smaller, further bats wheel about before the moon, and scatter as the witch comes.
        const away = 1.3 * world.on('witch');
        bats.forEach((b, i) => {
            if (!b.behind) return;
            const a = t * (0.5 + 0.09 * i) * (i % 2 ? 1 : -1) + b.ph,
                out = (150 + 60 * Math.sin(t * 0.31 + b.ph * 2)) * (1 + away),
                up = 92 * (1 + 0.8 * away),
                x = X(MOON[0] + Math.cos(a) * out + 26 * Math.sin(t * 2.3 + b.ph)),
                y = Y(MOON[1] + 10 + Math.sin(a * 1.3 + i) * up + 16 * Math.sin(t * 3.1 + b.ph * 2));
            b.vx = dt > 0 ? (x - b.x) / dt : 0;
            b.x = x;
            b.y = y;
            flyBat(bc, b, world);
        });
        clouds.forEach((c) => {
            c.x += c.v * dt;
            if (c.x > w + 40) c.x = -c.img.width / dpr - 40;
            bc.globalAlpha = c.a;
            bc.drawImage(c.img, c.x, c.y, c.img.width / dpr, c.img.height / dpr);
        });
        bc.globalAlpha = 1;
    },

    // The candles' light on the grass.
    afterGround(world) {
        candlesOnGrass(world);
        pumpkinShadows(world);
    },

    behindEvents(world) {
        const { ev, bc, w, h, X, Y, s, starX, starY, t, dt, trail } = world;
        world.lamp = { at: [RIGHT, 835], reach: 200, colour: [1, 0.6, 0.24], much: 0.9 * patchLight(t, 1), glass: 1 };
        if (ev?.name !== 'witch') {
            shineOn(world, null);
            return;
        }
        const { x, y, ang, sc } = witchAt(world, t),
            // (From the end of her broom.)
            tail = (since: number) => {
                const at = witchAt(world, t - since);
                return [at.x - Math.cos(at.ang) * 88 * sc, at.y - Math.sin(at.ang) * 88 * sc] as const;
            };
        // Her trail: a glowing mist, green by the broom and purple further back, widening as it thins away...
        const mist = (mistArt ??= MIST.map(makeMist)),
            PUFFS = 26,
            LASTS = 2.4;
        // (Light on the night sky, but only a tint over the moon, or it would burn that out.)
        const disc = new Path2D(),
            sky = new Path2D();
        disc.arc(X(MOON[0]), Y(MOON[1]), MOON_R * s, 0, Math.PI * 2);
        sky.rect(0, 0, w, h);
        sky.addPath(disc);
        [true, false].forEach((dark) => {
            bc.save();
            bc.clip(dark ? sky : disc, 'evenodd');
            bc.globalCompositeOperation = dark ? 'lighter' : 'multiply';
            for (let i = PUFFS; i > 0; i--) {
                const u = i / PUFFS,
                    [px, py] = tail(u * LASTS),
                    size = (13 + 40 * u) * sc,
                    sway = Math.sin((t - u * LASTS) * 7) * 9 * u * sc;
                // (Only what is near the moon, over it.)
                if (!dark && Math.hypot(px - X(MOON[0]), py - Y(MOON[1])) > MOON_R * s + size * 1.5) continue;
                mist.forEach((art, k) => {
                    const a = 0.42 * (1 - u) ** 1.2 * (k ? smooth(u / 0.4) : 1 - smooth((u - 0.1) / 0.45));
                    if (a < 0.01) return;
                    bc.globalAlpha = a;
                    bc.drawImage(art, px - size, py + sway - size, size * 2, size * 2);
                });
            }
            // (And its light on the night, wide and faint, coming through the star's glass.)
            if (dark)
                [0.15, 0.7, 1.3].forEach((since, i) => {
                    const [px, py] = tail(since),
                        size = 175 * sc;
                    bc.globalAlpha = [0.24, 0.34, 0.24][i];
                    bc.drawImage(mist[i ? 1 : 0], px - size, py - size, size * 2, size * 2);
                });
            bc.restore();
        });
        // ...full of sparks.
        for (let n = Math.floor(130 * dt + Math.random()); n > 0; n--) {
            const [px, py] = tail(rand(0, dt));
            trail.push({
                x: px,
                y: py + rand(-9, 11) * sc,
                vx: rand(-18, 6),
                vy: rand(-8, 18),
                age: 0,
                life: rand(0.9, 2.2),
                r: rand(1, 3) * sc,
                col: Math.random() < 0.5 ? '#b6ff6e' : '#d3a2ff',
            });
        }
        witchFly(bc, x, y, ang, sc, t);
        shineOn(
            world,
            [0.1, 0.7, 1.3].map((since) => {
                const [px, py] = tail(since);
                return [starX(px), starY(py)] as const;
            }),
        );
    },

    props(_, stand) {
        standPumpkins(stand);
    },

    // The nearer bats, to and fro over everything, swooping.
    particles(world) {
        const { fc, w, H0, t, dt } = world;
        own(world).bats.forEach((b) => {
            if (b.behind) return;
            b.x += b.vx * (1 + 0.45 * Math.sin(t * 0.9 + b.ph)) * dt;
            b.y += (Math.sin(t * 1.3 + b.ph) * 60 + Math.sin(t * 2.9 + b.ph * 2) * 45) * dt;
            // (Off the page a while, then back the other way.)
            if (b.vx > 0 ? b.x > w + 160 : b.x < -160) {
                b.vx = -Math.sign(b.vx) * rand(90, 140);
                b.y = rand(0.08, 0.6) * H0;
            }
            flyBat(fc, b, world);
        });
    },
};
