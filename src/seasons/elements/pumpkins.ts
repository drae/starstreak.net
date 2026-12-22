// Halloween's pumpkins and squashes, in 3D: ribbed, each with a face carved through its skin and a candle flickering inside.
import { BufferAttribute, Group, Mesh } from 'three';
import { clamp01, easeOutBack, lerp, smooth } from '../../lib/util.ts';
import { limb, skinOver } from '../geometry.ts';
import { canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';

type Face = 'classic' | 'happy' | 'scary' | 'surprised' | 'sleepy';
type Kind = 'round' | 'tall' | 'plump' | 'yellow' | 'gold' | 'butternut';

/** Its shape: half its width, its height, how many ribs it has and how deep they are, and how far its top dips in; where its face's middle is, and how
 * big that is across and up; and its skin, dark to light. */
interface Shape {
    half: number;
    tall: number;
    ribs: number;
    deep: number;
    dip: number;
    face: readonly [y: number, across: number, up: number];
    skin: readonly [string, string];
}
const SHAPES: Record<Kind, Shape> = {
    round: { half: 52, tall: 66, ribs: 11, deep: 0.13, dip: 9, face: [35, 1, 1], skin: ['#c4500a', '#f07a1a'] },
    tall: { half: 39, tall: 88, ribs: 9, deep: 0.13, dip: 8, face: [47, 0.76, 1.3], skin: ['#b84808', '#ea701a'] },
    plump: { half: 57, tall: 69, ribs: 12, deep: 0.13, dip: 10, face: [37, 1, 1.06], skin: ['#bd4c0a', '#ee741a'] },
    yellow: { half: 51, tall: 58, ribs: 10, deep: 0.12, dip: 8, face: [31, 1, 0.9], skin: ['#cf8a10', '#f6c040'] },
    gold: { half: 49, tall: 62, ribs: 10, deep: 0.12, dip: 8, face: [33, 1, 0.94], skin: ['#c87010', '#f5a22c'] },
    butternut: {
        half: 30,
        tall: 77,
        ribs: 7,
        deep: 0.02,
        dip: 2,
        face: [17, 1.05, 1.05],
        skin: ['#b98342', '#e6bd78'],
    },
};
// The butternut's outline, a round bulb with a long neck: [how far up, how far out].
const NECK = [
    [0, 0],
    [0.02, 0.5],
    [0.09, 0.86],
    [0.2, 1],
    [0.32, 0.92],
    [0.44, 0.66],
    [0.56, 0.47],
    [0.72, 0.4],
    [0.88, 0.37],
    [0.96, 0.28],
    [1, 0],
] as const;

/** A carved face's outline, about 0, 0. */
const facePath = (g: CanvasRenderingContext2D, kind: Face) => {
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
};

/** Paint for the front of it, laid straight on: the skin; or, for its glow, black but for the light coming through. */
const paint = ({ half, tall, face, skin }: Shape, look: Face, glow: boolean) =>
    canvasTex(320, 320, (g, W, H) => {
        // (In its own units, from its foot, y going down.)
        g.scale(W / (half * 2), H / tall);
        g.translate(half, tall);
        const [y, across, up] = face,
            cut = (dy: number) => {
                g.save();
                g.translate(0, -y + dy);
                g.scale(across, up);
                facePath(g, look);
                g.restore();
            };
        g.lineJoin = 'round';
        if (glow) {
            g.fillStyle = '#000';
            g.fillRect(-half, -tall, half * 2, tall);
            // The candle, showing a little through the skin.
            const through = g.createRadialGradient(0, -y + 4, 4, 0, -y + 4, half * 0.95);
            through.addColorStop(0, 'rgba(255,84,8,0.34)');
            through.addColorStop(1, 'rgba(255,60,0,0)');
            g.fillStyle = through;
            g.fillRect(-half, -tall, half * 2, tall);
        } else {
            const ramp = g.createLinearGradient(0, -tall, 0, 0);
            ramp.addColorStop(0, skin[1]);
            ramp.addColorStop(0.55, skin[1]);
            ramp.addColorStop(1, skin[0]);
            g.fillStyle = ramp;
            g.fillRect(-half, -tall, half * 2, tall);
            for (let i = 0; i < 130; i++) {
                g.fillStyle = i % 2 ? 'rgba(255,236,190,0.1)' : 'rgba(90,30,0,0.09)';
                g.beginPath();
                g.ellipse(
                    (Math.random() * 2 - 1) * half,
                    -Math.random() * tall,
                    0.4 + Math.random() * 1.1,
                    1 + Math.random() * 5,
                    0,
                    0,
                    Math.PI * 2,
                );
                g.fill();
            }
        }
        // The cut edge of the skin, the flesh's thickness below each hole, and the light inside.
        cut(0);
        g.strokeStyle = glow ? '#7a2c04' : '#8a3a08';
        g.lineWidth = look === 'sleepy' ? 1.6 : 2.6;
        g.stroke();
        g.fillStyle = glow ? '#e8780f' : '#f0a040';
        g.fill();
        g.clip();
        // (Less of it in the sleepy one's thin eyes.)
        cut(look === 'sleepy' ? -0.6 : -2.2);
        const light = g.createRadialGradient(0, -y + 8, 2, 0, -y + 8, 34);
        light.addColorStop(0, '#fff3b0');
        light.addColorStop(0.5, '#ffd75a');
        light.addColorStop(1, '#ffae2c');
        g.fillStyle = glow ? light : '#3a1804';
        g.fill();
    });

const makeGourd = (kind: Kind, look: Face) => {
    const shape = SHAPES[kind],
        { half, tall, ribs, deep, dip } = shape,
        shades: number[] = [],
        outline = (u: number): readonly [up: number, out: number] => {
            if (kind === 'butternut') {
                const i = Math.max(
                        1,
                        NECK.findIndex(([v]) => v >= u),
                    ),
                    [v0, r0] = NECK[i - 1],
                    [v1, r1] = NECK[i],
                    k = (u - v0) / (v1 - v0);
                return [u, r0 + (r1 - r0) * (i === 1 ? Math.sqrt(k) : i === NECK.length - 1 ? 1 - (1 - k) ** 0.5 : k)];
            }
            const q = u * Math.PI;
            return [0.5 - 0.5 * Math.cos(q), Math.sin(q) ** 0.72];
        },
        geo = skinOver(30, ribs * 9, (i, a) => {
            const [up, out] = outline(i / 29),
                // (Its seam is at the back; from there round by the left.)
                q = a * Math.PI * 2,
                lobe = Math.abs(Math.cos(((q - Math.PI) * ribs) / 2)) ** 0.6,
                r = half * out * (1 - deep * (1 - lobe));
            const shade = 1 - deep * 3.6 * (1 - lobe);
            shades.push(shade, shade, shade);
            // (Its top and foot dip in at the middle, where the ribs meet.)
            const dent = dip * Math.exp(-((out / 0.42) ** 2));
            return [-Math.sin(q) * r, up * tall + (up > 0.5 ? -dent : dent * 0.5), -Math.cos(q) * r];
        }),
        { position, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / (half * 2) + 0.5, position.getY(i) / tall);
    geo.setAttribute('color', new BufferAttribute(new Float32Array(shades), 3));
    const skin = std(0xffffff, {
            roughness: 0.5,
            vertexColors: true,
            map: paint(shape, look, false),
            emissive: 0xffffff,
            emissiveMap: paint(shape, look, true),
        }),
        foot = tall - dip - 2,
        thick = kind === 'butternut' ? 3.4 : 5,
        stalk = new Mesh(
            limb(
                [
                    [0, foot, 0],
                    [0.5, foot + dip + 5, 0],
                    [4, foot + dip + 12, 1],
                    [10, foot + dip + 16, 3],
                ],
                (u) => thick * (1.35 - 0.75 * Math.min(1, u * 1.6) + 0.12 * u),
                12,
                7,
            ),
            std('#66752f', { roughness: 0.95 }),
        ),
        gourd = new Group();
    gourd.add(new Mesh(geo, skin), stalk);
    return { gourd, skin };
};

/** Where they sit (star pixels), their size, when each pops up (seconds), and how far each is turned; to the left of the star, then to its right. */
const PATCH = [
    { x: 30, y: 852, size: 1.1, kind: 'plump', face: 'surprised', from: 0.3, turn: -0.3 },
    { x: 222, y: 858, size: 0.95, kind: 'yellow', face: 'scary', from: 0.6, turn: 0.34 },
    { x: 130, y: 880, size: 1.5, kind: 'round', face: 'classic', from: 0.5, turn: 0.16 },
    { x: 585, y: 856, size: 1.15, kind: 'butternut', face: 'sleepy', from: 0.7, turn: 0.1 },
    { x: 770, y: 858, size: 1, kind: 'gold', face: 'happy', from: 1.1, turn: -0.3 },
    { x: 672, y: 882, size: 1.35, kind: 'tall', face: 'scary', from: 0.9, turn: -0.12 },
] as const;

/** How big one is, popping up (0 to 1, and a little over on the way). */
const grown = (t: number, from: number) => easeOutBack(clamp01((t - from) / 0.7));

// A soft round patch from these stops, drawn once.
const patch = (stops: readonly (readonly [number, string])[]) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!,
        soft = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(([o, col]) => soft.addColorStop(o, col));
    g.fillStyle = soft;
    g.fillRect(0, 0, 128, 128);
    return c;
};
const makePatches = () => ({
    shadow: patch([
        [0.45, 'rgba(14,8,16,0.72)'],
        [1, 'rgba(14,8,16,0)'],
    ]),
    light: patch([
        [0, 'rgba(255,150,50,0.52)'],
        [0.4, 'rgba(230,110,30,0.2)'],
        [1, 'rgba(190,70,10,0)'],
    ]),
});
let patches: ReturnType<typeof makePatches> | undefined;

/** Their shadows on the grass, over the candles' light on it. */
export const pumpkinShadows = ({ bc, X, Y, s, t }: World) => {
    const { shadow } = (patches ??= makePatches());
    PATCH.forEach(({ x, y, size, kind, from }) => {
        const r = SHAPES[kind].half * size * s * 1.12 * grown(t, from);
        if (r > 0.5) bc.drawImage(shadow, X(x) - r, Y(y) - r * 0.28, r * 2, r * 0.52);
    });
};

// Wavering about at random between 0 and 1, about once for each 1 of x; each seed's its own.
const waver = (x: number, seed: number) => {
    const i = Math.floor(x),
        at = (n: number) => {
            const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
            return v - Math.floor(v);
        };
    return lerp(at(i), at(i + 1), smooth(x - i));
};
/** A candle's flicker (0.3 to 1), each its own: how fast it goes, a quick tremble over a slower waver, and now and then a gutter,
 * when it all but goes out. */
const candle = (t: number, i: number) => {
    const x = t * [1, 0.72, 1.24, 0.6, 1.1, 0.84][i],
        gutter = smooth((waver(x * 0.55, i + 31) - 0.68) / 0.16);
    return (
        1 - 0.3 * waver(x * 4.2, i + 11) - 0.12 * waver(x * 12, i + 21) - gutter * (0.1 + 0.18 * waver(x * 8, i + 41))
    );
};

/** The light each throws on the grass round it. */
export const candlesOnGrass = ({ bc, X, Y, s, t }: World) => {
    const { light } = (patches ??= makePatches());
    bc.save();
    bc.globalCompositeOperation = 'lighter';
    PATCH.forEach(({ x, y, size, from }, i) => {
        const r = 205 * size * s;
        bc.globalAlpha = candle(t, i) ** 1.4 * clamp01(grown(t, from));
        bc.drawImage(light, X(x) - r, Y(y + 8) - r * 0.24, r * 2, r * 0.48);
    });
    bc.restore();
};
/** The light of those on the left (0) or the right (1), coming up as they do. */
export const patchLight = (t: number, side: 0 | 1) =>
    smooth((t - 0.3 - side * 0.4) / 0.9) *
    (0.25 * candle(t, side * 3) + 0.25 * candle(t, side * 3 + 1) + 0.5 * candle(t, side * 3 + 2));

export const standPumpkins = (stand: Stand) =>
    PATCH.forEach(({ x, y, size, kind, face, from, turn }, i) => {
        const { gourd, skin } = makeGourd(kind, face);
        // (Tipped to us a little, to see its top.)
        gourd.rotation.set(0.13, turn, 0);
        stand(gourd, x, {
            y,
            depth: (y - 852) / 30,
            step({ t }) {
                gourd.scale.setScalar(size * Math.max(0.001, grown(t, from)));
                skin.emissiveIntensity = 1.5 * candle(t, i) ** 1.3;
            },
        });
    });
