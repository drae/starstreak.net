// What a scene's hooks are given: the stage (canvases, sizes, where star pixels land) and the moment (time, event).
import type { EdgeRun } from './star/pieces.ts';
import type { Scene } from './types.ts';

/** An upward edge of the star, where snow and leaves lie: how level it is (0 to 1), whether it is bare glass rather than
 * paint, and points along it with how much each holds (w, 0 to 1). */
export interface Cap extends EdgeRun {
    flat: number;
    bare?: boolean;
    pts: { x: number; y: number; w: number }[];
}

/** A short-lived spark or puff in the shared trail (drawn and aged by the engine). */
export interface TrailBit {
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    life: number;
    r: number;
    col?: string;
}

/** A light near the star that comes and goes: where it is (star pixels), how far it carries, its colour (0 to 1 each) and how
 * bright it is (0 to 1). */
export interface Lamp {
    at: readonly [x: number, y: number];
    reach: number;
    colour: readonly [r: number, g: number, b: number];
    much: number;
    /** How much it fills the dark glass of a star at night with its colour (0 to 1: not at all if left out). */
    glass?: number;
}

export interface World {
    /** The 2D layers behind and in front of the star. */
    bc: CanvasRenderingContext2D;
    fc: CanvasRenderingContext2D;
    /** The stage in CSS pixels, and the height of the scene above the ground strip. */
    w: number;
    h: number;
    H0: number;
    /** Screen pixels per star pixel, and device pixels per CSS pixel. */
    s: number;
    dpr: number;
    /** Star pixels to the screen. */
    X: (x: number) => number;
    Y: (y: number) => number;
    /** And back. */
    starX: (x: number) => number;
    starY: (y: number) => number;
    /** Seconds since the scene began, and since the last frame. */
    t: number;
    dt: number;
    /** The scene's event playing now, if any. */
    readonly ev: { name: string; start: number; dur: number } | null;
    /** Sparks left behind things flying past. */
    readonly trail: TrailBit[];
    /** How much of the named event is on now (0 to 1, easing in and out), and how much of the scene is showing. */
    on: (name: string) => number;
    readonly pres: number;
    /** Set by the scene's hooks behind the star, each frame there is one: the light it throws on the star. */
    lamp: Lamp | null;
    /** The same, for a rainbow whose colours cross the star: its middle, radius and width there (star pixels), and how much of it
     * there is (0 to 1). */
    bow: { at: readonly [x: number, y: number]; r: number; wide: number; much: number } | null;
    /** The same, for small lights lying on the star, moving with its pieces: a picture of it, black but for the colour each throws
     * round it (always the same canvas), and how much of that there is (0 to 1). */
    glow: { canvas: HTMLCanvasElement; much: number } | null;
    /** The ground: an oval patch under the star, centred at (gx, gy) with radii grx, gry (its far edge is the horizon). */
    gx: number;
    gy: number;
    grx: number;
    gry: number;
    /** The height on the page of the ground at x, from its far edge (depth -1) to its near one (1). */
    groundAt: (x: number, depth: number) => number;
    /** A point on a piece of the star (k, in star pixels, lz above the paint), wherever that piece is now, in CSS pixels. */
    proj: (k: number, sx: number, sy: number, lz?: number) => [number, number];
    /** The piece of the star at a point (star pixels): its index, or -1 for none (undefined off the star's picture). */
    pieceAt: (x: number, y: number) => number | undefined;
    /** Whether there is paint at a point (star pixels), and how far down the paint starts at the top point. */
    painted: (x: number, y: number) => boolean;
    readonly topY: number;
    /** The star's picture, in star pixels, as it looks flat. */
    readonly starArt: HTMLCanvasElement;
    /** Turns and squashes what is drawn next at a point of a piece the way its glass has turned, and returns how much of it
     * shows (0 to 1). */
    onGlass: (g: CanvasRenderingContext2D, k: number) => number;
    /** Draws something that is on a piece (k, or -1 for none), less whatever of it nearer pieces hide, or the piece itself once
     * it has turned its back. (From the canvas's usual transform; it may be drawn inside a save and restore.) */
    onPiece: (g: CanvasRenderingContext2D, k: number, draw: () => void) => void;
    /** Each piece's middle, in star pixels. */
    readonly panes: readonly { cx: number; cy: number }[];
    /** The star's upward edges. */
    readonly caps: readonly Cap[];
    /** How the star is moving: its shudder after a blizzard (0 to 1), how fast it is tilting to one side, and how much of
     * a ripple through the paint is at a point (star pixels). */
    readonly shake: number;
    readonly tiltV: number;
    ringAt: (x: number, y: number) => number;
    /** The scene showing, and how much of the night has fallen (0 by day, to 1). */
    readonly scene: Scene;
    readonly night: number;
    /** The quality the engine is drawing at now: 0 (lowest) to 2. */
    readonly quality: number;
}
