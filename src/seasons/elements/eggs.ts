// Easter's painted eggs, in 3D, lying about in the grass.
import { Group, LatheGeometry, Mesh, Vector2 } from 'three';
import { clamp01, easeOutBack, rand } from '../../lib/util.ts';
import { canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';

type Paint = (g: CanvasRenderingContext2D, W: number, H: number) => void;
// (Right round the egg across the picture, its blunt end at the bottom.)
const band = (g: CanvasRenderingContext2D, W: number, y: number, tall: number, col: string) => {
        g.fillStyle = col;
        g.fillRect(0, y - tall / 2, W, tall);
    },
    zigzag = (g: CanvasRenderingContext2D, W: number, y: number, up: number, n: number, wide: number, col: string) => {
        g.strokeStyle = col;
        g.lineWidth = wide;
        g.lineJoin = 'round';
        g.beginPath();
        for (let i = -1; i <= n * 2 + 1; i++) g.lineTo((i / (n * 2)) * W, y + (i % 2 ? -up : up));
        g.stroke();
    },
    dots = (g: CanvasRenderingContext2D, W: number, y: number, r: number, n: number, col: string, off = 0) => {
        g.fillStyle = col;
        for (let i = 0; i <= n; i++) {
            g.beginPath();
            g.arc(((i + off) / n) * W, y, r, 0, Math.PI * 2);
            g.fill();
        }
    },
    daisy = (g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, mid: string) => {
        g.fillStyle = col;
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            g.beginPath();
            g.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.44, r * 0.25, a, 0, Math.PI * 2);
            g.fill();
        }
        g.fillStyle = mid;
        g.beginPath();
        g.arc(x, y, r * 0.3, 0, Math.PI * 2);
        g.fill();
    };
const PAINTS: Record<string, Paint> = {
    pink(g, W, H) {
        band(g, W, H / 2, H, '#f48cb4');
        band(g, W, H * 0.5, H * 0.26, '#fff4ea');
        zigzag(g, W, H * 0.5, H * 0.055, 9, H * 0.045, '#d9447f');
        dots(g, W, H * 0.3, H * 0.022, 14, '#fff4ea');
        dots(g, W, H * 0.7, H * 0.022, 14, '#fff4ea', 0.5);
        band(g, W, H * 0.2, H * 0.02, '#ffd45e');
        band(g, W, H * 0.8, H * 0.02, '#ffd45e');
    },
    // A thrush's blue, speckled.
    speckled(g, W, H) {
        band(g, W, H / 2, H, '#7cc7d8');
        for (let i = 0; i < 170; i++) {
            g.fillStyle = `rgba(${i % 3 ? '74,48,34' : '40,92,110'},${rand(0.4, 0.9)})`;
            g.beginPath();
            g.ellipse(rand(0, W), rand(0, H), rand(1, 4.4), rand(1, 3), rand(0, 3), 0, Math.PI * 2);
            g.fill();
        }
    },
    daisies(g, W, H) {
        band(g, W, H / 2, H, '#ffd659');
        for (let i = 0; i < 6; i++) {
            daisy(g, ((i + 0.5) / 6) * W, H * 0.4, H * 0.085, '#fffdf6', '#f08a24');
            daisy(g, (i / 6) * W, H * 0.62, H * 0.085, '#fffdf6', '#f08a24');
            daisy(g, W, H * 0.62, H * 0.085, '#fffdf6', '#f08a24');
        }
        band(g, W, H * 0.24, H * 0.025, '#f08a24');
        band(g, W, H * 0.78, H * 0.025, '#f08a24');
    },
    stripes(g, W, H) {
        ['#8f6ad0', '#f7eefc', '#c7a4ee', '#6fc48b', '#f7eefc', '#8f6ad0', '#ffd45e', '#c7a4ee', '#8f6ad0'].forEach(
            (col, i) => band(g, W, ((i + 0.5) / 9) * H, H / 9 + 1, col),
        );
        dots(g, W, H * (4.5 / 9), H * 0.024, 16, '#8f6ad0');
    },
    green(g, W, H) {
        band(g, W, H / 2, H, '#7ccb7e');
        band(g, W, H * 0.5, H * 0.2, '#2f8f63');
        zigzag(g, W, H * 0.34, H * 0.03, 12, H * 0.028, '#fdf6d8');
        zigzag(g, W, H * 0.66, H * 0.03, 12, H * 0.028, '#fdf6d8');
        dots(g, W, H * 0.5, H * 0.036, 11, '#ffd45e');
    },
    coral(g, W, H) {
        band(g, W, H / 2, H, '#ff8a66');
        for (let y = 0; y < 5; y++) dots(g, W, H * (0.26 + y * 0.12), H * 0.03, 10, '#fff2e2', y % 2 ? 0.5 : 0);
    },
};
/** Each: where it lies (star pixels), its paint, its size, how it is tipped (radians) and turned, and when it pops up (seconds). */
const EGGS = [
    { x: 318, y: 884, paint: 'pink', size: 0.98, tip: -0.1, turn: 0.3, from: 0.4 },
    { x: 384, y: 899, paint: 'daisies', size: 0.86, tip: 1.22, turn: 0.35, from: 0.7 },
    { x: 462, y: 887, paint: 'speckled', size: 0.78, tip: 0.24, turn: 0, from: 0.9 },
    { x: 118, y: 893, paint: 'stripes', size: 0.8, tip: -0.3, turn: 0.2, from: 1.1 },
    { x: 700, y: 893, paint: 'coral', size: 0.84, tip: 0.2, turn: 0.4, from: 1.3 },
    { x: 632, y: 904, paint: 'green', size: 0.7, tip: -1.3, turn: -0.3, from: 1.5 },
] as const;

/** How long they take to wobble, all of them (seconds). */
export const WOBBLING = 3.4;

/** Half its height, and half its width. */
const LONG = 50,
    HALF = 38;

export const standEggs = (stand: Stand, s: number) =>
    EGGS.forEach(({ x, y, paint, size, tip, turn, from }) => {
        const outline = Array.from({ length: 33 }, (_, i) => {
                const a = (i / 32) * Math.PI;
                return new Vector2(Math.max(0.001, Math.sin(a) * HALF * (1 + 0.13 * Math.cos(a))), -Math.cos(a) * LONG);
            }),
            shell = new Mesh(
                new LatheGeometry(outline, 44),
                std(0xffffff, { map: canvasTex(512, 256, PAINTS[paint]), roughness: 0.32 }),
            ),
            egg = new Group();
        shell.rotation.y = rand(0, 6);
        const tipped = new Group();
        tipped.add(shell);
        egg.add(tipped);
        egg.rotation.y = turn;
        stand(egg, x, {
            y,
            depth: (y - 880) / 25,
            shadow: (Math.abs(tip) > 1 ? 40 : 31) * size * (s / 0.68),
            step(world) {
                const { t, ev } = world,
                    // (One after another, from the left, each rocking to a stop.)
                    since = ev?.name === 'wobble' ? t - ev.start - (x - 118) / 400 : -1,
                    rock = since > 0 ? Math.sin(since * 15) * Math.exp(-since * 2.6) : 0,
                    a = tip + 0.36 * rock;
                egg.scale.setScalar(size * Math.max(0.001, easeOutBack(clamp01((t - from) / 0.7))));
                tipped.rotation.z = a;
                // (Resting on the ground however it lies, and a little down in the grass.)
                tipped.position.y = Math.hypot(LONG * Math.cos(a), HALF * Math.sin(a)) - 3;
            },
        });
    });

const BLADES = ['#5d9440', '#74ab4c', '#8fc25e'];
/** The grass before them, a few blades up over the foot of each. */
export const grassBefore = ({ fc, X, Y, s, t }: World) => {
    fc.save();
    fc.lineCap = 'round';
    fc.lineWidth = Math.max(1, 2 * s);
    const up = clamp01(t / 1.5);
    EGGS.forEach(({ x, y, size }, e) => {
        for (let i = 0; i < 15; i++) {
            const u = (i + 0.5) / 7.5 - 1,
                odd = Math.sin(i * 12.9 + e * 7.7),
                bx = X(x + u * 40 * size),
                by = Y(y + 1 + 5 * (1 - u * u) + odd * 2),
                tall = (13 + 8 * Math.sin(i * 5.3 + e * 3.1)) * s * up,
                lean = (odd * 0.5 + (breeze(t, bx) - 0.35) * 0.7) * tall;
            fc.strokeStyle = BLADES[(i + e) % BLADES.length];
            fc.beginPath();
            fc.moveTo(bx, by);
            fc.quadraticCurveTo(bx, by - tall * 0.6, bx + lean, by - tall);
            fc.stroke();
        }
    });
    fc.restore();
};
