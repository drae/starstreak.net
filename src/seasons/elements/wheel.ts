// A Catherine wheel, in 3D, nailed to a post on the right: it lies still, then spins, throwing sparks off its rim that light the
// star and the ground.
import { BoxGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry } from 'three';
import { clamp01, pick, rand } from '../../lib/util.ts';
import { limb } from '../geometry.ts';
import type { P3 } from '../geometry.ts';
import { bake, canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';
import { fireworksOf } from './fireworks.ts';

/** Where it is: its post's foot (star pixels across, and how near), how high up it its middle is, and its radius. */
const AT = 800,
    DEPTH = 0.15,
    UP = 205,
    R = 42;
// Its sparks' colours, turn about.
const FIRES = ['255,196,84', '255,240,200', '255,150,70'];
const JETS = 3;

interface Spark {
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    life: number;
    col: string;
}
interface Wheel {
    turned: number;
    speed: number;
    due: number;
    sparks: Spark[];
}
// For each engine running it: its wheel.
const state = new WeakMap<World, Wheel>();
const own = (world: World) => {
    let st = state.get(world);
    if (!st) state.set(world, (st = { turned: 0, speed: 0, due: 0, sparks: [] }));
    return st;
};
/** Still, and dark. */
export const resetWheel = (world: World) => state.set(world, { turned: 0, speed: 0, due: 0, sparks: [] });

const makeWheel = () => {
    const post = new Group(),
        wood = std(0xffffff, {
            roughness: 0.95,
            map: canvasTex(64, 128, (g, W, H) => {
                g.fillStyle = '#7a5636';
                g.fillRect(0, 0, W, H);
                for (let i = 0; i < 40; i++) {
                    g.fillStyle = `rgba(${pick(['40,24,12', '150,112,74'])},${rand(0.1, 0.35)})`;
                    g.fillRect(rand(0, W), 0, rand(1, 4), H);
                }
            }),
        }),
        stake = new Mesh(new BoxGeometry(13, UP + 30, 10), wood);
    stake.position.set(0, (UP + 30) / 2, -9);
    post.add(stake);

    const disc = new Group(),
        reds = std('#cf2433', { roughness: 0.6 }),
        golds = std('#f0bf3c', { roughness: 0.5 }),
        blues = std('#2f62c4', { roughness: 0.6 }),
        // The tube of powder, coiled round and round, in striped paper.
        coil = (from: number, turns: number, r: number) =>
            limb(
                Array.from({ length: 40 }, (_, i): P3 => {
                    const a = (i / 39) * turns * Math.PI * 2,
                        out = from + (i / 39) * turns * 7.6;
                    return [Math.cos(a) * out, Math.sin(a) * out, 0];
                }),
                () => r,
                90,
                8,
            );
    disc.add(new Mesh(coil(8, 4, 3.7), reds));
    const face = new Mesh(new CylinderGeometry(9, 9, 5, 24).rotateX(Math.PI / 2), golds),
        nail = new Mesh(new SphereGeometry(2.6, 12, 8), std('#c9ccd2', { roughness: 0.3, metalness: 0.7 })),
        rim = new Mesh(new TorusGeometry(R - 1, 2.2, 8, 40), golds);
    nail.position.z = 4;
    disc.add(face, nail, rim);
    // The cases round its edge, which the fire comes out of.
    for (let i = 0; i < JETS; i++) {
        const a = (i / JETS) * Math.PI * 2,
            tube = new Mesh(new CylinderGeometry(4, 4, 22, 14), blues),
            end = new Mesh(new CylinderGeometry(4.3, 4.3, 5, 14), golds),
            one = new Group();
        end.position.y = -9;
        one.add(tube, end);
        one.position.set(Math.cos(a) * R, Math.sin(a) * R, 1);
        one.rotation.z = a;
        disc.add(one);
    }
    const spun = bake(disc),
        whole = new Group();
    spun.position.set(0, UP, 2);
    whole.add(bake(post), spun);
    return { whole, spun };
};

export const standWheel = (stand: Stand) => {
    const { whole, spun } = makeWheel();
    stand(whole, AT, {
        depth: DEPTH,
        shadow: 16,
        step(world) {
            spun.rotation.z = own(world).turned;
        },
    });
};

/** Turns it, as fast as this (0 to 1), and has it light things. (Behind the star's hooks: behindEvents, before fireLight.) */
export const turnWheel = (world: World, fast: number) => {
    const st = own(world),
        { dt, X, s, t, groundAt } = world,
        { flares } = fireworksOf(world);
    // (It takes a while to get going, and runs on after its fire dies.)
    st.speed += (fast * 15 - st.speed) * Math.min(1, dt * (fast > 0 ? 1.6 : 0.8));
    st.turned -= st.speed * dt;
    if (fast < 0.05) return;
    const x = X(AT);
    flares.push({
        x,
        y: groundAt(x, DEPTH) - UP * s,
        col: '255,205,120',
        power: 0.8 * fast * (0.88 + 0.12 * Math.sin(t * 27) * Math.sin(t * 17)),
        // (For this one frame.)
        age: 0.2,
        life: 0.2001,
        hold: 0.9999,
    });
};

/** Its sparks, in front. */
export const drawWheel = (world: World, fast: number) => {
    const { fc, dt, X, s, groundAt, quality } = world,
        st = own(world),
        x = X(AT),
        ground = groundAt(x, DEPTH),
        y = ground - UP * s,
        r = R * s;
    if (fast > 0.05)
        for (st.due += dt * [260, 420, 620][quality] * fast; st.due > 0; st.due--) {
            // (Off each case's tail, the way it is going round, some time during this frame.)
            const ago = rand(0, dt),
                jet = Math.floor(rand(0, JETS)),
                a = -(st.turned + st.speed * ago) - (jet / JETS) * Math.PI * 2 + 0.3,
                v = rand(170, 470) * s,
                off = rand(-0.22, 0.42),
                vx = -Math.sin(a - off) * -v,
                vy = Math.cos(a - off) * -v;
            st.sparks.push({
                x: x + Math.cos(a) * r + vx * ago,
                y: y + Math.sin(a) * r + vy * ago,
                vx,
                vy,
                age: ago,
                life: rand(0.35, 1),
                col: FIRES[jet],
            });
        }
    else st.due = 0;
    if (!st.sparks.length) return;
    fc.save();
    fc.globalCompositeOperation = 'lighter';
    fc.lineCap = 'round';
    if (fast > 0.05) {
        const glow = fc.createRadialGradient(x, y, r * 0.5, x, y, r * 4.2);
        glow.addColorStop(0, `rgba(255,214,130,${0.42 * fast})`);
        glow.addColorStop(0.35, `rgba(255,180,90,${0.16 * fast})`);
        glow.addColorStop(1, 'rgba(255,150,60,0)');
        fc.fillStyle = glow;
        fc.fillRect(x - r * 4.2, y - r * 4.2, r * 8.4, r * 8.4);
    }
    // (One path for each colour and step of brightness.)
    const batch = new Map<string, number[]>();
    st.sparks.forEach((p) => {
        p.age += dt;
        const k = Math.exp(-1.7 * dt);
        p.vx *= k;
        p.vy = p.vy * k + 210 * s * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        // (They bounce, a little, off the grass.)
        if (p.y > ground + 6 * s && p.vy > 0) {
            p.vy *= -0.3;
            p.vx *= 0.6;
        }
        const q = Math.ceil(clamp01(1 - p.age / p.life) ** 0.8 * 8);
        if (q <= 0) return;
        const key = `${p.col}|${q}`,
            list = batch.get(key);
        const line = [p.x - p.vx * 0.06, p.y - p.vy * 0.06, p.x, p.y];
        if (list) list.push(...line);
        else batch.set(key, line);
    });
    batch.forEach((b, key) => {
        const [col, q] = key.split('|');
        fc.strokeStyle = `rgba(${col},${+q / 8})`;
        fc.lineWidth = Math.max(1.1, 2.7 * s);
        fc.beginPath();
        for (let i = 0; i < b.length; i += 4) {
            fc.moveTo(b[i], b[i + 1]);
            fc.lineTo(b[i + 2], b[i + 3]);
        }
        fc.stroke();
    });
    fc.restore();
    st.sparks = st.sparks.filter((p) => p.age < p.life);
};
