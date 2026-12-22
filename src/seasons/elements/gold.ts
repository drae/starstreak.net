// The pot of gold at the rainbow's foot, and its glow.
import { CylinderGeometry, Group, LatheGeometry, Mesh, SphereGeometry, Vector2 } from 'three';
import { rand } from '../../lib/util.ts';
import { bake, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';

/** How far right of the star's middle the pot stands, and how big it is (star pixels, and star pixels to a unit). */
const ACROSS = 398;
/** The same across the ground (-1 to 1). */
export const potAt = ({ s, grx }: World) => (ACROSS * s) / grx;
const SIZE = 1.62,
    DEPTH = 0.3;

const makePot = () => {
    // The pot of gold at the rainbow's foot: an iron cauldron on three stubby legs, heaped with gold coins.
    const pot = new Group(),
        iron = std(0x2a2a30, { roughness: 0.7, metalness: 0.2, emissive: 0x16161c }),
        gold = std(0xf6c63a, { roughness: 0.45, metalness: 0.35, emissive: 0x6a4a00 });
    const prof = [
        [0, 2],
        [22, 3],
        [36, 10],
        [44, 24],
        [45, 36],
        [41, 47],
        [35, 52],
        [37, 55],
        [41, 57],
        [41, 60],
        [34, 60],
        [31, 55],
    ].map(([r, yy]) => new Vector2(r, yy));
    const body = new Mesh(new LatheGeometry(prof, 40), iron);
    pot.add(body);
    for (let l = 0; l < 3; l++) {
        const leg = new Mesh(new CylinderGeometry(3.5, 5, 10, 8), iron);
        const a = (l / 3) * Math.PI * 2 + 0.5;
        leg.position.set(Math.cos(a) * 24, 1, Math.sin(a) * 24);
        pot.add(leg);
    }
    // The heap: a low mound in a deeper gold, almost hidden under coins lying every which way on it, two golds so
    // the coins read as coins and not as a smooth yellow lid.
    const gold2 = std(0xc9921c, { roughness: 0.5, metalness: 0.35, emissive: 0x4a3000 });
    const heap = new Mesh(new SphereGeometry(41, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold2);
    heap.scale.set(1, 0.58, 1);
    heap.position.y = 54;
    pot.add(heap);
    const coinGeo = new CylinderGeometry(5.5, 5.5, 1.6, 16);
    const coin = (x2: number, y2: number, z2: number, rx: number, rz: number, m = gold) => {
        const c = new Mesh(coinGeo, m);
        c.position.set(x2, y2, z2);
        c.rotation.set(rx, rand(0, 3), rz);
        pot.add(c);
    };
    const top = (r: number) => 54 + 0.58 * Math.sqrt(Math.max(0, 41 * 41 - r * r));
    // Piled on the heap, in two loose layers, each coin tipped to the slope where it lies.
    for (let c = 0; c < 130; c++) {
        const a = rand(0, 6.3),
            r = 41 * Math.sqrt(Math.random()),
            sl = Math.atan((0.58 * r) / Math.sqrt(Math.max(1, 41 * 41 - r * r)));
        coin(
            Math.cos(a) * r,
            top(r) + rand(-0.5, 2.5),
            Math.sin(a) * r,
            Math.sin(a) * sl + rand(-0.35, 0.35),
            -Math.cos(a) * sl + rand(-0.35, 0.35),
            c % 3 ? gold : gold2,
        );
    }
    // Spilling over the lip at the front: coins leaning out over the rim, one or two hanging off it.
    for (let c = 0; c < 18; c++) {
        const a = rand(0.3, 2.8),
            r = rand(38, 44);
        coin(
            Math.cos(a) * r,
            rand(57, 62),
            Math.sin(a) * r,
            Math.sin(a) * rand(0.5, 1.1),
            -Math.cos(a) * rand(0.5, 1.1),
        );
    }
    // Scattered round its feet, mostly on the grass side (it stands near the grass's edge), and two small stacks.
    for (let c = 0; c < 22; c++) {
        const a = rand(-0.4, 3.5),
            r = Math.cos(a) > 0.2 ? rand(44, 54) : rand(46, 90);
        coin(
            Math.cos(a) * r,
            rand(0.5, 3),
            Math.sin(a) * r * 0.8 + 10,
            rand(-0.25, 0.25),
            rand(-0.25, 0.25),
            c % 4 ? gold : gold2,
        );
    }
    [
        [-58, 30, 4],
        [-30, 52, 3],
    ].forEach(([x2, z2, n]) => {
        for (let k = 0; k < n; k++) coin(x2 + rand(-1, 1), 1 + k * 1.7, z2 + rand(-1, 1), 0, 0);
    });
    // Merged into one mesh per material (a couple of hundred coins would otherwise be as many draws, twice over with the
    // shadows: the main cost of this scene on a phone).
    const baked = bake(pot);
    baked.traverse((o) => {
        if (o instanceof Mesh) o.castShadow = true;
    });
    return baked;
};

/** The pot. */
export const standPot = ({ s }: World, stand: Stand) => {
    const pot = makePot();
    pot.scale.setScalar(SIZE);
    pot.rotation.z = 0.05;
    stand(pot, 397 + ACROSS, { depth: DEPTH, shadow: 60 * s });
};

/** The heap's middle, on the page. */
export const heapAt = ({ gx, s, groundAt }: World) => {
    const x = gx + ACROSS * s;
    return [x, groundAt(x, DEPTH) - 66 * SIZE * s] as const;
};

/** The gold's glow on the grass and the star, so much of it (0 to 1). (Behind the star.) */
export const glowGold = (world: World, much: number) => {
    if (much <= 0) return;
    const { bc, s, t, gx, groundAt, starX, starY } = world,
        [x, y] = heapAt(world),
        shimmer = much * (0.93 + 0.07 * Math.sin(t * 2.1) * Math.sin(t * 3.7)),
        foot = groundAt(gx + ACROSS * s, DEPTH),
        glow = (cx: number, cy: number, r: number, flat: number, a: number) => {
            bc.save();
            bc.translate(cx, cy);
            bc.scale(r, r * flat);
            const g = bc.createRadialGradient(0, 0, 0, 0, 0, 1);
            g.addColorStop(0, `rgba(255,214,96,${a})`);
            g.addColorStop(0.45, `rgba(255,206,84,${a * 0.42})`);
            g.addColorStop(1, 'rgba(255,200,70,0)');
            bc.fillStyle = g;
            bc.fillRect(-1, -1, 2, 2);
            bc.restore();
        };
    glow(x, foot, 290 * s, 0.24, 0.95 * shimmer);
    glow(x, y, 240 * s, 1, 0.85 * shimmer);
    world.lamp = { at: [starX(x), starY(y)], reach: 190, colour: [1, 0.83, 0.42], much: 0.95 * shimmer };
};

/** Glints on the gold: always some, and more and brighter with the rainbow on it (much, 0 to 1). */
export const drawGlints = (world: World, much: number) => {
    const { fc: g, s, t } = world,
        [x, y] = heapAt(world),
        k = SIZE * s;
    // (Each in its own time comes and goes, and is then somewhere else.)
    for (let i = 0; i < 11; i++) {
        // (The last few are only there for the rainbow.)
        const here = i < 6 ? 0.8 + 0.2 * much : much,
            turn = t * (0.62 + 0.05 * (i % 3)) + i * 0.37,
            n = Math.floor(turn),
            f = (turn - n) / 0.5;
        if (f >= 1 || here <= 0.01) continue;
        const a = Math.sin(Math.PI * f) * here,
            hash = (q: number) => {
                const v = Math.sin(n * 91.7 + i * 37.3 + q * 17.1) * 43758.5;
                return v - Math.floor(v);
            },
            r = (9 + 10 * hash(3)) * k * (0.45 + 0.55 * a),
            across = hash(1) * 2 - 1;
        g.save();
        // (On the heap: lower towards its sides.)
        g.translate(x + across * 36 * k, y + (across * across * 13 - 15 + 17 * hash(2)) * k);
        g.globalAlpha = a;
        const halo = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.75);
        halo.addColorStop(0, 'rgba(255,255,244,0.95)');
        halo.addColorStop(0.3, 'rgba(255,246,190,0.5)');
        halo.addColorStop(1, 'rgba(255,236,150,0)');
        g.fillStyle = halo;
        g.fillRect(-r, -r, r * 2, r * 2);
        g.rotate(0.2 + f * 0.3);
        g.fillStyle = '#fffef2';
        g.beginPath();
        for (let q = 0; q < 8; q++) {
            const b = (q * Math.PI) / 4,
                d = q % 2 ? r * 0.12 : r;
            g.lineTo(Math.cos(b) * d, Math.sin(b) * d);
        }
        g.fill();
        g.restore();
    }
};
