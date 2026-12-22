// Red maple leaves on Canada Day: a great burst of them as the big one pops and is the star again, fluttering down past it, before
// it and behind, then a few at a time until it is a leaf once more. Those that come down on the lake float there a while.
import { clamp01, lerp, rand, smooth } from '../../lib/util.ts';
import { leafness } from '../star/moves/maple.ts';
import type { World } from '../world.ts';
import { fillMaple } from './maple.ts';

const REDS = ['#c81e28', '#d8342a', '#b3161f', '#e04a30', '#ea6a34'];

/** A leaf: where it hangs from as it swings, how fast it comes down, its size, where in its swing it is, and how fast it was thrown
 * out (soon lost); whether it is behind the star; and, once it is on the water, since when, and turned how. */
interface Leaf {
    x: number;
    y: number;
    fall: number;
    drift: number;
    tall: number;
    /** Which of the reds. */
    red: number;
    rate: number;
    ph: number;
    born: number;
    out: readonly [x: number, y: number];
    behind: boolean;
    /** How far down the patch it lands (-1 to 1). */
    land: number;
    wet?: { since: number; x: number; rot: number };
}
interface Falling {
    leaves: Leaf[];
    next: number;
    /** How far the star was a leaf, the frame before. */
    was: number;
}
// For each engine running it: those falling.
const state = new WeakMap<World, Falling>();
/** As the scene begins: none. */
export const resetMapleLeaves = (world: World) => void state.set(world, { leaves: [], next: 3, was: 0 });

// How long one floats (seconds), and how many burst out, at each quality.
const AFLOAT = 9,
    BURST = [46, 72, 96];

// Each red's leaf, drawn once: lighter at its tip, with its veins.
const ART = 128;
const paintLeaf = (g: CanvasRenderingContext2D, col: string, at: number) => {
    const k = (ART * 0.94) / 4060;
    g.save();
    g.beginPath();
    g.rect(at * ART, 0, ART, ART);
    g.clip();
    g.translate((at + 0.5) * ART, ART / 2);
    fillMaple(g, ART * 0.94, col);
    g.globalCompositeOperation = 'source-atop';
    const light = g.createLinearGradient(0, -ART / 2, 0, ART / 2);
    light.addColorStop(0, 'rgba(255,190,120,0.3)');
    light.addColorStop(0.5, 'rgba(255,120,80,0)');
    light.addColorStop(1, 'rgba(80,0,16,0.34)');
    g.fillStyle = light;
    g.fillRect(-ART / 2, -ART / 2, ART, ART);
    g.strokeStyle = 'rgba(255,190,160,0.42)';
    g.lineWidth = 1.3;
    g.beginPath();
    [
        [0, -1800],
        [-1600, -560],
        [1600, -560],
        [-880, 1080],
        [880, 1080],
    ].forEach(([x, y]) => {
        g.moveTo(0, 1050 * k);
        g.lineTo(x * k, y * k);
    });
    g.stroke();
    g.restore();
};
// All of them on one sheet, and last the ring one makes on the water: a burst of them drawn from many pictures, or its rings
// stroked afresh, is slow on a phone.
let sheet: HTMLCanvasElement | undefined;
const paintSheet = () => {
    const c = document.createElement('canvas');
    c.width = ART * (REDS.length + 1);
    c.height = ART;
    const g = c.getContext('2d')!;
    REDS.forEach((col, i) => paintLeaf(g, col, i));
    g.strokeStyle = '#fff4e8';
    g.lineWidth = 4;
    g.beginPath();
    g.arc((REDS.length + 0.5) * ART, ART / 2, ART / 2 - 4, 0, Math.PI * 2);
    g.stroke();
    return c;
};

const leaf = ({ t, s }: World, x: number, y: number, out: Leaf['out'] = [0, 0], behind = false): Leaf => ({
    x,
    y,
    fall: rand(34, 62),
    drift: rand(-14, 6),
    tall: Math.max(17, rand(32, 68) * s) * (behind ? 0.8 : 1),
    red: Math.floor(rand(0, REDS.length)),
    rate: rand(0.8, 1.3),
    ph: rand(0, 6.3),
    born: t,
    out,
    behind,
    land: rand(-0.35, 0.75),
});

/** Moves them, and lets go of more. (Before drawing any.) */
export const stirMapleLeaves = (world: World) => {
    const { ev, t, dt, s, w, h, X, Y, gx, grx, quality, groundAt } = world,
        st = state.get(world)!,
        k = ev?.name === 'maple' ? leafness(t - ev.start) : 0,
        // From all over the big one, outwards.
        burst = (n: number, hard: number) => {
            for (let i = 0; i < n; i++) {
                const a = rand(0, Math.PI * 2),
                    r = Math.sqrt(Math.random()),
                    fast = hard * s * rand(0.35, 1) * (0.5 + 0.5 * r);
                st.leaves.push(
                    leaf(
                        world,
                        X(397 + Math.cos(a) * 270 * r),
                        Y(370 + Math.sin(a) * 270 * r),
                        // (More up than down: they have further to flutter.)
                        [Math.cos(a) * fast, Math.sin(a) * fast - 0.3 * hard * s],
                        i % 3 === 0,
                    ),
                );
            }
        };
    if (st.was > 0.5 && k <= 0.5 && ev?.name === 'maple') {
        burst(BURST[quality], 1150);
        st.next = t + 5;
    } else if (st.was < 0.5 && k >= 0.5) burst(12, 800);
    st.was = k;
    if (k === 0 && t >= st.next) {
        st.leaves.push(leaf(world, rand(w * 0.12, w * 0.95), -30));
        st.next = t + rand(0.9, 2);
    }
    st.leaves.forEach((p) => {
        if (p.wet) return;
        const age = t - p.born,
            // (Thrown out fast, then all at once only falling.)
            going = Math.exp(-3.1 * age);
        p.x += (p.out[0] * going + p.drift) * dt;
        p.y += (p.out[1] * going + p.fall * smooth(age / 1.2)) * dt;
        const { x, rot } = swinging(p, world);
        if (age > 1 && Math.abs(x - gx) < grx * 0.86 && p.y >= groundAt(x, p.land)) p.wet = { since: t, x, rot };
    });
    st.leaves = st.leaves.filter((p) => (p.wet ? t - p.wet.since < AFLOAT : p.y < h + 30));
};
/** Where one is as it swings from side to side, and how it is turned. */
const swinging = (p: Leaf, { t, s }: World) => {
    const at = (t - p.born) * p.rate,
        swing = Math.sin(at * 2.1 + p.ph),
        much = p.out[0] ? smooth(at / 1.4) : 1;
    return {
        x: p.x + (46 * s + 12) * swing * much,
        y: p.y - 10 * Math.abs(swing) * much,
        rot: 0.7 * Math.cos(at * 2.1 + p.ph) + 0.4 + (1 - much) * 5 * Math.sin(p.ph),
        // (Tumbling as they fly out.)
        across: lerp(Math.cos(at * 9 + p.ph), 0.68 + 0.32 * Math.sin(at * 1.7 + 1 + p.ph), much),
    };
};

/** Draws those behind the star, or before it. */
export const drawMapleLeaves = (world: World, behind: boolean) => {
    const { t, groundAt } = world,
        g = behind ? world.bc : world.fc,
        art = (sheet ??= paintSheet());
    state.get(world)!.leaves.forEach((p) => {
        if (p.behind !== behind) return;
        let { x, y, rot, across } = swinging(p, world),
            flat = 1,
            a = p.out[0] ? 1 : smooth((t - p.born) * 2.5);
        if (p.wet) {
            // It lies down on the water, and drifts.
            const since = t - p.wet.since,
                down = smooth(since / 0.7);
            x = p.wet.x + since * 1.8;
            y = groundAt(x, p.land) + 0.7 * Math.sin(t * 1.3 + p.ph);
            rot = p.wet.rot + 0.05 * since;
            across = lerp(across, 1, down);
            flat = lerp(1, 0.34, down);
            a = clamp01((AFLOAT - since) / 2.5);
            // A ring goes out from where it touched.
            if (since < 2) {
                const r = 5 + 15 * since;
                g.globalAlpha = 0.7 * (1 - since / 2);
                g.drawImage(art, REDS.length * ART, 0, ART, ART, p.wet.x - r, y - r * 0.24, r * 2, r * 0.48);
                g.globalAlpha = 1;
            }
        }
        g.save();
        g.globalAlpha = a;
        g.translate(x, y);
        g.scale(1, flat);
        g.rotate(rot);
        g.scale(across, 1);
        g.drawImage(art, p.red * ART, 0, ART, ART, -p.tall / 2, -p.tall / 2, p.tall, p.tall);
        g.restore();
    });
};
