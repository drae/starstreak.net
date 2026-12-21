// What a scene's hooks are given: the stage (canvases, sizes, where star pixels land) and the moment (time, event).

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
    /** The ground: an oval patch under the star, centred at (gx, gy) with radii grx, gry (its far edge is the horizon). */
    gx: number;
    gy: number;
    grx: number;
    gry: number;
    /** The height on the page of the ground at x, from its far edge (depth -1) to its near one (1). */
    groundAt: (x: number, depth: number) => number;
    /** A point on a piece of the star (k, in star pixels, lz above the paint), wherever that piece is now, in CSS pixels. */
    proj: (k: number, sx: number, sy: number, lz?: number) => [number, number];
    /** The quality the engine is drawing at now: 0 (lowest) to 2. */
    readonly quality: number;
}
