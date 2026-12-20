// What a scene is.
import type { World } from './world.ts';

/** Something a scene plays now and then: its id, its name in the menu, and how long it lasts (seconds). */
export interface SceneEvent {
    id: string;
    label: string;
    dur: number;
}

/** A flower opening on the star: [kind, petals, middle or deeper shade]. */
export type Bloom = readonly [kind: string, petals: string, middle: string];

export interface Scene {
    id: string;
    label: string;
    kind: 'season' | 'occasion';
    /** A tint over the paint (hue only): colour and strength. */
    tint?: readonly [string, number];
    /** Set at night: a dark sky, the star glowing. */
    night?: boolean;
    /** Its events, played in turn. */
    events: readonly SceneEvent[];
    /** When it shows on the site, in words, and a description of it for screen readers. */
    when: string;
    alt: string;
    /** Whether it is this scene's day (scenes are asked in DATE_ORDER, and the first to say yes shows). */
    shows: (d: Date) => boolean;
    /** The flowers that open on the star. */
    blooms?: readonly Bloom[];
    /** Firework colours, as 'r,g,b'. */
    fireworks?: readonly string[];
    /** The night sky's gradient, top to bottom: [stop, colour]. */
    nightSky?: readonly (readonly [number, string])[];

    // Hooks, each called at its place in the engine's frame (so what is drawn keeps its order):
    /** Once, as the engine starts (before any event or trail exists: don't touch world.ev or world.trail here). */
    init?(world: World): void;
    /** Each time the scene begins. */
    reset?(world: World): void;
    /** Behind the star, over the sky. */
    sky?(world: World): void;
    /** Behind the star: things flying past for its events. */
    behindEvents?(world: World): void;
    /** In front of the star: things standing on the ground. */
    ground?(world: World): void;
    /** In front of everything: things flying about. */
    particles?(world: World): void;
}
