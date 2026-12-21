// St Patrick's rainbow, its gold sliding down it.
import { smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { dropCoin } from './gold.ts';

// For each engine running it: the rainbow drawn whole, for its size.
const pics = new WeakMap<World, { c: HTMLCanvasElement; key: string }>();

/** The rainbow, during its event. */
export const drawRainbow = (world: World) => {
    const { bc, ev, t, dt, s, dpr, gx, gy, grx, gry } = world;
    if (ev?.name !== 'rainbow') return;
    // A rainbow sweeps in from the left behind the star, its right foot on the grass where the gold comes down; it
    // holds, then fades.
    const f = (t - ev.start) / ev.dur,
        sweep = smooth(f / 0.25),
        fade = 1 - smooth((f - 0.82) / 0.18);
    const R = grx * 0.86,
        cx = gx,
        cy = gy + 6;
    const BANDS = ['#e8413c', '#f39a2b', '#f6d43a', '#4fbf4f', '#3d8fe0', '#5b4fc8', '#9a5cc8'],
        bw = 9 * s * 1.6;
    // Drawn apart, whole, then faded out towards its feet so they melt into the grass, into a picture just its size,
    // once; as it sweeps in, a wedge from its centre shows the part that is in (redrawing it every frame on a
    // screen-sized layer made it step on a phone).
    const ro = R + bw,
        key = `${cx}|${cy}|${R}|${dpr}|${gry}`;
    let pic = pics.get(world);
    if (!pic || pic.key !== key) {
        const c = document.createElement('canvas');
        c.width = Math.ceil(2 * ro * dpr);
        c.height = Math.ceil(ro * dpr);
        const rg = c.getContext('2d')!;
        rg.setTransform(dpr, 0, 0, dpr, (ro - cx) * dpr, (ro - cy) * dpr);
        rg.lineWidth = bw + 1;
        BANDS.forEach((col, i) => {
            rg.strokeStyle = col;
            rg.beginPath();
            rg.arc(cx, cy, R - i * bw, Math.PI, Math.PI * 2);
            rg.stroke();
        });
        rg.globalCompositeOperation = 'destination-out';
        const fm = rg.createLinearGradient(0, cy - R * 0.4, 0, cy - gry * 0.4);
        fm.addColorStop(0, 'rgba(0,0,0,0)');
        fm.addColorStop(1, 'rgba(0,0,0,1)');
        rg.fillStyle = fm;
        rg.fillRect(cx - ro, cy - R * 0.4, 2 * ro, ro);
        pics.set(world, (pic = { c, key }));
    }
    bc.save();
    bc.globalAlpha = 0.55 * fade;
    if (sweep < 1) {
        bc.beginPath();
        bc.moveTo(cx, cy);
        bc.arc(cx, cy, ro + 2, Math.PI, Math.PI + Math.PI * sweep);
        bc.closePath();
        bc.clip();
    }
    bc.drawImage(pic.c, cx - ro, cy - ro, 2 * ro, ro);
    bc.restore();
    // Coins tumble from the foot of the rainbow into the pot and over the grass.
    const slide = { cx, cy, r: R - 3 * bw };
    if (sweep > 0.98 && f < 0.72 && Math.random() < dt * 30) {
        dropCoin(world, slide);
    }
};
