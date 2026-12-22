// The bonfire's wood, in 3D: poles leaning in to a point, logs heaped round their feet, and the bed of embers they stand in, all
// charred and glowing. (Its flames are drawn on the sky, behind it: see scenes/bonfire.ts.)
import {
    CircleGeometry,
    CylinderGeometry,
    Group,
    Mesh,
    MeshStandardMaterial,
    Quaternion,
    SphereGeometry,
    Vector3,
} from 'three';
import { rand } from '../../lib/util.ts';
import { fluff } from '../geometry.ts';
import type { P3 } from '../geometry.ts';
import { bake, canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';

const UPRIGHT = new Vector3(0, 1, 0);

/** Bark, split and charred; or, for its glow, black but for the fire in its cracks: hottest that far along (0 to 1). */
const bark = (glow: number | null) =>
    canvasTex(64, 128, (g, W, H) => {
        g.fillStyle = glow === null ? '#4a3020' : '#000';
        g.fillRect(0, 0, W, H);
        for (let i = 0; i < 90; i++) {
            const y = rand(0, H),
                near = glow === null ? 0 : Math.max(0, 1 - Math.abs(1 - y / H - glow) * 2.2);
            g.fillStyle =
                glow === null
                    ? `rgba(${i % 3 ? '18,10,6' : '128,88,54'},${rand(0.2, 0.55)})`
                    : `rgba(255,${Math.round(70 + 110 * near)},${Math.round(20 + 30 * near)},${near * rand(0.2, 0.9)})`;
            g.fillRect(rand(0, W), y, rand(1, 3.4), rand(8, 30));
        }
    });

const makePyre = () => {
    const whole = new Group(),
        charred = (glow: number) =>
            std(0xffffff, { roughness: 1, map: bark(null), emissive: 0xffffff, emissiveMap: bark(glow) }),
        poles = charred(0.2),
        logs = charred(0.5),
        cut = std('#b98452', { roughness: 0.9, emissive: '#2a1206' }),
        // A length of wood from one end to the other.
        timber = (from: P3, to: P3, r0: number, r1: number, mat: MeshStandardMaterial) => {
            const a = new Vector3(...from),
                along = new Vector3(...to).sub(a),
                long = along.length(),
                one = new Group();
            one.add(new Mesh(fluff(new CylinderGeometry(r1, r0, long, 10, 5, true), 0.5), mat));
            [-1, 1].forEach((end) => {
                const face = new Mesh(new CircleGeometry(end < 0 ? r0 : r1, 12), cut);
                face.position.y = (end * long) / 2;
                face.rotation.x = (-end * Math.PI) / 2;
                one.add(face);
            });
            one.position.copy(a).addScaledVector(along, 0.5);
            one.quaternion.copy(new Quaternion().setFromUnitVectors(UPRIGHT, along.normalize()));
            whole.add(one);
        };
    const POLES = 10;
    for (let i = 0; i < POLES; i++) {
        const a = ((i + 0.5) / POLES) * Math.PI * 2 + rand(-0.24, 0.24),
            out = rand(52, 74),
            past = rand(2, 26);
        timber(
            [Math.cos(a) * out, 2, Math.sin(a) * out],
            [-Math.cos(a) * past, rand(140, 205), -Math.sin(a) * past],
            rand(3.2, 4.4),
            rand(1.8, 2.6),
            poles,
        );
    }
    // The logs round the front and sides, some on others.
    (
        [
            [[-92, 8, 30], [-6, 9, 62], 9],
            [[96, 8, 26], [10, 9, 66], 9.5],
            [[-54, 9, 78], [44, 8, 84], 8.5],
            [[-70, 23, 36], [18, 21, 74], 7.5],
            [[78, 24, 34], [-20, 22, 80], 7],
            [[-104, 8, -6], [-50, 10, 52], 8],
            [[104, 8, -10], [56, 10, 56], 8],
        ] as [P3, P3, number][]
    ).forEach(([from, to, r]) => timber(from, to, r, r * 0.88, logs));
    const bed = new Mesh(
        fluff(new SphereGeometry(1, 28, 12), 0.08),
        std('#2a120a', { roughness: 1, emissive: 0xffffff, emissiveMap: bark(0.5) }),
    );
    bed.scale.set(80, 15, 70);
    whole.add(bed);
    // (The poles are burnt black but for their feet: they stand dark against the flames.)
    poles.color.set('#5b4a42');
    const pyre = new Group();
    pyre.add(bake(whole));
    pyre.scale.setScalar(1.12);
    return { pyre, glowing: [poles, logs, bed.material] };
};

/** The wood, at x (star pixels), this near; flicker: how bright its fire is now (0 to 1). */
export const standPyre = (stand: Stand, x: number, depth: number, flicker: (t: number) => number) => {
    const { pyre, glowing } = makePyre();
    stand(pyre, x, {
        depth,
        step({ t }) {
            glowing.forEach((m, i) => (m.emissiveIntensity = 1.5 * flicker(t + i * 0.37)));
        },
    });
};
