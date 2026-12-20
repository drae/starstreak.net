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
}
