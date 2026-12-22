// St Patrick's rainbow: soft bands of light that sweep past the star, which catches their colours, and come down in the pot of gold.
import { smooth } from '../../lib/util.ts';
import type { World } from '../world.ts';
import { heapAt } from './gold.ts';

// For each engine running it: the rainbow drawn whole, for its size.
const pics = new WeakMap<World, { c: HTMLCanvasElement; key: string }>();

// Its colours, from its inside (violet) to its outside (red), each running into the next.
const LIGHT = [
    '122,84,196',
    '84,92,214',
    '52,142,226',
    '58,190,150',
    '132,206,84',
    '244,222,84',
    '250,166,62',
    '238,82,66',
];
/** How far it is from its middle to the middle of its band, and how wide that is (star pixels). */
const RADIUS = 600,
    WIDE = 92;

/** How much of the rainbow there is now (0 to 1). */
export const rainbowOn = ({ ev, t }: World) => {
    if (ev?.name !== 'rainbow') return 0;
    const f = (t - ev.start) / ev.dur;
    return smooth(f / 0.22) * (1 - smooth((f - 0.78) / 0.22));
};

/** The rainbow, during its event: it comes out of the air, hangs there, and goes. */
export const drawRainbow = (world: World) => {
    const much = rainbowOn(world);
    if (much <= 0) return;
    const { bc, s, dpr, gy, gry, starX, starY } = world,
        [px, cy] = heapAt(world),
        R = RADIUS * s,
        // (Its foot straight down into the heap.)
        cx = px - R,
        wide = WIDE * s,
        inner = R - wide / 2,
        out = R + wide,
        // (Down inside the pot, whose rim is before it.)
        low = cy + 16 * s;
    // Drawn whole, once for its size: a gradient from its middle out.
    const key = `${cx}|${cy}|${R}|${dpr}`;
    let pic = pics.get(world);
    if (!pic || pic.key !== key) {
        const c = document.createElement('canvas');
        c.width = Math.ceil(2 * out * dpr);
        c.height = Math.ceil((out + low - cy) * dpr);
        const g = c.getContext('2d')!;
        g.setTransform(dpr, 0, 0, dpr, (out - cx) * dpr, (out - cy) * dpr);
        const bow = g.createRadialGradient(cx, cy, 0, cx, cy, out),
            at = (r: number, col: string, a: number) => bow.addColorStop(r / out, `rgba(${col},${a})`);
        // The brighter sky inside it, brightest beside it.
        at(0, '255,255,246', 0);
        at(R * 0.5, '255,255,246', 0.06);
        at(inner - wide * 0.2, '255,255,246', 0.26);
        LIGHT.forEach((col, i) => at(inner + (wide * (i + 0.5)) / LIGHT.length, col, 0.74));
        at(R + wide * 0.7, '238,82,66', 0);
        g.fillStyle = bow;
        g.fillRect(cx - out, cy - out, 2 * out, out + low - cy);
        g.globalCompositeOperation = 'destination-out';
        const all = () => g.fillRect(cx - out, cy - out, 2 * out, 2 * out);
        // It has no far foot: it comes out of the sky high up, a little way left of the star.
        const far = g.createLinearGradient(cx + R * 0.02, 0, cx - R * 0.66, 0);
        [0, 0.12, 0.42, 0.74, 0.94, 1].forEach((a, i) => far.addColorStop(i / 5, `rgba(0,0,0,${a})`));
        g.fillStyle = far;
        all();
        // And the bright sky inside it goes before it reaches the ground.
        const down = g.createLinearGradient(0, cy - R * 0.72, 0, gy - gry);
        down.addColorStop(0, 'rgba(0,0,0,0)');
        down.addColorStop(0.5, 'rgba(0,0,0,0.3)');
        down.addColorStop(1, 'rgba(0,0,0,1)');
        g.fillStyle = down;
        g.beginPath();
        g.arc(cx, cy, inner - wide * 0.06, 0, Math.PI * 2);
        g.clip();
        all();
        pics.set(world, (pic = { c, key }));
    }
    bc.save();
    bc.globalAlpha = much;
    bc.drawImage(pic.c, cx - out, cy - out, 2 * out, out + low - cy);
    bc.restore();
    world.bow = { at: [starX(cx), starY(cy)], r: RADIUS, wide: WIDE * 2.7, much };
};
