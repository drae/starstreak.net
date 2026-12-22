// A canoe, in 3D, out on Canada Day's lake: across from the left during its event, someone paddling it.
import {
    BufferAttribute,
    BufferGeometry,
    CapsuleGeometry,
    CylinderGeometry,
    DoubleSide,
    Group,
    Mesh,
    MeshStandardMaterial,
    SphereGeometry,
    Vector3,
} from 'three';
import type { Material } from 'three';
import { lerp, smooth } from '../../lib/util.ts';
import { std } from '../props.ts';
import type { Stand } from '../types.ts';

// Its size (star pixels): half its length, half its width, and how deep it is in the middle.
const HALF = 78,
    BEAM = 15,
    DEEP = 15;

/** The hull, inside and out: ribs from bow to stern, each a curve from one gunwale under to the other. */
const makeHull = (grow: number) => {
    const N = 36,
        M = 12,
        pos: number[] = [],
        index: number[] = [];
    for (let i = 0; i <= N; i++) {
        const u = (i / N) * 2 - 1,
            half = BEAM * Math.max(0, 1 - Math.abs(u) ** 2.6) ** 0.8 * grow,
            // (It sweeps up at each end, its stems curving in.)
            top = DEEP + 13 * Math.abs(u) ** 4,
            keel = 7 * Math.abs(u) ** 6;
        for (let j = 0; j <= M; j++) {
            const a = (j / M) * Math.PI,
                down = Math.sin(a) ** 0.7,
                y = lerp(top, keel + (1 - grow) * 14, down);
            pos.push(
                u * HALF * (0.94 + 0.06 * Math.sin((Math.PI * (y - keel)) / (top - keel + 1))),
                y,
                Math.cos(a) * half,
            );
            if (i < N && j < M) {
                const q = i * (M + 1) + j;
                index.push(q, q + 1, q + M + 1, q + M + 1, q + 1, q + M + 2);
            }
        }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
};

/** A straight rod from one point to another, that can be set again each frame. */
const rod = (r: number, mat: Material) => {
    const mesh = new Mesh(new CylinderGeometry(r, r, 1, 8), mat),
        up = new Vector3(0, 1, 0),
        along = new Vector3();
    return {
        mesh,
        set(a: Vector3, b: Vector3) {
            along.subVectors(b, a);
            mesh.scale.y = along.length();
            mesh.position.copy(a).lerp(b, 0.5);
            mesh.quaternion.setFromUnitVectors(up, along.normalize());
        },
    };
};

/** One, and what moves the paddler (how far through the stroke: radians). so: how opaque (its reflection is the same again). */
const makeCanoe = (so: number) => {
    const paint = (col: string, o = {}) => std(col, { side: DoubleSide, transparent: true, opacity: so, ...o }),
        red = paint('#b3261e', { roughness: 0.45 }),
        wood = paint('#b9854f', { roughness: 0.7 }),
        shirt = paint('#2f5d8a'),
        skin = paint('#c98d68'),
        straw = paint('#dcc07c'),
        boat = new Group(),
        body = new Group(),
        add = (to: Group, geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0) => {
            const m = new Mesh(geo, mat);
            m.position.set(x, y, z);
            to.add(m);
            return m;
        };
    add(boat, makeHull(1), red);
    add(boat, makeHull(0.9), wood);
    // Gunwales, and two thwarts.
    [-1, 1].forEach((side) => {
        for (let i = 0; i < 24; i++) {
            const at = (k: number) => {
                const u = (k / 24) * 2 - 1;
                return new Vector3(
                    u * HALF * 0.94,
                    DEEP + 13 * Math.abs(u) ** 4,
                    side * BEAM * Math.max(0, 1 - Math.abs(u) ** 2.6) ** 0.8,
                );
            };
            const rail = rod(1.1, wood);
            rail.set(at(i), at(i + 1));
            boat.add(rail.mesh);
        }
    });
    [-34, 26].forEach((x) => {
        const seat = add(boat, new CylinderGeometry(1.6, 1.6, BEAM * 1.8, 8), wood, x, DEEP - 1, 0);
        seat.rotation.x = Math.PI / 2;
    });
    // The paddler, towards the stern, in a straw hat.
    body.position.set(-30, DEEP - 3, 0);
    add(body, new CapsuleGeometry(6.4, 13, 6, 14), shirt, 0, 12, 0);
    add(body, new SphereGeometry(5, 16, 12), skin, 1, 28, 0);
    add(body, new CylinderGeometry(9.5, 10, 1.2, 20), straw, 1, 31, 0);
    add(body, new CylinderGeometry(4.6, 5.4, 4.6, 16), straw, 1, 33.5, 0);
    boat.add(body);
    const arms = [rod(2, shirt), rod(2, shirt)],
        shaft = rod(0.9, wood),
        blade = add(boat, new SphereGeometry(1, 12, 10), wood);
    blade.scale.set(1, 8.5, 3.4);
    boat.add(...arms.map((a) => a.mesh), shaft.mesh);
    const [top, low, tip, sh] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    return {
        boat,
        stuff: [red, wood, shirt, skin, straw] as MeshStandardMaterial[],
        paddle(stroke: number) {
            // Forward over the water, then back through it, on the near side; leaning into it.
            const sweep = Math.cos(stroke),
                lift = Math.max(0, -Math.sin(stroke));
            body.rotation.z = -0.1 - 0.13 * sweep;
            top.set(-19 + sweep * 5, 38 + lift * 3, 7);
            tip.set(-14 + sweep * 24, 1 + lift * 13, BEAM + 9);
            low.copy(top).lerp(tip, 0.45);
            shaft.set(top, tip);
            blade.position.copy(tip);
            blade.quaternion.copy(shaft.mesh.quaternion);
            [top, low].forEach((hand, i) => arms[i].set(sh.set(-28 - sweep * 2, 31, i ? 6 : 3), hand));
        },
    };
};

/** Stands it on the lake, so big (times). It is there only during its event ('canoe'). */
export const standCanoe = (stand: Stand, size: number) => {
    const all = new Group(),
        real = makeCanoe(1),
        mirrored = makeCanoe(0.3);
    real.boat.position.y = -4;
    mirrored.boat.position.y = 4;
    mirrored.boat.scale.y = -0.75;
    all.add(mirrored.boat, real.boat);
    all.scale.setScalar(size);
    const V = -0.02;
    let x0: number | undefined;
    stand(all, 397, {
        depth: V,
        step({ ev, t, grx, s, pres }) {
            x0 ??= all.position.x;
            all.visible = ev?.name === 'canoe';
            if (!ev || !all.visible) return;
            // (Each stroke sends it on a little.)
            const since = t - ev.start,
                stroke = since * 2.6,
                u = lerp(-0.94, 0.94, since / ev.dur),
                // It comes out of the mist at one edge, and goes into it at the other.
                seen = 1 - smooth((Math.abs(u) - 0.6) / 0.32);
            all.position.x = x0 + (u * grx + Math.sin(stroke) * 1.5) / s;
            all.rotation.set(0.02 * Math.sin(t * 1.3), 0.16, 0.012 * Math.sin(stroke));
            [real, mirrored].forEach(({ stuff, paddle }, i) => {
                paddle(stroke);
                stuff.forEach((m) => (m.opacity = (i ? 0.3 : 1) * seen * pres));
            });
        },
    });
};
