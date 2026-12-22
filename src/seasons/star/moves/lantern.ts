// The lantern: all goes dark, and a lamp kindles behind the star, its light coming through the glass in the paint's colours and
// through the cuts in white shafts. It wanders round the points of the middle star, where it looks straight along a cut and
// that shaft flares; then it comes back to the middle and brightens into day.
import { CatmullRomCurve3, Vector3 } from 'three';
import type { Group } from 'three';
import { clamp01, easeInOut, lerp, rand, smooth } from '../../../lib/util.ts';
import { makeLantern } from '../lantern.ts';
import { PIECES, outline } from '../pieces.ts';
import type { Picture } from '../picture.ts';
import { shower } from './types.ts';
import type { Move } from './types.ts';

// When (seconds) the lamp kindles, sets off and is back in the middle; when day comes, and has come.
const KINDLE = 0.9,
    OFF = 2,
    BACK = 9,
    DAWN = 9.1,
    DAY = 10.8;

export const lantern = (picture: Picture, root: Group) => {
    const { mesh, u, make } = makeLantern(picture),
        showing = shower([mesh]),
        middle = new Vector3(0, -22, 0),
        // The middle star's points, in order round it.
        points = outline(PIECES[0][0])
            .map(([x, y]) => new Vector3(x - 397, 378 - y, 0))
            .filter((p) => p.distanceTo(middle) > 120),
        at = new Vector3();
    let path: CatmullRomCurve3 | null = null;
    root.parent!.add(mesh);
    // Round the points, either way, from any of them.
    const wander = () => {
        const from = Math.floor(rand(0, points.length)),
            way = Math.random() < 0.5 ? 1 : points.length - 1,
            stops = points.map((_, i) =>
                points[(from + i * way) % points.length].clone().lerp(middle, rand(-0.06, 0.08)),
            );
        return new CatmullRomCurve3([middle, ...stops, middle], false, 'centripetal');
    };
    return {
        dur: DAY,
        load: make,
        ready() {
            make();
            return true;
        },
        show(m) {
            showing(() => m !== null && m.s < DAY);
            if (!m) {
                path = null;
                u.uDark.value = 0;
                return;
            }
            path ??= wander();
            const { s } = m,
                stops = path.points.length - 1,
                on = stops * clamp01((s - OFF) / (BACK - OFF)),
                stop = Math.min(stops - 1, Math.floor(on));
            // (Slowing at each point.)
            path.getPoint((stop + lerp(on - stop, smooth(on - stop), 0.7)) / stops, at);
            u.uLamp.value.set(at.x + 3 * Math.sin(s * 2.3), at.y + 3 * Math.sin(s * 3.1 + 1));
            u.uDark.value = smooth(s / 0.9);
            const dawn = clamp01((s - DAWN) / (DAY - DAWN));
            u.uDawn.value = easeInOut(dawn);
            // (It flutters a little, like a flame.)
            u.uBright.value =
                smooth((s - KINDLE) / 0.9) *
                (1 + 0.04 * Math.sin(s * 9.1) + 0.03 * Math.sin(s * 14.7 + 2) + 3 * smooth(dawn * 2));
        },
    } satisfies Move & { load(): void };
};
