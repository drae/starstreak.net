// The star's own moves. To add one: write its file in this folder, then list it below (and in STAR_RUN, for the menu's run).
import type { Group } from 'three';
import type { Pane } from '../panes.ts';
import type { Picture } from '../picture.ts';
import { paintStripes } from '../stripes.ts';
import type { StarUniforms } from '../uniforms.ts';
import { arc } from './arc.ts';
import { breathe } from './breathe.ts';
import { constellation } from './constellation.ts';
import { dolly } from './dolly.ts';
import { explode } from './explode.ts';
import { flag } from './flag.ts';
import { flip } from './flip.ts';
import { glint } from './glint.ts';
import { lantern } from './lantern.ts';
import { maple } from './maple.ts';
import { perch } from './perch.ts';
import { pool } from './pool.ts';
import { ripple } from './ripple.ts';
import { spin } from './spin.ts';
import { splat } from './splat.ts';
import { spotlight } from './spotlight.ts';
import { tap } from './tap.ts';
import { tide } from './tide.ts';
import { tilt } from './tilt.ts';

export type Moves = ReturnType<typeof makeMoves>;
export type MoveName = keyof Moves;

/** All the moves, for a star (its panes, hung on root). */
export const makeMoves = (panes: readonly Pane[], picture: Picture, U: StarUniforms, root: Group) => ({
    flip: flip(panes),
    ripple: ripple(U),
    breathe: breathe(panes),
    tilt: tilt(),
    spin: spin(),
    tap: tap(panes),
    glint: glint(panes),
    dolly: dolly(),
    explode: explode(),
    tide: tide(U),
    arc: arc(picture, U, root),
    constellation: constellation(panes, picture, U, root),
    splat: splat(picture, U, root),
    pool: pool(picture, U, root),
    spotlight: spotlight(panes, U),
    lantern: lantern(picture, root),
    maple: maple(panes, U, root),
    stripes: flag(panes, U, root, paintStripes),
    perch: perch(),
});

/** Those only played as a scene's event (see SceneEvent.move): never of the star's own accord, nor in the menu. */
export const SCENE_ONLY = ['maple', 'stripes', 'perch'] as const;

/** Those that only play with no scene showing: the empty glass, the night sky and the dark ignore a scene's light. */
export const ALONE_ONLY: readonly string[] = ['tide', 'constellation', 'splat', 'pool', 'spotlight', 'lantern'];

/** The gentle ones: all that a calm scene has the star play of its own accord. */
export const CALM: readonly string[] = ['breathe', 'tilt'];

/** And those that never play over a scene: asked for on one, it goes first, and comes back after. */
export const NO_SCENE: readonly string[] = ['pool', 'lantern'];

/** Their names in the menu. */
export const MOVE_LABELS: Readonly<Record<Exclude<MoveName, (typeof SCENE_ONLY)[number]> | 'relief', string>> = {
    tilt: 'Tilt',
    breathe: 'Breathe',
    tap: 'Tap',
    ripple: 'Ripple',
    flip: 'Flip',
    spin: 'Spin',
    dolly: 'Swing round',
    glint: 'Glint',
    arc: 'Sparks',
    tide: 'Drain and fill',
    constellation: 'Constellation',
    splat: 'Splatter',
    pool: 'Out of the paint',
    spotlight: 'Spotlight',
    lantern: 'Lantern',
    explode: 'Come apart',
    relief: 'Rise',
};

/** The order the menu's run of them goes in, ending with its rise (the relief: see ../pose.ts). */
export const STAR_RUN: readonly (keyof typeof MOVE_LABELS)[] = [
    'tilt',
    'breathe',
    'tap',
    'ripple',
    'flip',
    'spin',
    'dolly',
    'glint',
    'arc',
    'tide',
    'constellation',
    'splat',
    'pool',
    'spotlight',
    'lantern',
    'explode',
    'relief',
];
