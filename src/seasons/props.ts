// The kit the things on the ground are made with: materials, painted textures, and merging many small meshes into few.
import {
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    Group,
    Mesh,
    MeshStandardMaterial,
    RepeatWrapping,
    SRGBColorSpace,
    Vector3,
} from 'three';
import type { ColorRepresentation, Material, Matrix4, MeshStandardMaterialParameters, Object3D } from 'three';

/** A plain matt material in a colour. */
export const std = (color: ColorRepresentation, o: MeshStandardMaterialParameters = {}) =>
    new MeshStandardMaterial({ color, roughness: 0.9, ...o });
/** A texture painted on a canvas, repeating. */
export const canvasTex = (
    cw: number,
    ch: number,
    paint: (g: CanvasRenderingContext2D, cw: number, ch: number) => void,
) => {
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    paint(c.getContext('2d')!, cw, ch);
    const tx = new CanvasTexture(c);
    tx.colorSpace = SRGBColorSpace;
    tx.wrapS = tx.wrapT = RepeatWrapping;
    return tx;
};

// A prop that never moves, made of many small meshes, drawn as one mesh per material: far fewer draw calls (the
// presents and an earlier tree were most of Christmas's 478). Only plain indexed geometry is merged; anything else stays.
export const bake = (grp: Object3D) => {
    grp.updateMatrixWorld(true);
    const inv = grp.matrixWorld.clone().invert(),
        buckets = new Map<Material, [BufferGeometry, Matrix4][]>(),
        out = new Group();
    grp.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const g = o.geometry,
            names = Object.keys(g.attributes).sort().join();
        if (!g.index || names !== 'normal,position,uv' || Array.isArray(o.material)) {
            const m = o.clone();
            m.matrixAutoUpdate = false;
            m.matrix.copy(inv).multiply(o.matrixWorld);
            out.add(m);
            return;
        }
        const list = buckets.get(o.material) || [];
        list.push([g, inv.clone().multiply(o.matrixWorld)]);
        buckets.set(o.material, list);
    });
    buckets.forEach((list, mat) => {
        let nv = 0,
            ni = 0;
        list.forEach(([g]) => {
            nv += g.attributes.position.count;
            ni += g.index!.count;
        });
        const pos = new Float32Array(nv * 3),
            nor = new Float32Array(nv * 3),
            uv = new Float32Array(nv * 2),
            idx = new Uint32Array(ni);
        const v = new Vector3(),
            nm = inv.clone();
        let ov = 0,
            oi = 0;
        list.forEach(([g, mx]) => {
            nm.copy(mx).invert().transpose();
            const P = g.attributes.position,
                N = g.attributes.normal,
                U = g.attributes.uv,
                I = g.index!;
            for (let i = 0; i < P.count; i++) {
                v.fromBufferAttribute(P, i).applyMatrix4(mx);
                pos.set([v.x, v.y, v.z], (ov + i) * 3);
                v.fromBufferAttribute(N, i).transformDirection(nm);
                nor.set([v.x, v.y, v.z], (ov + i) * 3);
                uv[(ov + i) * 2] = U.getX(i);
                uv[(ov + i) * 2 + 1] = U.getY(i);
            }
            for (let i = 0; i < I.count; i++) idx[oi + i] = I.getX(i) + ov;
            ov += P.count;
            oi += I.count;
        });
        const geo = new BufferGeometry();
        geo.setAttribute('position', new BufferAttribute(pos, 3));
        geo.setAttribute('normal', new BufferAttribute(nor, 3));
        geo.setAttribute('uv', new BufferAttribute(uv, 2));
        geo.setIndex(new BufferAttribute(idx, 1));
        const m = new Mesh(geo, mat);
        m.castShadow = true;
        out.add(m);
    });
    return out;
};
