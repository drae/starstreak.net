// The Christmas tree on the left, after the one on the /john card: a full fir with snow on its boughs, baubles, fairy lights
// and a gold star on top. The presents go under it.
import {
    CylinderGeometry,
    ExtrudeGeometry,
    Group,
    Mesh,
    MeshBasicMaterial,
    PlaneGeometry,
    Shape,
    SphereGeometry,
} from 'three';
import type { Material, Texture } from 'three';
import { clamp01 } from '../../lib/util.ts';
import { fluff } from '../geometry.ts';
import { bake, canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import { breeze } from './breeze.ts';
import { conifer, coniferStuff, makeConifer } from './conifers.ts';
import type { Conifer } from './conifers.ts';
import { blownSnow, shade, snowMat, snowShadow } from './snowprops.ts';

/** Where its foot is, across (star pixels) and back to front: the presents go round it. */
export const TREE_AT = { x: 40, depth: 0.14 };
const TALL = 370,
    REACH = 138,
    // (How far up its trunk the boughs start, more than a wild one's, to leave room for the presents.)
    RAISED = 20;

const BAUBLES = ['#c2182b', '#e0a92e', '#c2182b', '#3f86d8', '#dfe6ee'],
    BULBS = ['#ff463c', '#46d778', '#ffc846', '#5096ff'];

/** A place on the outside of its boughs: how far up it (0 to 1), and how far round from the front. */
const onBoughs = (up: number, round: number, out = 1): [x: number, y: number, z: number] => {
    const cone = clamp01((1 - up) / 0.9) ** 0.9,
        // (Closer in towards the top, where the boughs are short and there are gaps between their tips.)
        r = REACH * (0.84 * cone + 0.12) * out * (1 - 0.32 * clamp01((up - 0.5) / 0.35));
    return [Math.sin(round) * r, up * TALL, Math.cos(round) * r];
};
// Places spread evenly over the side of it we see, more of them lower down, where it is wider.
const spread = (n: number, from: number, to: number, own: number) =>
    Array.from({ length: n }, (_, i) => {
        const f = (i + 0.5) / n;
        return [from + (to - from) * (1 - Math.sqrt(1 - f)), (((i * 0.618 + own) % 1) - 0.5) * 2.5] as const;
    });

// The same tree in every scene, so it doesn't change between them.
let shape: Conifer | undefined, halo: Texture | undefined;

/** Bends whatever is made of these in the wind: not at all at its foot, and more and more towards the top. (In the shader: it is
 * all baked into a few meshes.) Its boughs stir a little too. */
const makeBend = () => {
    // How far its top goes over, and how much its boughs stir (star pixels); and the time.
    const uniforms = { uOver: { value: 0 }, uStir: { value: 0 }, uTime: { value: 0 } };
    return {
        uniforms,
        bends<M extends Material>(m: M) {
            m.onBeforeCompile = (sh) => {
                Object.assign(sh.uniforms, uniforms);
                sh.vertexShader =
                    'uniform float uOver, uStir, uTime;\n' +
                    sh.vertexShader.replace(
                        '#include <begin_vertex>',
                        `#include <begin_vertex>
                        float up = max(position.y, 0.0) / ${TALL.toFixed(1)};
                        transformed.x += uOver * up * up + uStir * up * sin(uTime * 7.0 - position.x * 0.03 + position.y * 0.04);
                        transformed.y -= uOver * uOver * up * up * up * ${(2 / 3 / TALL).toFixed(6)};`,
                    );
            };
            return m;
        },
    };
};

const makeStar = () => {
    const outline = new Shape();
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2,
            r = i % 2 ? 9.5 : 22;
        if (i) outline.lineTo(Math.sin(a) * r, Math.cos(a) * r);
        else outline.moveTo(0, r);
    }
    outline.closePath();
    const geo = new ExtrudeGeometry(outline, { depth: 2, bevelThickness: 5, bevelSize: 4, bevelSegments: 1 });
    return new Mesh(geo, std('#f0b429', { roughness: 0.3, metalness: 0.55, emissive: 0x6b4300, flatShading: true }));
};

export const standTree = (stand: Stand) => {
    if (!shape) {
        shape = makeConifer(TALL, REACH, 1.75);
        // (Its dark middle slimmer than a far-off tree's, so it doesn't show between the boughs near the top.)
        shape.wood.scale(0.75, 1, 0.75);
    }
    halo ??= canvasTex(64, 64, (g) => {
        const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        soft.addColorStop(0, 'rgba(255,255,255,0.6)');
        soft.addColorStop(0.3, 'rgba(255,255,255,0.22)');
        soft.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = soft;
        g.fillRect(0, 0, 64, 64);
    });
    const glow = (colour: string) =>
        // (Not added to what is behind: over the day's pale sky that comes out as a brown smudge.)
        new MeshBasicMaterial({ color: colour, map: halo, transparent: true, depthWrite: false });

    const tree = new Group(),
        trim = new Group(),
        snow = snowMat();
    const put = (geo: SphereGeometry | PlaneGeometry, material: Material, at: readonly [number, number, number]) => {
        const m = new Mesh(geo, material);
        m.position.set(...at);
        trim.add(m);
        return m;
    };

    // Snow lying on the boughs, in soft lumps.
    spread(17, 0.16, 0.9, 0.2).forEach(([up, round], i) => {
        const size = (8 + 11 * Math.sin(i * 2.4) ** 2) * (1.15 - 0.6 * up),
            lump = put(fluff(new SphereGeometry(size, 20, 14), 4.5), snow, onBoughs(up, round, 0.97));
        lump.scale.set(1.5, 0.42, 1.2);
        // (Sloping down and out, as the boughs do.)
        lump.rotation.set(0.5 * Math.cos(round), round * 0.6, -0.5 * Math.sin(round));
    });
    // Baubles.
    const glass = BAUBLES.map((c) => std(c, { roughness: 0.22, metalness: 0.35 })),
        gold = std('#d4b24c', { roughness: 0.4, metalness: 0.6 });
    spread(36, 0.12, 0.88, 0.65).forEach(([up, round], i) => {
        const r = (9.5 + 2 * Math.sin(i * 1.9)) * (1.1 - 0.4 * up),
            at = onBoughs(up, round, 1.04);
        put(new SphereGeometry(r, 20, 14), glass[i % glass.length], at);
        put(new SphereGeometry(r * 0.24, 8, 6), gold, [at[0], at[1] + r * 1.05, at[2]]);
    });
    // Fairy lights, wound down round it, evenly along their lead.
    const bulbs = BULBS.map((c) => ({ lit: std(c, { emissive: c, roughness: 0.4 }), halo: glow(c) }));
    let n = 0;
    for (let turn = 0; turn < 7; turn++) {
        const up = 0.88 - turn * 0.12,
            [, , r] = onBoughs(up, 0),
            step = 24 / r;
        for (let a = -1.35 + ((turn * 0.37) % 1) * step; a < 1.35; a += step, n++) {
            const [x, y, z] = onBoughs(up - 0.045 * (a / 1.35) - 0.02 * Math.cos(a), a, 1.03),
                { lit, halo } = bulbs[n % bulbs.length];
            put(new SphereGeometry(3.3, 8, 6), lit, [x, y, z]).scale.y = 1.5;
            put(new PlaneGeometry(38, 38), halo, [x, y, z + 5]);
        }
    }
    const trimmed = bake(trim),
        { uniforms, bends } = makeBend();
    // (After the boughs, whose soft edges would otherwise cut into them.)
    trimmed.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        bends(o.material as Material);
        o.renderOrder = bulbs.some((b) => b.halo === o.material) ? 2 : 1;
    });

    const star = makeStar(),
        shine = glow('#ffcf6a'),
        aura = new Mesh(new PlaneGeometry(120, 120), shine);
    star.position.set(0, TALL + 16, 2);
    star.rotation.set(0, -0.25, 0.05);
    star.renderOrder = 1;
    aura.position.set(0, TALL + 16, 0);
    aura.renderOrder = 0;
    const stuff = coniferStuff('#4c9a5c', 0.08),
        boughs = conifer(shape, stuff);
    bends(stuff.wood);
    bends(stuff.needles);
    tree.add(boughs, trimmed, aura, star);
    tree.position.y = RAISED;

    // Its foot in a little snow, blown up from the left.
    const trunk = new Mesh(new CylinderGeometry(9, 11, RAISED + 24, 12), std('#4a3322')),
        heap = blownSnow(96, 60, 15),
        shadow = snowShadow(330, 130),
        whole = new Group();
    trunk.position.y = (RAISED + 24) / 2;
    heap.position.set(-4, -3, 14);
    shadow.position.x = 40;
    whole.add(shadow, trunk, tree, heap);

    stand(whole, TREE_AT.x, {
        depth: TREE_AT.depth,
        zk: 100,
        step(world) {
            const { t, night, X } = world;
            // (In the evening the snow goes grey, and its shadow nearly black.)
            shade(world, heap.material.color.setHex(0xe3eaf5), 0.4);
            shade(world, snow.color.setHex(0xf4f7fc), 0.35);
            shadow.material.color.setScalar(1 - 0.75 * night);
            // It stirs in the breeze, and bends and shivers in a blizzard (the wind is from the left).
            const bz = world.on('blizzard');
            const over =
                2 * breeze(t, X(TREE_AT.x)) * Math.sin(t * 0.9) +
                bz * (38 + 16 * Math.sin(t * 1.9) * Math.sin(t * 0.7 + 1) + 2.5 * Math.sin(t * 13));
            uniforms.uOver.value = over;
            uniforms.uStir.value = 2.2 * bz;
            uniforms.uTime.value = t;
            // (The star rides on its tip, turned the way that points.)
            const up = (TALL + 16) / TALL;
            star.position.x = aura.position.x = over * up * up;
            star.position.y = aura.position.y = TALL + 16 - (over * over * up ** 3 * 2) / 3 / TALL;
            star.rotation.z = 0.05 - Math.atan((2 * over * up) / TALL);
            // The lights twinkle, slowly, a colour at a time.
            bulbs.forEach(({ lit, halo }, i) => {
                const b = 0.72 + 0.28 * Math.sin(t * 1.3 + i * 1.9);
                lit.emissiveIntensity = 0.25 + 0.75 * b;
                halo.color.set(BULBS[i]).multiplyScalar(0.3 + 0.7 * b);
            });
        },
    });
};
