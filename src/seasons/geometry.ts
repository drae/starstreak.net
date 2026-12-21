// Geometry builders for the props.
import type { BufferGeometry } from 'three';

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
