// Ukraine's flag, twice over, in 3D: big ones, on poles stuck in the ground among the sunflowers, one of them behind the
// star.
import { Color, CylinderGeometry, DoubleSide, Group, Mesh, SphereGeometry } from 'three';
import type { Material, Object3D, Texture } from 'three';
import { clamp01, lerp, rand } from '../../lib/util.ts';
import { canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';
import { gust, makeCloth } from './cloth.ts';

// Each: where its pole's foot is and where its head comes to (star pixels: across, and down), how deep on the ground it stands
// (see World.groundAt), how far its pole leans (radians), how big it is (times), and whether it is behind the star.
const FLAGS = [
    { x: -112, depth: 0.2, head: 400, lean: -0.13, size: 1.16, behind: false },
    { x: 74, depth: -0.72, head: 62, lean: -0.23, size: 1.16, behind: true },
] as const;
// A flag's size (star pixels).
const LONG = 350,
    HIGH = 234;

/** The two bands (the standard's blue and yellow: Pantone 2935 and 012), their threads showing a little, and hemmed. */
const paintFlag = (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = '#0057b7';
    g.fillRect(0, 0, W, H / 2);
    g.fillStyle = '#ffd700';
    g.fillRect(0, H / 2, W, H / 2);
    for (let i = 0; i < 1500; i++) {
        g.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,40,0.035)';
        const long = rand(20, 150);
        if (i % 3) g.fillRect(rand(-60, W), rand(0, H), long, rand(1, 2.5));
        else g.fillRect(rand(0, W), rand(-60, H), rand(1, 2.5), long);
    }
    // (Its hems, of double cloth, and their stitching.)
    const hem = H * 0.026;
    g.fillStyle = 'rgba(0,0,40,0.16)';
    g.fillRect(0, 0, hem * 1.6, H);
    g.fillRect(W - hem, 0, hem, H);
    g.fillRect(0, 0, W, hem);
    g.fillRect(0, H - hem, W, hem);
    g.strokeStyle = 'rgba(0,0,40,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(hem * 1.6, hem, W - hem * 2.6, H - hem * 2);
};

let bands: Texture | undefined;

/** A flag on a pole stuck in the ground. */
interface Flag {
    /** Where its pole's foot is, how deep on the ground (see World.groundAt), how tall it is (star pixels), and how far it leans
     * (radians). */
    x: number;
    depth: number;
    tall: number;
    lean: number;
    /** How thick its pole is (times; 1 if left out). */
    thick?: number;
    /** The flag's size (star pixels). */
    long: number;
    high: number;
    behind: boolean;
    /** How fine its cloth is (steps along it and down it): 44 by 12 if left out. */
    grid?: readonly [nu: number, nv: number];
    /** What it is drawn after (see three's renderOrder). */
    order?: number;
    sun?: number;
    cloth: Material;
    wood: Material;
    /** What is on the top of the pole, its foot at 0, 0, 0. */
    top: Object3D;
    /** The event whose wind blows it (0 to 1). */
    event: string;
    /** Where in the noise it is. */
    own: number;
}

/** Stands one, flying. */
export const raiseFlag = (
    { X }: World,
    stand: Stand,
    {
        x,
        depth,
        tall,
        lean,
        thick = 1,
        long,
        high,
        behind,
        grid = [44, 12],
        order = 0,
        sun,
        cloth,
        wood,
        top,
        event,
        own,
    }: Flag,
) => {
    const pole = new Group(),
        { geo, fly } = makeCloth({ long, high, nu: grid[0], nv: grid[1], sun }),
        flag = new Mesh(geo, cloth),
        staff = new Mesh(new CylinderGeometry(3.6 * thick, 5.6 * thick, tall, 12), wood),
        all = new Group();
    staff.position.y = tall / 2;
    top.position.y = tall;
    pole.add(staff, top);
    flag.frustumCulled = false;
    all.add(pole, flag);
    all.traverse((o) => (o.renderOrder = order));
    let run = rand(0, 40);
    const move = (t: number, dt: number, blow: number) => {
        // It comes in gusts and lulls, not the same on each; and stronger in the breeze that rolls over what grows there.
        const puff = gust(own, t),
            wind = lerp(clamp01(0.38 + 0.36 * breeze(t, X(x)) + puff), 1.12 + 0.4 * puff, blow * 0.8),
            // (The pole gives a little as it pulls.)
            a = lean + 0.02 * wind + 0.007 * Math.sin(run * 0.5);
        run += dt * (2.1 + 3.4 * wind);
        pole.rotation.z = -a;
        flag.position.set(Math.sin(a) * (tall - 6), Math.cos(a) * (tall - 6), 0);
        fly({ t, wind, run, own, lean: a });
    };
    move(0, 0, 0);
    stand(all, x, { depth, behind, step: ({ t, on }, dt) => move(t, dt, on(event)) });
};

/** Stands Ukraine's. */
export const standFlags = (world: World, stand: Stand) => {
    const { w, starX, starY, X, groundAt } = world;
    bands ??= canvasTex(1024, 684, paintFlag);
    bands.anisotropy = 4;
    const cloth = std(new Color().setScalar(1.12), {
            map: bands,
            // (Its folds' own light and shade: see cloth.ts.)
            vertexColors: true,
            roughness: 0.85,
            envMapIntensity: 0.3,
            side: DoubleSide,
        }),
        wood = std(0x8a6238, { roughness: 0.7 }),
        brass = std(0xd9a93a, { roughness: 0.3, metalness: 0.6 });
    FLAGS.forEach(({ x: foot, depth, head, lean, size, behind }, i) => {
        // (Far enough in for all of it to be on the page.)
        const x = Math.min(Math.max(foot, starX(0) + 75), starX(w) - LONG * size * 0.88 - 85),
            knob = new Mesh(new SphereGeometry(7.5, 16, 12).translate(0, 4, 0), brass);
        raiseFlag(world, stand, {
            x,
            depth,
            tall: (starY(groundAt(X(x), depth)) - head) / Math.cos(lean),
            lean,
            long: LONG * size,
            high: HIGH * size,
            behind,
            sun: x < 397 ? 1 : -1,
            cloth,
            wood,
            top: knob,
            event: 'rolling',
            // (Each flag its own, and new each visit.)
            own: i * 137 + rand(0, 100),
        });
    });
};
