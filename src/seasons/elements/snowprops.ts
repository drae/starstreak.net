// What stands in the snow: the drift, and the snowman. (And what else is made of snow.)
import {
    BoxGeometry,
    BufferAttribute,
    Color,
    ConeGeometry,
    CylinderGeometry,
    Group,
    Mesh,
    MeshBasicMaterial,
    PlaneGeometry,
    SphereGeometry,
    SRGBColorSpace,
    TorusGeometry,
    Vector3,
} from 'three';
import { smooth } from '../../lib/util.ts';
import { fluff } from '../geometry.ts';
import { canvasTex, std } from '../props.ts';
import type { Stand } from '../types.ts';
import type { World } from '../world.ts';
import { breeze } from './breeze.ts';
import { snowShade } from './snow.ts';

export const snowMat = () => std(0xffffff, { roughness: 0.95, emissive: 0x141a22 });

/** The shadow something throws on the snow, this wide and deep: soft and blue, lying flat. */
export const snowShadow = (wide: number, deep: number) => {
    const map = canvasTex(64, 64, (g) => {
            const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32);
            soft.addColorStop(0, 'rgba(62,84,128,0.62)');
            soft.addColorStop(0.45, 'rgba(62,84,128,0.4)');
            soft.addColorStop(1, 'rgba(62,84,128,0)');
            g.fillStyle = soft;
            g.fillRect(0, 0, 64, 64);
        }),
        shadow = new Mesh(
            new PlaneGeometry(wide, deep).rotateX(-Math.PI / 2),
            new MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
        );
    shadow.renderOrder = -1;
    return shadow;
};

/** A little snow the wind has pushed up against something, highest along the middle and thinning away to nothing all round. */
export const blownSnow = (across: number, along: number, high: number) => {
    const geo = new PlaneGeometry(across, along, 18, 24).rotateX(-Math.PI / 2),
        { position } = geo.attributes,
        fade = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
        const u = (position.getX(i) / across) * 2,
            v = (position.getZ(i) / along) * 2,
            k = smooth(1 - Math.hypot(u, v * (1 + 0.12 * Math.sin(u * 5 + along))));
        position.setY(i, high * k);
        fade.set([1, 1, 1, Math.min(1, k * 4)], i * 4);
    }
    geo.setAttribute('color', new BufferAttribute(fade, 4));
    geo.computeVertexNormals();
    return new Mesh(
        geo,
        std(0xe3eaf5, { roughness: 1, emissive: 0x20262f, vertexColors: true, transparent: true, depthWrite: false }),
    );
};

// A bank of snow across the ground: barely there on the left, building up to the right, with soft
// wind ripples on it.
const makeBank = (W: number, Dz: number) => {
    const geo = new PlaneGeometry(W, Dz, 220, 90);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position,
        col = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
            z = pos.getZ(i),
            u = x / (W / 2),
            v = z / (Dz / 2);
        const e = smooth((1 - u * u * 0.85 - v * v) * 1.8);
        // The crest wanders a little front to back, so it is not a straight ridge.
        const wob = 0.08 * Math.sin(z * 0.021 + 1.3) + 0.05 * Math.sin(z * 0.047 + 4.1);
        const ramp = Math.pow(smooth((u + 0.05 + wob) / 0.85), 2.6),
            tail = smooth((1.02 - u) / 0.42);
        const swell = 1 + 0.12 * Math.sin(u * 5.3 + z * 0.012) * Math.sin(z * 0.03 + u * 2);
        let rip = 0;
        for (const [a, k] of [
            [-0.12, 0.7],
            [0.14, 1],
            [0.38, 0.8],
        ]) {
            const d = (x - (a * (W / 2) + 0.28 * z + 6 * Math.sin(z * 0.025 + a * 7))) / 38;
            rip += k * Math.exp(-d * d * (d < 0 ? 0.6 : 1.4));
        }
        // A smaller hump of snow on the way, before the big crest.
        const hd = (x - (0.1 * (W / 2) + 0.28 * z + 8 * Math.sin(z * 0.02 + 2))) / 58;
        const hump = Math.exp(-hd * hd * (hd < 0 ? 0.55 : 1.3)) * smooth((v + 1) / 0.5) * smooth((1 - v) / 0.5);
        const hy = (104 * ramp * tail * swell + 40 * hump + 7 * rip * smooth((u + 0.3) / 0.4) * tail + 1.5) * e;
        pos.setY(i, hy);
        col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1;
        // Where it is barely raised it fades out, so it rises out of the snow under it rather than sitting on it.
        col[i * 4 + 3] = smooth(e * 2.2) * smooth((hy - 2) / 16);
    }
    geo.setAttribute('color', new BufferAttribute(col, 4));
    geo.computeVertexNormals();
    // (Where it has faded right out it is dropped, so it can't hide the presents behind an invisible edge.)
    const m = new Mesh(
        geo,
        std(0xdbe5f1, {
            roughness: 1,
            vertexColors: true,
            transparent: true,
            alphaTest: 0.12,
            envMapIntensity: 0.25,
        }),
    );
    m.rotation.x = 0.1;
    return m;
};

/** Shades a ball of snow, blue, where the next one sits on it, and underneath: how far up and down it (times r) that begins. */
const nooks = (geo: SphereGeometry, r: number, under: number, over: number) => {
    const { position } = geo.attributes,
        col = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
        const y = position.getY(i) / r,
            dark = Math.max(0.55 * smooth((-y - under + 0.35) / 0.6), 0.5 * smooth((y - over) / 0.22));
        col.set([1 - dark, 1 - 0.86 * dark, 1 - 0.62 * dark], i * 3);
    }
    geo.setAttribute('color', new BufferAttribute(col, 3));
    return geo;
};

const makeSnowman = () => {
    // (His own snow: less light of its own than the rest, so his shaded side shows; and darker where little light gets in.)
    const snow = std(0xffffff, { roughness: 0.95, emissive: 0x06080c, vertexColors: true });
    // Hand-made: three balls not quite stacked straight, the whole thing leaning a little,
    // twig arms at odd angles, and a battered top hat.
    const grp = new Group(),
        body = new Group();
    grp.add(body);
    body.rotation.set(0.03, -0.22, 0.13);
    const r1 = 52,
        r2 = 38,
        r3 = 27,
        y1 = r1 * 0.92,
        y2 = y1 + r1 * 0.78 + r2 * 0.72,
        y3 = y2 + r2 * 0.8 + r3 * 0.78;
    const balls = [
        [r1, 0, y1, 0, 0, 0.62, 0.72],
        [r2, 6, y2, -3, 0.12, 0.72, 0.6],
        [r3, -3, y3, 4, -0.1, 0.6, 0.66],
    ].map(([r, x, y, z, ry, under, over]) => {
        const g = new Group();
        g.position.set(x, y, z);
        g.rotation.y = ry;
        g.add(new Mesh(nooks(fluff(new SphereGeometry(r, 48, 40), 1.8), r, under, over), snow));
        body.add(g);
        return g;
    });
    const shadow = snowShadow(210, 104);
    shadow.position.set(36, 0, -2);
    grp.add(shadow);
    const [, mid, head] = balls;
    const coal = std(0x18181c, { roughness: 0.6 });
    const on = (g: Group, r: number, dx: number, dy: number, size: number) => {
        const d = new Vector3(dx, dy, 1).normalize();
        const m = new Mesh(new SphereGeometry(size, 10, 8), coal);
        m.position.set(d.x * r, d.y * r, d.z * r);
        g.add(m);
    };
    [
        [-0.3, 0.42, 3.4],
        [0.34, 0.38, 3.1],
    ].forEach(([dx, dy, sz]) => on(head, r3, dx, dy, sz));
    for (let i = 0; i < 5; i++)
        on(head, r3, -0.34 + i * 0.17, -0.1 - 0.1 * Math.sin((i / 4) * Math.PI) + (i === 3 ? 0.03 : 0), 2.1);
    [
        [0.04, 0.44],
        [-0.02, 0.1],
        [0.05, -0.25],
    ].forEach(([dx, dy]) => on(mid, r2, dx, dy, 3.6));
    const nose = new Mesh(new ConeGeometry(5.5, 34, 16), std(0xe67e22, { roughness: 0.7 }));
    nose.geometry.rotateX(Math.PI / 2);
    nose.position.set(4, 3, r3 + 14);
    nose.rotation.set(0.08, 0.3, 0);
    head.add(nose);
    // Arms: fairly straight twigs, one higher and flatter than the other, each with a single small fork.
    const twig = std(0x5a3c22, { roughness: 1 });
    [
        [-1, 1.28, 0.25, 76],
        [1, 1.02, -0.2, 68],
    ].forEach(([sd, ang, fwd, len]) => {
        const arm = new Group();
        const main = new Mesh(new CylinderGeometry(1.7, 3, len, 6), twig);
        main.position.y = len / 2;
        main.rotation.z = sd * 0.04;
        const br = new Mesh(new CylinderGeometry(0.9, 1.4, 18, 5), twig);
        br.position.set(-sd * 4, len * 0.74, 0);
        br.rotation.z = sd * 0.55;
        arm.add(main, br);
        arm.position.set(sd * r2 * 0.86, 6 + (sd < 0 ? 4 : -2), -3);
        arm.rotation.set(fwd, 0, -sd * ang);
        mid.add(arm);
    });
    const scarfMat = std(0xa8262c, { roughness: 1 });
    const scarf = new Mesh(fluff(new TorusGeometry(r3 * 0.84, 6.8, 12, 40), 0.7), scarfMat);
    scarf.rotation.x = Math.PI / 2 - 0.12;
    scarf.rotation.y = 0.1;
    scarf.position.y = -r3 * 0.7;
    // Its loose end, lying over the ball below.
    const tailGeo = new BoxGeometry(13, 44, 4, 1, 14, 1).translate(0, -20, 0),
        hang = tailGeo.attributes.position;
    for (let i = 0; i < hang.count; i++) {
        // (How far up that ball this is, from its middle.)
        const up = hang.getY(i) + 31.6;
        hang.setZ(i, hang.getZ(i) + Math.sqrt(r2 * r2 - up * up) + 6.5 - r3 * 1.02);
    }
    tailGeo.computeVertexNormals();
    const tail = new Mesh(tailGeo, scarfMat);
    tail.position.set(0, -r3 * 0.72, r3 * 1.02);
    // (Round to one side, clear of his buttons.)
    const side = new Group();
    side.rotation.y = 0.95;
    side.add(tail);
    head.add(scarf, side);
    // The top hat, pulled down over the top of his head, tipped a little forward and to one side.
    const felt = std(0x1c1c22, { roughness: 0.75 });
    const hat = new Group();
    const brim = new Mesh(new CylinderGeometry(29, 29, 3, 32), felt);
    const crown = new Mesh(new CylinderGeometry(18, 19.5, 36, 28), felt);
    crown.position.y = 19;
    const band = new Mesh(new CylinderGeometry(19.8, 19.8, 7, 28), std(0x8a1f24, { roughness: 0.8 }));
    band.position.y = 5.5;
    // Snow has settled on it.
    const settled = std(0xeef3fb, { roughness: 1 }),
        onCrown = new Mesh(fluff(new SphereGeometry(1, 20, 10), 0.05), settled),
        onBrim = new Mesh(fluff(new TorusGeometry(24.2, 3.4, 8, 32, 2.6), 0.5), settled);
    onCrown.scale.set(17.4, 5, 17.4);
    onCrown.position.y = 37;
    onBrim.rotation.set(Math.PI / 2, 0, -0.5);
    onBrim.scale.z = 0.8;
    onBrim.position.y = 1.4;
    hat.add(brim, crown, band, onCrown, onBrim);
    hat.position.set(1, r3 * 0.76, 0);
    hat.rotation.set(0.03, 0.3, 0.08);
    head.add(hat);
    grp.scale.setScalar(1.22);
    return { snowman: grp, tail, snow, shadow };
};

// Snow on the props at night goes a little grey (dim), or takes the scene's own snow shade. (Not where the scene has its
// own night light: that already colours it, and both made the drift muddy.) Returns how bright it is left.
const c = new Color();
export const shade = (world: World, colour: Color, dim: number) => {
    if (world.scene.nightLight) return 1;
    const sh = snowShade(world);
    if (sh) {
        colour.multiply(c.setRGB(...sh, SRGBColorSpace));
        return 1;
    }
    const k = 1 - dim * world.night;
    colour.multiplyScalar(k);
    return k;
};

/** The drift: the same in every snowy scene, so nothing shifts between them. */
export const standDrift = (stand: Stand) => {
    const bank = makeBank(800, 500);
    stand(bank, 570, {
        depth: 0.15,
        // It goes blue-grey at night like the snow under it.
        step(world) {
            bank.material.envMapIntensity = 0.25 * shade(world, bank.material.color.setHex(0xdbe5f1), 0.4);
        },
    });
};

/** The snowman on the left, in his top hat. */
export const standSnowman = (stand: Stand) => {
    const { snowman, tail, snow, shadow } = makeSnowman();
    stand(snowman, 25, {
        depth: 0.15,
        shadow: 42,
        step(world) {
            const { t, X } = world;
            // A touch less grey than the drift, so he still shows against it.
            shade(world, snow.color.setHex(0xe3e9f3), 0.3);
            // (Blue by day, from the sky; nearly black at night.)
            shadow.material.color.setScalar(1 - 0.75 * world.night);
            tail.rotation.z = 0.15 + Math.sin(t * 1.6) * 0.12 * breeze(t, X(25));
        },
    });
};
