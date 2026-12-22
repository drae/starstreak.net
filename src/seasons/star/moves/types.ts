// What a move of the star is: see index.ts for how they are played, and ../pose.ts for how the star takes them up.
import type { Group, Object3D } from 'three';
import type { Pane } from '../panes.ts';

/** How the star stands this frame. The rise and the move playing each add their part. */
export interface Pose {
    /** How far the paint stands out in relief: 0 is the flat logo, 1 full relief. */
    raised: number;
    /** How much deeper than that the relief swells, and is stretched. */
    swell: number;
    deep: number;
    /** How far the pieces breathe apart, with a soft light behind them. */
    breath: number;
    /** How much of the ripple's wave there is, and its light: low, from the side. */
    wave: number;
    /** How far the star has moved off its flat outline, which the frosted glass behind it can't follow. */
    unfrost: number;
    /** How far the whole star comes towards us (star pixels), and rocks in its own plane (radians). */
    near: number;
    rock: number;
    /** How fast it is tilting to one side. */
    tiltV: number;
    /** How much of the ripple is at a point of the star (star pixels). */
    ringAt: (x: number, y: number) => number;
}

/** Where a move is: seconds since it started (it stays a little after its end, to settle), the same stopped at its end, and
 * how much of it is done (0 to 1); and the seconds since the last frame. */
export interface Playing {
    since: number;
    s: number;
    u: number;
    dt: number;
}

export interface Move {
    /** How long it takes (seconds). */
    dur: number;
    /** Whether it can start; it waits, at its beginning, until it can. */
    ready?(): boolean;
    /** Its part in how the star stands. */
    pose?(pose: Pose, m: Playing): void;
    /** Moves one piece (i: 0 is the middle, the rest the arms), from where it is at rest. */
    piece?(pane: Pane, i: number): void;
    /** Turns the whole star. */
    turn?(root: Group, m: Playing): void;
    /** Shows what else it needs (its own lights, the paint's shaders): every frame, null while it isn't playing. */
    show?(m: Playing | null): void;
}

/** Hides or shows things, but shows them all the first time it is asked: at no strength, so their shaders are built with the
 * star's, not when the move first plays. */
export const shower = (things: readonly Object3D[]) => {
    let first = true;
    return (visible: (i: number) => boolean) => {
        things.forEach((o, i) => {
            o.visible = first || visible(i);
        });
        first = false;
    };
};
