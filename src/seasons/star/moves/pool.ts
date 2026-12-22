// Out of the paint: the star fades away and a pool of paint fades in on the ground; then the star rides up out of it, dragging
// the paint up with it, wet all over; the paint runs off its glass and hangs and drips from it in strands, leaving the splat.
import type { Group } from 'three';
import { clamp01, smooth } from '../../../lib/util.ts';
import { DEEP, POOL, makePaint } from '../paint.ts';
import type { Picture } from '../picture.ts';
import type { StarUniforms } from '../uniforms.ts';
import { shower } from './types.ts';
import type { Move } from './types.ts';

// How far down it starts: all of it under.
const DOWN = POOL.y - 378 - 40;
// When (seconds): it has faded, comes up, is up; the last drips fall; the paint has run off and is dry, and all is as it was.
const GONE = 0.8,
    UP = 1.7,
    RISEN = 7.6,
    LAST = 10.9,
    DRY = 13,
    END = 13.3;

/** From 0 to 1 over the time from a to b. */
const over = (s: number, a: number, b: number) => clamp01((s - a) / (b - a));
const heightAt = (s: number) => DOWN * (1 - smooth(over(s, UP, RISEN)));
/** When a height on the star (star pixels up from its middle) comes out of the pool. */
const cameUp = (y: number) => {
    let a = UP,
        b = RISEN;
    for (let i = 0; i < 14; i++) {
        const mid = (a + b) / 2;
        if (y + heightAt(mid) > POOL.y) b = mid;
        else a = mid;
    }
    return b;
};
// It turns as it comes, from its back round to its face.
const turnAt = (s: number) => 3.6 * (1 - smooth(over(s, UP - 0.6, RISEN + 0.5)));

// The pool draws in as the star takes its paint: front to back once the star has turned out of the way, and down
// to about as wide as its lower points (what drips from the others lands on the bare ground).
const spreadAt = (s: number): [across: number, deep: number] => {
    return [1 - 0.57 * smooth(over(s, UP + 0.8, RISEN)), 1 - 0.66 * smooth(over(s, 4.9, RISEN))];
};

/** (U's splatter thresholds are the splatter's: this comes after it in the list of moves, so has the last word on them.) */
export const pool = (picture: Picture, U: StarUniforms, root: Group) => {
    const { group, coat, body, skin, strands, hang, land, u, make } = makePaint(picture, U),
        showing = shower([group]);
    land(cameUp, heightAt, turnAt, spreadAt, LAST);
    root.parent!.add(group);
    return {
        dur: END,
        load: make,
        ready() {
            make();
            return true;
        },
        pose(pose, { s }) {
            pose.unfrost = Math.max(pose.unfrost, smooth(s / 0.4) * (1 - over(s, END - 0.4, END)));
        },
        turn(root, { s }) {
            if (s < GONE) return;
            root.position.y = heightAt(s);
            // (About the middle of the solid, not its face.)
            const a = turnAt(s);
            root.rotation.y += a;
            root.position.x += (Math.sin(a) * DEEP) / 2;
            root.position.z += ((Math.cos(a) - 1) * DEEP) / 2;
        },
        show(m) {
            const on = m !== null && m.s < END - 0.02;
            showing(() => on);
            U.uShow.value = on ? Math.max(1 - smooth(over(m.s, 0, GONE)), +(m.s > UP)) : 1;
            U.uFloor.value = !on ? -1e5 : m.s < GONE ? -1e5 : POOL.y;
            u.uA.value = +on;
            if (!on) return;
            const { s } = m,
                rising = s > GONE,
                speed = (heightAt(s + 0.05) - heightAt(s - 0.05)) / 0.1;
            [coat, strands, ...body, ...skin].forEach((o) => {
                o.visible = rising;
            });
            if (rising) hang(s, cameUp, heightAt(s), turnAt);
            u.uUp.value = heightAt(s);
            u.uTurn.value = turnAt(s);
            u.uRise.value.set(UP, RISEN, DOWN);
            u.uNow.value = s;
            u.uSpread.value.set(...spreadAt(s));
            u.uDrag.value = smooth(speed / 150);
            u.uStir.value = 0.7 * smooth(over(s, UP - 0.2, UP + 0.4)) * (1 - smooth(over(s, RISEN - 0.8, RISEN + 1.2)));
            u.uFade.value = 1 - smooth(over(s, 0.3, UP - 0.1)) + smooth(over(s, DRY - 1.3, DRY));
            // Facing us, clear, the solid thins away to its face.
            u.uBody.value = 1 - smooth(over(s, LAST, DRY - 0.4));
            u.uCoat.value = 1 - smooth(over(s, DRY - 0.7, DRY));
            // It dries slowly.
            u.uFlat.value = smooth(over(s, RISEN - 0.4, DRY - 0.9));
            // Under the coat the star is bare glass, until the end: the paint is the coat's.
            if (rising && s < DRY - 0.7) {
                U.uWipe.value = 2;
                U.uSpHide.value = -1;
            }
        },
    } satisfies Move & { load(): void };
};
