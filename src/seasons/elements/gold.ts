// The pot of gold at the rainbow's foot, and the coins that drop into it.
import { CylinderGeometry, Group, LatheGeometry, Mesh, SphereGeometry, Vector2 } from 'three';
import { clamp01, easeOutBack, rand } from '../../lib/util.ts';
import { bake, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';

/** The rainbow's band the coins slide down: part of a circle. */
interface Arc {
    cx: number;
    cy: number;
    r: number;
}
interface Coin {
    /** Sliding down the rainbow, at angle th, turning at om; null once it is off its foot. */
    slide: Arc | null;
    th: number;
    om: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    spin: number;
    vs: number;
    /** The height on the page where it comes to lie. */
    gy: number;
    rest: boolean;
    hit?: boolean;
    age: number;
    alpha: number;
}
interface Gold {
    coins: Coin[];
    /** A coin, face on, drawn once at the size it shows (sb). */
    pic?: { c: HTMLCanvasElement; sb: number; o: number; d: number };
}

// For each engine running it: its coins.
const state = new WeakMap<World, Gold>();
/** No coins: as the scene begins. */
export const clearGold = (world: World) => void state.set(world, { coins: [], pic: state.get(world)?.pic });

// Where the pot stands, across the page.
const potX = ({ gx, grx, s }: World) => gx + grx * 0.86 - 3 * 9 * s * 1.6;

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
    // Merged into one mesh per material (a couple of hundred coins would otherwise be as many draws, twice over
    // with the shadows: the main cost of this scene on a phone).
    // Merged into one mesh per material (a couple of hundred coins would otherwise be as many draws, twice over with the
    // shadows: the main cost of this scene on a phone).
    const baked = bake(pot);
    baked.traverse((o) => {
        if (o instanceof Mesh) o.castShadow = true;
    });
    baked.scale.setScalar(0.001);
    return baked;
};

/** The pot, popping up for the rainbow. */
export const standPot = ({ grx, s }: World, stand: Stand) => {
    const pot = makePot();
    let up = 0;
    stand(pot, 397 + (grx * 0.86 - 3 * 9 * s * 1.6) / s, {
        depth: 0.3,
        shadow: 44 * s,
        step(world, dt) {
            // Up with a bounce once the rainbow is in; down again when its gold has gone.
            const { ev, t } = world,
                rainbow = ev?.name === 'rainbow' && t > ev.start + ev.dur * 0.2,
                want = rainbow || state.get(world)?.coins.length ? 1 : 0;
            up += (want - up) * Math.min(1, dt * 5);
            const k = want ? easeOutBack(clamp01(up)) : up;
            pot.scale.setScalar(Math.max(0.001, k * 1.5));
        },
    });
};

/** A coin sets off down the rainbow. */
export const dropCoin = (world: World, slide: Arc) => {
    state.get(world)!.coins.push({
        slide,
        th: Math.PI * rand(1.7, 1.76),
        om: 0.25,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        spin: rand(0, 6),
        vs: rand(8, 16),
        rest: false,
        age: 0,
        gy: world.Y(rand(862, 892)),
        alpha: 1,
    });
};

export const drawGold = (world: World) => {
    const { fc, s, Y, t, dt, ev } = world,
        st = state.get(world)!;
    // Where the pot of gold (a prop, popping up for the rainbow) has its mouth.
    const px = potX(world),
        py = Y(884);
    // The coins: falling and spinning, bouncing once, then lying in the grass and glinting until they fade.
    st.coins.forEach((c) => {
        c.age += dt;
        if (c.slide) {
            // Down the rainbow, faster and faster, then off its foot.
            const A = c.slide;
            c.om += dt * 1.1;
            c.th += c.om * dt;
            c.spin += c.vs * dt * 0.5;
            c.x = A.cx + Math.cos(c.th) * A.r;
            c.y = A.cy + Math.sin(c.th) * A.r;
            if (c.th > Math.PI * 1.9) {
                // Off the foot, aimed so that it drops onto the heap.
                c.slide = null;
                c.vy = Math.cos(c.th) * c.om * A.r * 0.6;
                c.x += rand(-4, 4) * s;
                const g2 = 520 * s,
                    dy = Math.max(4 * s, py - 90 * s - c.y),
                    tf = (-c.vy + Math.sqrt(c.vy * c.vy + 2 * g2 * dy)) / g2;
                c.vx = (px + rand(-25, 25) * s - c.x) / Math.max(0.15, tf);
            }
        } else if (!c.rest) {
            c.vy += 520 * s * dt;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.spin += c.vs * dt;
            // Onto the heap, and off it again: the pot is overflowing, so they tumble on over the rim onto the grass.
            if (!c.hit && Math.abs(c.x - px) < 50 * s && c.y > py - 100 * s && c.y < py - 80 * s && c.vy > 0) {
                c.hit = true;
                c.vy = -rand(80, 170) * s;
                c.vx = Math.random() < 0.7 ? -rand(50, 140) * s : rand(15, 45) * s;
                c.gy = Y(rand(872, 900));
            } else if (c.y > c.gy) {
                if (c.vy > 140 * s) {
                    c.vy *= -0.35;
                    c.vx *= 0.6;
                    c.y = c.gy;
                } else {
                    c.rest = true;
                    c.y = c.gy;
                }
            }
        }
        const fadeC = ev && ev.name === 'rainbow' ? 1 : clamp01(1 - (c.age - 2) / 2);
        c.alpha = fadeC;
    });
    st.coins = st.coins.filter((c) => c.alpha > 0.01);
    if (st.coins.length > 260) st.coins.splice(0, st.coins.length - 260);
    // One coin, face on, drawn once at the size it shows; each coin is that picture turned and squashed by its spin
    // (a couple of hundred coins, each three paths, every frame, was the main cost of the rainbow on a phone).
    const r = 6.5 * s;
    if (st.coins.length) {
        const m = fc.getTransform(),
            sb = Math.max(0.5, Math.round(Math.hypot(m.a, m.b) * r * 4) / 4);
        if (!st.pic || st.pic.sb !== sb) {
            const R = Math.ceil(sb * 1.15),
                c = document.createElement('canvas');
            c.width = c.height = R * 2;
            const cg = c.getContext('2d')!;
            cg.setTransform(sb, 0, 0, sb, R, R);
            cg.fillStyle = '#e8b424';
            cg.beginPath();
            cg.arc(0, 0, 1, 0, Math.PI * 2);
            cg.fill();
            cg.strokeStyle = '#9a6c08';
            cg.lineWidth = 0.8 / r;
            cg.stroke();
            cg.fillStyle = '#fbe27a';
            cg.beginPath();
            cg.arc(-0.15, -0.15, 0.6, 0, Math.PI * 2);
            cg.fill();
            st.pic = { c, sb, o: -R / sb, d: (R * 2) / sb };
        }
    }
    const cp = st.pic!;
    st.coins.forEach((c) => {
        const sq = c.rest ? 0.45 : Math.abs(Math.cos(c.spin)) * 0.9 + 0.1;
        fc.save();
        fc.globalAlpha = c.alpha;
        fc.translate(c.x, c.y);
        fc.save();
        fc.rotate(c.rest ? 0 : c.spin * 0.3);
        fc.scale(r, r * sq);
        fc.drawImage(cp.c, cp.o, cp.o, cp.d, cp.d);
        fc.restore();
        if (Math.sin(t * 3 + c.x) > 0.96) {
            fc.fillStyle = 'rgba(255,255,240,0.9)';
            fc.beginPath();
            fc.arc(-r * 0.3, -r * 0.3 * sq, 1.6, 0, Math.PI * 2);
            fc.fill();
        }
        fc.restore();
    });
};
