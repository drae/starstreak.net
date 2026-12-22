// Geometry builders for the props.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { lerp } from '../lib/util.ts';

// Fluff: push each vertex out along its normal by a little smooth noise.
export function fluff<G extends BufferGeometry>(geo: G, amount: number): G {
    geo.computeVertexNormals();
    const p = geo.attributes.position,
        n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i);
        const f =
            amount *
            (Math.sin(x * 0.31 + y * 0.17) * Math.sin(y * 0.29 - z * 0.23) * Math.sin(z * 0.33 + x * 0.13) +
                0.35 * Math.sin(x * 0.9 + z * 0.7));
        p.setXYZ(i, x + n.getX(i) * f, y + n.getY(i) * f, z + n.getZ(i) * f);
    }
    geo.computeVertexNormals();
    return geo;
}

/** A point: x, y (up), z (towards us). */
export type P3 = readonly [x: number, y: number, z: number];

/** Rings of points, each joined to the next: around + 1 points a ring, given by at (its ring, and how far round, 0 to 1). */
export const skinOver = (rings: number, around: number, at: (i: number, a: number) => P3) => {
    const pos: number[] = [],
        uv: number[] = [],
        idx: number[] = [];
    for (let i = 0; i < rings; i++)
        for (let j = 0; j <= around; j++) {
            pos.push(...at(i, j / around));
            uv.push(i / (rings - 1), j / around);
            if (i < rings - 1 && j < around) {
                const p = i * (around + 1) + j,
                    q = p + around + 1;
                idx.push(p, p + 1, q, p + 1, q + 1, q);
            }
        }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
};
/** A round limb through these points, its radius r (0 to 1 along it). */
export const limb = (points: readonly P3[], r: (u: number) => number, rings = 14, around = 8) => {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
        { normals, binormals } = curve.computeFrenetFrames(rings - 1),
        spots = curve.getSpacedPoints(rings - 1),
        v = new Vector3();
    return skinOver(rings, around, (i, a) => {
        const q = a * Math.PI * 2,
            k = r(i / (rings - 1));
        v.copy(spots[i])
            .addScaledVector(normals[i], Math.cos(q) * k)
            .addScaledVector(binormals[i], Math.sin(q) * k);
        return [v.x, v.y, v.z];
    });
};
/** A solid through cross-sections along x: [x, its middle's height, half its width, how far it goes up and down from there]. */
export type Section = readonly [x: number, y: number, half: number, up: number, down: number];
export const solid = (sections: readonly Section[], around = 20) =>
    skinOver(sections.length, around, (i, a) => {
        // (Its belly at either edge of the picture, from the front of it back, like the body.)
        const [x, y, half, up, down] = sections[sections.length - 1 - i],
            q = a * Math.PI * 2,
            c = -Math.cos(q);
        return [x, y + c * (c > 0 ? up : down), Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** 0.8 * half];
    });
/** A claw or tooth, from its foot to its tip. */
export const spike = (from: P3, to: P3, r: number, bow = 0) =>
    limb(
        [from, [lerp(from[0], to[0], 0.5), lerp(from[1], to[1], 0.5) + bow, lerp(from[2], to[2], 0.5)], to],
        (u) => r * (1 - u) ** 0.8,
        6,
        6,
    );
