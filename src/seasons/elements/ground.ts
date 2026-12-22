// The ground: an oval patch under the star that fades out at its edges, grass, snow or bare earth after the scene's turf.
import { pick, rand } from '../../lib/util.ts';
import type { Turf } from '../types.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';
import { snowShade } from './snow.ts';

/** Spring grass, and snow: the turf of several scenes. */
export const SPRING_GRASS: Turf = {
    base: '#a9d985',
    blobs: ['#93cb6b', '#c2e6a0', '#9ed277'],
    sway: 0.6,
    grass: { n: 280, len: [4, 10], cols: ['#76b84c', '#8fc964', '#a9db80', '#68a843'], wd: 1.1 },
};
export const SNOW: Turf = { snow: true, base: '#e6eff8', blobs: ['#ffffff', '#d0deec', '#dde8f3'], sway: 0 };

/** A blade of grass: its foot, length, lean, colour (by number), own phase, whether it stands at the front, and whether it is
 * in seed. */
interface Blade {
    x: number;
    y: number;
    len: number;
    lean: number;
    ci: number;
    ph: number;
    front: boolean;
    seed: boolean;
}
/** The ground's picture, its half width and height, its grass, and (snow) a copy darkened for the night, by k. */
interface Laid {
    c: HTMLCanvasElement;
    pw: number;
    ph: number;
    blades: Blade[];
    dark?: { c: HTMLCanvasElement; k: number };
}

// For each engine running it: its ground.
const state = new WeakMap<World, Laid>();

/** Fades what is painted so far out towards the edge of an oval, its middle at 0, 0. */
export const fadeOut = (g: CanvasRenderingContext2D, grx: number, gry: number) => {
    g.save();
    g.globalCompositeOperation = 'destination-in';
    g.scale(1, gry / grx);
    const mg = g.createRadialGradient(0, 0, 0, 0, 0, grx);
    mg.addColorStop(0, 'rgba(0,0,0,1)');
    mg.addColorStop(0.5, 'rgba(0,0,0,0.96)');
    mg.addColorStop(0.78, 'rgba(0,0,0,0.55)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mg;
    g.fillRect(-grx, -grx, grx * 2, grx * 2);
    g.restore();
};

/** As a scene begins: its ground is laid (after its turf: see types.ts). */
export const layGround = (world: World) => {
    const { dpr, gx, gy, grx, gry, scene } = world,
        G = scene.turf,
        blades: Blade[] = [];
    const c = document.createElement('canvas'),
        pw = grx + 12,
        ph = gry + 12;
    c.width = pw * 2 * dpr;
    c.height = ph * 2 * dpr;
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    g.translate(pw, ph);
    g.fillStyle = G.base;
    g.beginPath();
    g.ellipse(0, 0, grx, gry, 0, 0, Math.PI * 2);
    g.fill();
    // Mottling, squashed flat as if seen at a low angle.
    for (let i = 0; i < 170; i++) {
        const x = rand(-grx, grx),
            y = rand(-gry, gry),
            r = rand(8, 36),
            col = pick(G.blobs);
        g.save();
        g.translate(x, y);
        g.scale(1, 0.42);
        const rg = g.createRadialGradient(0, 0, 0, 0, 0, r);
        rg.addColorStop(0, col);
        rg.addColorStop(1, col + '00');
        g.globalAlpha = 0.5;
        g.fillStyle = rg;
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.fill();
        g.restore();
    }
    const lg = g.createLinearGradient(0, -gry, 0, gry);
    if (G.snow) {
        lg.addColorStop(0, 'rgba(255,255,255,0.35)');
        lg.addColorStop(1, 'rgba(120,150,190,0.16)');
    } else {
        lg.addColorStop(0, 'rgba(255,255,240,0.14)');
        lg.addColorStop(1, 'rgba(30,40,10,0.12)');
    }
    g.fillStyle = lg;
    g.fillRect(-pw, -ph, pw * 2, ph * 2);
    if (G.snow) {
        // A few glints in the snow.
        g.fillStyle = 'rgba(255,255,255,0.95)';
        for (let i = 0; i < 40; i++) {
            const x = rand(-grx * 0.8, grx * 0.8),
                y = rand(-gry * 0.7, gry * 0.7);
            g.fillRect(x, y, 1.2, 1.2);
        }
    }
    fadeOut(g, grx, gry);
    state.set(world, { c, pw, ph, blades });
    if (!G.grass) return;
    const gr = G.grass;
    for (let tries = 0; blades.length < gr.n && tries < gr.n * 8; tries++) {
        const u = rand(-1, 1),
            v = rand(-1, 1),
            r = Math.hypot(u, v);
        if (r > 0.97 || Math.random() > 1 - Math.pow(r, 2.2)) continue;
        blades.push({
            x: gx + u * grx,
            y: gy + v * gry,
            len: rand(gr.len[0], gr.len[1]) * (1 - 0.7 * r * r),
            lean: rand(-0.28, 0.28),
            ci: Math.floor(Math.random() * gr.cols.length),
            ph: rand(0, 6.3),
            front: v > 0.3,
            seed: false,
        });
    }
    blades.sort((a, b) => a.y - b.y);
    for (let i = 0; i < (gr.seeds || 0); i++) {
        const b = pick(blades);
        b.seed = true;
        b.len *= 1.25;
    }
};
/** The grass at the back of the ground (behind the star) or the front (over whatever stands in it). */
export const drawGrass = (world: World, front: boolean) => {
    const { t, on } = world,
        g = front ? world.fc : world.bc,
        G = world.scene.turf,
        { blades } = state.get(world)!;
    if (!G.grass) return;
    const gr = G.grass,
        sway = G.sway + on('gust') * 1.2;
    g.save();
    g.lineCap = 'round';
    g.lineWidth = gr.wd;
    const seeds: [x: number, y: number, a: number][] = [];
    gr.cols.forEach((col, ci) => {
        g.strokeStyle = col;
        g.beginPath();
        blades.forEach((b) => {
            if (b.ci !== ci || b.front !== front) return;
            const bz = breeze(t, b.x),
                a = b.lean + (bz - 0.35) * 0.4 * sway + Math.sin(t * 2.3 + b.ph + b.x * 0.03) * 0.07 * sway;
            const tx = b.x + Math.sin(a) * b.len,
                ty = b.y - Math.cos(a) * b.len;
            g.moveTo(b.x, b.y);
            g.quadraticCurveTo(b.x + Math.sin(a * 0.3) * b.len * 0.4, b.y - b.len * 0.6, tx, ty);
            if (b.seed) seeds.push([tx, ty, a]);
        });
        g.stroke();
    });
    g.fillStyle = '#d6c48a';
    seeds.forEach(([x, y, a]) => {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        for (let j = 0; j < 4; j++) {
            g.beginPath();
            g.ellipse(j % 2 ? 1.3 : -1.3, -j * 2.2, 1, 2, j % 2 ? 0.4 : -0.4, 0, Math.PI * 2);
            g.fill();
        }
        g.restore();
    });
    g.restore();
};
/** The ground, behind the star. */
export const drawGround = (world: World) => {
    const { bc: g, gx, gy, night } = world,
        ground = state.get(world)!;
    // Snow at night goes blue-grey: a darkened copy, remade only when the darkness changes (a filter on every frame
    // is slow in some browsers).
    let img = ground.c;
    if (world.scene.turf.snow && night > 0.01) {
        // (Or, where the scene has a snow shade, multiplied by that.)
        const sh = snowShade(world),
            dk = Math.round((sh ? 1 : 0.4) * night * 60) / 60;
        if (dk > 0) {
            const gd = ground.dark || (ground.dark = { c: document.createElement('canvas'), k: -1 });
            if (gd.k !== dk) {
                gd.c.width = img.width;
                gd.c.height = img.height;
                const dg = gd.c.getContext('2d')!;
                dg.drawImage(img, 0, 0);
                if (sh) {
                    dg.globalCompositeOperation = 'multiply';
                    dg.fillStyle = `rgb(${sh.map((v) => Math.round(v * 255)).join(',')})`;
                    dg.fillRect(0, 0, img.width, img.height);
                    dg.globalCompositeOperation = 'destination-in';
                    dg.drawImage(img, 0, 0);
                } else {
                    dg.globalCompositeOperation = 'source-atop';
                    dg.fillStyle = `rgba(0,0,0,${dk})`;
                    dg.fillRect(0, 0, img.width, img.height);
                }
                gd.k = dk;
            }
            img = gd.c;
        }
    }
    g.drawImage(img, gx - ground.pw, gy - ground.ph, ground.pw * 2, ground.ph * 2);
};
