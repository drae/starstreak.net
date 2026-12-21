// Fireflies over the grass, wandering slowly and blinking.
import { rand } from '../../lib/util.ts';
import type { World } from '../world.ts';

const makeFlies = ({ gx, grx, Y }: World) =>
    Array.from({ length: 20 }, () => ({
        x: gx + grx * rand(-0.9, 0.9),
        y: Y(rand(700, 880)),
        tx: 0,
        ty: 0,
        next: 0,
        vx: 0,
        vy: 0,
        ph: rand(0, 6.3),
        rate: rand(0.6, 1.1),
    }));
// For each engine running it: its fireflies.
const state = new WeakMap<World, ReturnType<typeof makeFlies>>();
/** A new lot: as the scene begins. */
export const resetFireflies = (world: World) => void state.delete(world);

// One's glow, drawn once.
let sprite: HTMLCanvasElement | undefined;
const glow = () => {
    if (sprite) return sprite;
    const c = document.createElement('canvas'),
        R = 32;
    c.width = c.height = R * 2;
    const g = c.getContext('2d')!,
        gr = g.createRadialGradient(R, R, 0, R, R, R);
    gr.addColorStop(0, 'rgba(255,255,210,1)');
    gr.addColorStop(0.15, 'rgba(240,255,140,0.9)');
    gr.addColorStop(0.45, 'rgba(200,240,90,0.3)');
    gr.addColorStop(1, 'rgba(180,230,80,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, R * 2, R * 2);
    return (sprite = c);
};

export const drawFireflies = (world: World) => {
    const { fc, s, t, dt, gx, grx, Y } = world,
        sp = glow();
    let flies = state.get(world);
    if (!flies) state.set(world, (flies = makeFlies(world)));
    fc.save();
    fc.globalCompositeOperation = 'lighter';
    flies.forEach((p) => {
        if (t > p.next) {
            p.tx = gx + grx * rand(-0.9, 0.9);
            p.ty = Y(rand(680, 880));
            p.next = t + rand(3, 6);
        }
        p.vx += (Math.sign(p.tx - p.x) * 10 * s + Math.sin(t * 1.3 + p.ph) * 8 * s - p.vx) * Math.min(1, dt * 0.6);
        p.vy += (Math.sign(p.ty - p.y) * 6 * s + Math.cos(t * 1.1 + p.ph) * 6 * s - p.vy) * Math.min(1, dt * 0.6);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const b = Math.max(0, Math.sin(t * 1.4 * p.rate + p.ph)) ** 3,
            R = 19 * s * (0.7 + 0.3 * b);
        if (b < 0.02) return;
        fc.globalAlpha = b;
        fc.drawImage(sp, p.x - R, p.y - R, R * 2, R * 2);
        fc.drawImage(sp, p.x - R * 0.35, p.y - R * 0.35, R * 0.7, R * 0.7);
        fc.fillStyle = '#fffbd0';
        fc.beginPath();
        fc.arc(p.x, p.y, 1.5 * s + 0.6, 0, Math.PI * 2);
        fc.fill();
    });
    fc.restore();
};
