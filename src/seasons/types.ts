// What a scene is.
import type { Object3D } from 'three';
import type { MoveName } from './star/moves/index.ts';
import type { World } from './world.ts';

/** Something a scene plays now and then: its id, its name in the menu, and how long it lasts (seconds). */
export interface SceneEvent {
    id: string;
    label: string;
    dur: number;
    /** A move the star plays with it. */
    move?: MoveName;
    /** Set (on a scene's first event) if the scene comes in with it, each time. */
    opens?: boolean;
    /** Whether it is left out just now, the scene going on to its next (unless it is asked for from the menu). */
    skip?(d: Date): boolean;
    /** How seldom it comes round: one time in so many (each time, if left out; and whenever it is asked for from the menu). */
    oneIn?: number;
    /** When it ends the star shudders, its pieces pulling apart a little. */
    shakes?: boolean;
}

/** Stands something on the ground, at x (in star pixels). */
export type Stand = (
    obj: Object3D,
    x: number,
    how: {
        /** From the ground's far edge (-1) to its near one (1). */
        depth: number;
        /** How far down the page its foot is, in star pixels, where that isn't just where its depth puts it. */
        y?: number;
        /** The radius of its shadow on the ground, in CSS pixels (none if left out). */
        shadow?: number;
        /** How far off the ground it is, in star pixels. */
        lift?: number;
        /** How far forward (towards the camera) a depth of 1 puts it, in star pixels: 40 if left out. */
        zk?: number;
        /** Set if it stands behind the star. */
        behind?: boolean;
        /** Each frame, before it is drawn; dt is the time since the last. */
        step?(world: World, dt: number): void;
    },
) => void;

/** What the ground is: its colour, the blotches on it, and how much its grass sways (0: still); snow has none. */
export interface Turf {
    base: string;
    blobs: readonly string[];
    sway: number;
    snow?: boolean;
    /** The grass: how many blades, how long (from, to), their colours and width, and how many are in seed. */
    grass?: { n: number; len: readonly [number, number]; cols: readonly string[]; wd: number; seeds?: number };
}

export interface Scene {
    id: string;
    label: string;
    kind: 'season' | 'occasion';
    /** A tint over the paint (hue only): colour and strength. */
    tint?: readonly [string, number];
    /** Its sunlight on the star: where it comes from (star pixels) and how far it carries, its colour, and how much it catches the
     * edges that face it and warms the glass and paint near it (0 to 1). */
    sunlight?: {
        at: readonly [x: number, y: number];
        reach: number;
        colour: string;
        edges: number;
        warmth: number;
        /** How much it fills the dark glass of a star at night (0 to 1: not at all if left out). */
        glass?: number;
        /** How bright it is now (0 to 1), if it flickers. */
        flicker?(t: number): number;
    };
    /** Where the light on its 3D things comes from (left out: high on the left, before them). */
    keyFrom?: readonly [x: number, y: number, z: number];
    /** By day, the light on its 3D things (left out: a plain bright day's): the sky's colour and the ground's, how strong they are
     * together (fill, times), the key light's colour and strength (times), and how much of the studio they reflect (env, times). */
    dayLight?: { sky: string; ground: string; fill: number; key: string; strong: number; env: number };
    /** Set if its 3D things throw shadows on themselves and each other. (Drawn once, as it begins: for things that keep still.) */
    casts?: boolean;
    /** How much the light a scene throws on the star (see World.lamp) lights its 3D things too (0 to 1: not at all if left out). */
    lampLit?: number;
    /** Frost on the star's glass, growing in from its edges (0 to 1). */
    rime?: number;
    /** Set at night: a dark sky, the star glowing. */
    night?: boolean;
    /** Set for a quiet scene: left to itself the star only stirs (CALM: see star/moves/index.ts), during it and between showings. */
    calm?: boolean;
    /** Whether it is hushed at this time: it stays on show, and nothing starts of its own accord. */
    hush?(d: Date): boolean;
    /** Set if it draws its own stars at night, not the engine's scattered ones. */
    ownStars?: boolean;
    /** Its ground. */
    turf: Turf;
    /** The daytime sky's gradient, top to bottom: [stop, colour]. */
    daySky?: readonly (readonly [number, string])[];
    /** Which of its sky's stops (day or night) is at the horizon, the land's far edge (left out: they are of the page's height). */
    skyline?: number;
    /** Its events, played in turn, and how long it rests between them (seconds, from, to: 13 to 20 if left out). */
    events: readonly SceneEvent[];
    gap?: readonly [number, number];
    /** When it shows on the site, in a few words for the menu (shows, below, has the exact hours and what gives way to what), and a
     * description of it for screen readers. */
    when: string;
    alt: string;
    /** Whether it is this scene's day (scenes are asked in DATE_ORDER, and the first to say yes shows). */
    shows: (d: Date) => boolean;
    /** The night sky's gradient, top to bottom: [stop, colour]. */
    nightSky?: readonly (readonly [number, string])[];
    /** A colour multiplied into the star's glass at night (darker and cooler), so it sits in a dark sky. */
    nightShade?: string;
    /**
     * A colour all the snow is multiplied by at night (the ground, the drift, snow on the props and on the star), so it
     * sits in the night's shadow; without one, snow just greys a little. (With a nightLight too, the props take that light
     * instead.)
     */
    snowShade?: string;
    /** At night, the falling snow: smaller (size, times), dimmer (alpha, times) and tinted (multiplied), so stars show. */
    flakes?: { size: number; alpha: number; tint: string };
    /**
     * At night, the light on the props (the tree, the drift, the snowman…): the hemisphere's sky and ground colours, the
     * key light's colour, how much of the studio reflections (env, times) they keep, and how much of the usual dimming at
     * night they get (dim, times: all of it if left out).
     */
    nightLight?: { sky: string; ground: string; key: string; env: number; dim?: number };
    /** At night, the strength (times) of the light behind the star that shows as its pieces part. */
    glowAtNight?: number;

    // Hooks, each called at its place in the engine's frame (so what is drawn keeps its order):
    /**
     * Once, as the engine starts (before any event, trail or ground exists: don't touch world.ev, world.trail,
     * world.gx and the rest of the ground, or world.groundAt here).
     */
    init?(world: World): void;
    /** Each time the scene begins, before reset: the 3D things that stand on its ground. */
    props?(world: World, stand: Stand): void;
    /** All of those not behind the star go over it whole, however far back they reach (a flag's loose end, say). */
    propsOver?: boolean;
    /** Each time the scene begins. */
    reset?(world: World): void;
    /** As one of its events starts (world.ev; go by its start, as world.t may still be the last frame's). */
    onEvent?(world: World): void;
    /** As one of its events ends (world.ev still set). */
    onEventEnd?(world: World): void;
    /** The sun, in the daytime sky, fading in and out with it. */
    sun?(world: World): void;
    /** Behind the star, over the sky. */
    sky?(world: World): void;
    /** What is still in its sky (no movement, no fading), over the gradient and under everything else: painted once and kept
     * (see backdrop.ts). Only for scenes with ownStars, which it would otherwise go under. */
    stillSky?(c: CanvasRenderingContext2D, world: World): void;
    /** Behind the star, over the ground: things in the air, or flying past for its events. */
    behindEvents?(world: World): void;
    /** Behind the star, just after the ground is drawn: light on the ground. */
    afterGround?(world: World): void;
    /** In front of the star, first of all: things lying on it or wound round it. */
    onStar?(world: World): void;
    /** In front of the star: things standing on the ground. */
    ground?(world: World): void;
    /** In front of the star, over what stands on the ground: frost, haze, light thrown onto the snow. */
    front?(world: World): void;
    /** In front of everything: things flying about. */
    particles?(world: World): void;
}
