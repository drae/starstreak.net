// Cloth flying in the wind: a grid of points, how they move, and the light and shade of the folds. (Ukraine's flags, and the star
// as the Stars and Stripes.)
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three';
import { clamp01, lerp, rand, smooth } from '../../lib/util.ts';

const VALUES = Float32Array.from({ length: 512 }, () => rand(-1, 1));
/** Smooth noise, -1 to 1, a new value at each whole number. */
export const noise = (x: number) => {
    const i = Math.floor(x),
        f = x - i;
    return lerp(VALUES[i & 511], VALUES[(i + 1) & 511], f * f * (3 - 2 * f));
};

/** How much harder or softer than usual the wind blows on it at time t (about -0.45 to 0.45). own: as for fly. */
export const gust = (own: number, t: number) => 0.3 * noise(own + 340 + t * 0.32) + 0.16 * noise(own + 400 + t * 1.1);

interface Cloth {
    /** Its size, and how many steps its grid has across and down. */
    long: number;
    high: number;
    nu: number;
    nv: number;
    /** Not on a pole: it is loose all over, and stays round 0, 0, 0 (rather than hanging from there by its top left). */
    free?: boolean;
    /** A low sun behind it, shining warmly through: to its right (1) or its left (-1). */
    sun?: number;
}
interface Flying {
    t: number;
    /** 0 to 1 and a little over. */
    wind: number;
    /** How far the folds have run (radians). */
    run: number;
    /** Where in the noise this one is. */
    own: number;
    /** How far its pole leans (radians). */
    lean?: number;
    /** How much of all this there is: 0 is flat, and evenly lit. */
    much?: number;
}

/** The light and shade of a cloth's folds, for its points' colours: 1 where it is flat. Its points go in rows of nu + 1, long from
 * end to end; sun: as for Cloth. Its normals must be up to date. */
export const shadeFolds = (geo: BufferGeometry, { nu, long, sun = 0 }: { nu: number; long: number; sun?: number }) => {
    const P = geo.attributes.position.array,
        light = new BufferAttribute(new Float32Array(P.length), 3).setUsage(DynamicDrawUsage),
        C = light.array,
        count = P.length / 3,
        // (How far to look either way for a fold: about a twentieth of its length.)
        by = Math.max(1, Math.round(nu / 20)),
        hollow = 24 / long;
    geo.setAttribute('color', light);
    return (much: number) => {
        const N = geo.attributes.normal.array;
        for (let q = 0; q < count; q++) {
            const i = q % (nu + 1),
                [x, y, z] = [N[q * 3], N[q * 3 + 1], N[q * 3 + 2]],
                left = q - Math.min(by, i),
                right = q + Math.min(by, nu - i),
                // Light from up on the left; less of it down in a fold.
                lit = 0.5 * (-0.75 * x + 0.35 * y + 0.55 * (z - 1)),
                deep =
                    i < by || i > nu - by
                        ? 0
                        : clamp01((P[left * 3 + 2] + P[right * 3 + 2]) / 2 - P[q * 3 + 2]) * hollow,
                // The sun through it, brightest where it is square on to that.
                through = sun ? 0.42 * much * ((0.62 * sun * x - 0.2 * y - 0.76 * z) ** 2 - 0.5) : 0,
                l = Math.max(0.3, 1 + lit - deep);
            C[q * 3] = l + through;
            // (By a low sun its shadows are warm too: yellow goes amber in them, not olive.)
            C[q * 3 + 1] = (sun ? Math.min(l, l ** 1.35) : l) + through * 0.8;
            C[q * 3 + 2] = l + through * 0.35;
        }
        light.needsUpdate = true;
    };
};

/** Folds start at the pole and run out along it, growing, to a loose end that whips; each is its own width, depth and slant,
 * which it keeps as it runs. (Each row is laid out from the pole a step at a time, turning as the folds do, so the cloth keeps
 * its length: where it folds deeper it reaches less far.) Its light is in its points' colours: 1 where it is flat. */
export const makeCloth = ({ long, high, nu, nv, free = false, sun = 0 }: Cloth) => {
    const count = (nu + 1) * (nv + 1),
        dynamic = () => new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage),
        at = dynamic(),
        P = at.array,
        uv: number[] = [],
        index: number[] = [];
    for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
            uv.push(i / nu, 1 - j / nv);
            if (i === nu || j === nv) continue;
            const q = j * (nu + 1) + i;
            index.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2);
        }
    const geo = new BufferGeometry();
    geo.setAttribute('position', at);
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(index);

    const shade = shadeFolds(geo, { nu, long, sun });
    return {
        geo,
        fly({ t, wind, run, own, lean = 0, much = 1 }: Flying) {
            const step = long / nu,
                deep = 0.52 + 0.42 * wind,
                // (All of it swings about the pole as the wind veers.)
                veer = free ? 0 : -0.3 + 0.34 * noise(own + t * 0.37),
                flick = 0.6 + 0.6 * noise(own + 90 + t * 0.9),
                sag = free ? 0 : 0.5 * (1 - smooth(wind * 1.15));
            let reach = 0,
                down = 0,
                back = 0;
            for (let j = 0; j <= nv; j++) {
                const v = j / nv;
                let x = -Math.sin(lean) * v * high,
                    y = -Math.cos(lean) * v * high,
                    z = 0;
                for (let i = 0; i <= nu; i++) {
                    const u = i / nu,
                        // (Held at the pole, looser and looser away from it; the corners loosest.)
                        loose = (free ? 1 : smooth(u * 2.6)) * (0.55 + 0.6 * u),
                        end = u ** 5 * (0.5 + 0.5 * Math.abs(2 * v - 1)),
                        // Where this is along the folds' own run: whatever goes by this alone travels out with them.
                        along = u * 8.2 - run,
                        slant = v * (1.1 + 1.5 * noise(own + 30 + along * 0.13)),
                        fold =
                            Math.sin(along + slant + 1.9 * noise(own + along * 0.21)) *
                            (0.85 + 0.6 * noise(own + 60 + along * 0.27 + v * 0.35)),
                        // (Smaller creases, running faster, and not the same from top to bottom.)
                        quick = u * 14 - run * 1.55,
                        crease = noise(own + 120 + quick * 0.42 - v * 1.3),
                        whip = noise(own + 200 + (u * 11 - run * 1.9) * 0.45 + v * 1.7),
                        turn = much * (veer + deep * (loose * (fold + 0.6 * crease) + flick * end * whip)),
                        dip =
                            much *
                            ((free ? 0 : 0.05) +
                                sag * (0.35 + 0.65 * u) +
                                0.17 * loose * noise(own + 260 + along * 0.33 + v * 0.4) +
                                0.16 * end * noise(own + 300 + run * 0.6 + v * 0.8)),
                        q = (j * (nu + 1) + i) * 3;
                    // (Seen a little from below, so the folds show along its edges.)
                    P[q] = x;
                    P[q + 1] = y + 0.16 * z;
                    P[q + 2] = z;
                    reach += x;
                    down += P[q + 1];
                    back += z;
                    x += step * Math.cos(dip) * Math.cos(turn);
                    y -= step * Math.sin(dip);
                    z += step * Math.cos(dip) * Math.sin(turn);
                }
            }
            if (free)
                for (let q = 0; q < P.length; q += 3) {
                    P[q] -= reach / count;
                    P[q + 1] -= down / count;
                    P[q + 2] -= back / count;
                }
            at.needsUpdate = true;
            geo.computeVertexNormals();
            shade(much);
        },
    };
};
