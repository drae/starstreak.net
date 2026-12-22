// St George's flags, in 3D, on spears stuck in the ground's patch: two long pennants, flying in the clear sky either side of the star, and
// behind the left one two shorter, swallow-tailed banners, paler, and paler still, with a little mist lying between.
import {
    ClampToEdgeWrapping,
    Color,
    CylinderGeometry,
    DoubleSide,
    Group,
    Mesh,
    MeshBasicMaterial,
    NoColorSpace,
    OctahedronGeometry,
    PlaneGeometry,
} from 'three';
import type { MeshStandardMaterialParameters } from 'three';
import { rand } from '../../lib/util.ts';
import { canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';
import { raiseFlag } from './flags.ts';

/** The colour of the mist. */
const MIST = '#f3ead2';
/** Where the sun is in it: across (star pixels) and how far up the page from the horizon. */
export const SUN = { x: 150, up: 150 };

// A banner's size (star pixels), and how high a pennant is at its spear (for its length).
const LONG = 322,
    HIGH = 176,
    SLIM = 0.27;

/** One: where its spear's foot is on the patch (-1: its left end, to 1: its right), where its head is (star pixels), and how big it
 * is (times). */
interface Banner {
    foot: number;
    x: number;
    head: number;
    size: number;
    /** Set for a pennant: how long it is (star pixels). */
    long?: number;
}
/** Banners as far off as each other: how much of them is lost in the mist (0 to 1), how deep on the ground they stand (see
 * World.groundAt), and how fine their cloth is. */
interface Rank {
    banners: Banner[];
    lost: number;
    depth: number;
    grid: readonly [nu: number, nv: number];
}

/** The cloth, already cut to its shape: ivory, and the red cross, its upright at a place along it (0 to 1) and so wide. */
const paintCross = (g: CanvasRenderingContext2D, W: number, H: number, at: number, wide: number) => {
    g.clip();
    g.fillStyle = '#fbf5e6';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#c4122d';
    g.fillRect(0, H * 0.4, W, H * 0.2);
    g.fillRect(W * at, 0, wide, H);
    // (Its threads, and the hem by the spear.)
    for (let i = 0; i < 1300; i++) {
        g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(60,40,10,0.04)';
        const long = rand(20, 150);
        if (i % 3) g.fillRect(rand(-60, W), rand(0, H), long, rand(1, 2.5));
        else g.fillRect(rand(0, W), rand(-60, H), rand(1, 2.5), long);
    }
    g.fillStyle = 'rgba(70,50,20,0.16)';
    g.fillRect(0, 0, 14, H);
};
/** A banner: two tails, and a notch between. */
const paintBanner = (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W * 0.7, H * 0.02);
    g.quadraticCurveTo(W * 0.88, H * 0.05, W * 0.995, H * 0.14);
    g.quadraticCurveTo(W * 0.88, H * 0.28, W * 0.79, H * 0.5);
    g.quadraticCurveTo(W * 0.88, H * 0.72, W * 0.995, H * 0.86);
    g.quadraticCurveTo(W * 0.88, H * 0.95, W * 0.7, H * 0.98);
    g.lineTo(0, H);
    g.closePath();
    paintCross(g, W, H, 0.26, W * 0.11);
};
/** A pennant: narrowing all the way to a point. */
const paintPennant = (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W * 0.985, H * 0.47);
    g.quadraticCurveTo(W, H * 0.5, W * 0.985, H * 0.53);
    g.lineTo(0, H);
    g.closePath();
    paintCross(g, W, H, 0.13, H * 0.2);
};

/** The nearest: a pennant each side, the right one smaller and lower. (The wind is from the left: the one on the left blows towards the
 * star, high enough to pass over its arm, and ends short of its top.) */
const nearest = ({ w, starX }: World): Banner[] => {
    const left = -starX(0),
        right = starX(w) - 794,
        size = Math.min(0.68, (left - 62) / LONG),
        x = -LONG * size - 48;
    return [
        { foot: -0.93, x, head: 34, size, long: Math.min(390, 170 - x) },
        { foot: 0.9, x: 838, head: 340, size: size * 0.78, long: Math.min(275, right - 60) },
    ];
};
// The one behind, under the star's left arm. (On the right there is only the near one.)
const FURTHER: Banner[] = [{ foot: -0.72, x: -112, head: 408, size: 0.44 }];
/** And the furthest: a small one at the back of the patch, in the gap before the star's left leg. */
const furthest = ({ gx, gy, gry, grx, X, starY }: World): Banner[] => {
    const x = 16;
    return [{ foot: (X(x + 6) - gx) / grx, x, head: starY(gy - gry) - 140, size: 0.23 }];
};

/** How thick a bank of mist is, as shades of grey: thickest along its middle, in long wisps, and the same at both ends so that it
 * can go round. (Worked out a point at a time, and dithered: layers of faint gradients leave a grid in it.) */
const paintBank = (g: CanvasRenderingContext2D, W: number, H: number) => {
    const img = g.createImageData(W, H),
        waves = Array.from({ length: 7 }, (_, i) => ({ n: i + 1, ph: rand(0, 6.3), a: 1 / (i + 1.6) })),
        wave = (u: number, turn: number) =>
            waves.reduce((sum, { n, ph, a }) => sum + a * Math.sin(u * n * Math.PI * 2 + ph * turn), 0);
    for (let x = 0; x < W; x++) {
        const u = x / W,
            mid = 0.56 + 0.035 * wave(u, 1),
            above = 0.2 + 0.035 * wave(u, 2),
            thick = 0.9 + 0.09 * wave(u, 3);
        for (let y = 0; y < H; y++) {
            const v = y / (H - 1),
                off = (v - mid) / (v < mid ? above : 0.15),
                edge = Math.min(1, v * 8, (1 - v) * 8),
                q = (y * W + x) * 4;
            img.data.fill(255 * Math.min(1, thick) * Math.exp(-off * off) * edge + rand(0, 1), q, q + 3);
            img.data[q + 3] = 255;
        }
    }
    g.putImageData(img, 0, 0);
};

/** The width of the patch, fading out at its ends. */
const paintEnds = (g: CanvasRenderingContext2D, W: number, H: number) => {
    const gr = g.createLinearGradient(0, 0, W, 0);
    [0, 1, 1, 0].forEach((a, i) => gr.addColorStop([0, 0.3, 0.7, 1][i], `rgba(255,255,255,${a})`));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
};

/** Stands them. */
export const raiseBanners = (world: World, stand: Stand) => {
    const { s, gx, grx, X, starX, starY, groundAt } = world,
        maps = [canvasTex(1024, 560, paintBanner), canvasTex(1024, 1024 * SLIM, paintPennant)],
        ends = canvasTex(256, 4, paintEnds);
    // (Not repeating, or its spear's edge shows as a line past its tails.)
    maps.forEach((map) => {
        map.anisotropy = 4;
        map.wrapS = map.wrapT = ClampToEdgeWrapping;
    });
    ends.wrapS = ClampToEdgeWrapping;
    const front = nearest(world),
        // (On a narrow page the near ones are small: the one behind is smaller still.)
        most = 0.66 * front[0].size;
    const ranks: Rank[] = [
        { banners: furthest(world), lost: 0.55, depth: -0.8, grid: [12, 4] },
        {
            banners: FURTHER.map((b) => ({ ...b, size: Math.min(b.size, most) })),
            lost: 0.28,
            depth: -0.4,
            grid: [30, 9],
        },
        { banners: front, lost: 0.03, depth: -0.05, grid: [52, 8] },
    ];
    ranks.forEach(({ banners, lost, depth, grid }, r) => {
        // What is lost in the mist takes its colour.
        const hazy = (o: MeshStandardMaterialParameters): MeshStandardMaterialParameters => ({
                emissive: MIST,
                emissiveIntensity: lost,
                ...o,
            }),
            dim = (col: string) => new Color(col).multiplyScalar(1 - lost),
            cloth = std(new Color().setScalar(1.08 * (1 - lost)), {
                ...hazy({ map: maps[+(r === 2)], alphaTest: 0.04, roughness: 0.88, envMapIntensity: 0.3 * (1 - lost) }),
                // (Its folds' own light and shade: see cloth.ts.)
                vertexColors: true,
                side: DoubleSide,
                forceSinglePass: true,
            }),
            wood = std(dim('#5a3c24'), hazy({ roughness: 0.75 })),
            steel = std(dim('#c9d2dc'), hazy({ roughness: 0.28, metalness: 0.75, envMapIntensity: 2.2 * (1 - lost) })),
            order = r * 2;
        const spearhead = (thick: number) => {
            // A long blade in a socket.
            const top = new Group(),
                blade = new Mesh(new OctahedronGeometry(1), steel),
                socket = new Mesh(new CylinderGeometry(3, 5, 18, 8), steel);
            blade.scale.set(8, 25, 4);
            blade.position.y = 37;
            socket.position.y = 8;
            top.add(blade, socket);
            top.scale.setScalar(thick);
            return top;
        };
        banners.forEach(({ foot, x, head, size, long }, i) => {
            const at = starX(gx + foot * grx),
                up = starY(groundAt(X(at), depth)) - head,
                lean = Math.atan((x - at) / up),
                thick = 0.25 + 0.75 * size;
            raiseFlag(world, stand, {
                x: at,
                depth,
                tall: up / Math.cos(lean),
                lean,
                thick,
                long: long ?? LONG * size,
                high: long ? long * SLIM : HIGH * size,
                behind: true,
                grid,
                order,
                sun: x > SUN.x ? -1 : 1,
                cloth,
                wood,
                top: spearhead(thick),
                event: 'petals',
                own: r * 61 + i * 137 + rand(0, 100),
            });
        });
        if (r === 2) return;
        // Mist lying on the patch before each rank, over its feet, drifting.
        const high = 105 / s,
            mist = canvasTex(1024, 128, paintBank),
            bank = new Mesh(
                new PlaneGeometry((grx * 2) / s, high),
                new MeshBasicMaterial({
                    color: MIST,
                    map: ends,
                    alphaMap: mist,
                    transparent: true,
                    depthWrite: false,
                    // (Over all of the rank, however thick its spears are.)
                    depthTest: false,
                    opacity: [0.6, 0.4][r],
                }),
            );
        mist.colorSpace = NoColorSpace;
        bank.renderOrder = order + 1;
        stand(bank, starX(gx), {
            depth,
            behind: true,
            step: ({ t }) => {
                mist.offset.x = (t * (0.004 + r * 0.004)) % 1;
            },
        });
    });
};
