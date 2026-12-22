// Into a flag: a flag fades in over the star, which flies in the breeze as one, then fades out again. (Only as a scene's event:
// see scenes/independence.ts.)
import type { Group } from 'three';
import { clamp01, envelope, rand, smooth } from '../../../lib/util.ts';
import { gust } from '../../elements/cloth.ts';
import { makeGuise } from '../guise.ts';
import type { Pane } from '../panes.ts';
import { makeFlying } from '../flying.ts';
import type { FlagPaint } from '../flying.ts';
import type { StarUniforms } from '../uniforms.ts';
import type { Move } from './types.ts';

// When (seconds) it starts to fade in, and out; how long each takes; and all of it.
const ON = 1.6,
    OFF = 19,
    FADE = 2.2,
    // How deep its folds are, beside a flag's on a pole: the star is still to be seen in it.
    MUCH = 0.62;
export const FLAG = OFF + FADE + 0.6;

export const flag = (panes: readonly Pane[], U: StarUniforms, root: Group, paint: FlagPaint) => {
    const guise = makeGuise(panes),
        { mesh, u, fly } = makeFlying(guise.tex, U, paint),
        show = guise.swap(mesh),
        own = rand(0, 400);
    let run = rand(0, 40);
    root.add(mesh);
    return {
        dur: FLAG,
        turn(star, { s }) {
            star.rotation.y += 0.16 * envelope((s - ON) / (OFF + FADE - ON), 0.2, 0.2) * Math.sin((s - ON) * 0.8);
        },
        show(m) {
            const s = m?.s ?? 0,
                on = s > ON && s < OFF + FADE + 0.4;
            show(on);
            if (!m || !on) return;
            u.uOn.value = smooth((s - ON) / FADE);
            // (Its scene leaving early, it goes as that fades.)
            u.uOff.value = Math.max(smooth((s - OFF) / FADE), 1 - m.pres);
            const wind = clamp01(0.7 + gust(own, s));
            run += m.dt * (1.8 + 3 * wind);
            fly({
                t: s,
                wind,
                run,
                own,
                much: MUCH * smooth((s - ON) / 3) * (1 - smooth((s - OFF) / (FADE + 0.3))) * m.pres,
            });
        },
    } satisfies Move;
};
