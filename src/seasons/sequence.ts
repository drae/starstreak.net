// The sequence: which scene is showing and how much of it, its events, and the star's own moves and rise. It only decides;
// the engine asks it each frame and draws what it says.
import { today } from '../lib/today.ts';
import { rand } from '../lib/util.ts';
import { SEQ } from './config.ts';
import { EVENTS, SCENES, lookFor } from './scenes/index.ts';
import { ALONE_ONLY, CALM, NO_SCENE, SCENE_ONLY, STAR_RUN } from './star/moves/index.ts';
import type { MoveName } from './star/moves/index.ts';
import { LOOP } from './star/pieces.ts';
import type { SceneEvent } from './types.ts';

/** Something playing: its name, when it started (seconds since its scene began) and how long it lasts. */
export interface Playing<Name extends string = string> {
    name: Name;
    start: number;
    dur: number;
}

/** What the mode asks for: a scene (or null, the star alone), whether it comes and goes or stays, whether it is one of a tour,
 * an event to play once it is up (or the star's rise), or whose events (or the star's moves) to run through, round and round. */
interface Want {
    look: string | null;
    cycle?: boolean;
    tour?: boolean;
    play?: string;
    run?: string;
}

interface Options {
    /** The scene laid out first, and whether it comes straight in rather than after a while of the star alone. */
    look: string;
    startIn: boolean;
    /** The star's moves, for how long each takes. */
    moves: Record<MoveName, { dur: number }>;
    /** Another scene is chosen, to come in next. */
    onLook(look: string): void;
    onEvent(): void;
    onEventEnd(): void;
}

const TOUR = Object.keys(SCENES);

export const makeSequence = ({ look: firstLook, startIn, moves, onLook, onEvent, onEventEnd }: Options) => {
    // The scene chosen, and the one laid out (null at first), with when that began (ms).
    let chosen = firstLook,
        look: string | null = null,
        since = 0;
    // How much of the scene shows (0: the star alone, 1: all of it), what it is doing, and when it has done so for long enough
    // (ms). It only fades out once its last round of events is over, at an event count of roundEnd (set when its time is up).
    let pres = 0,
        phase: 'alone' | 'in' | 'hold' | 'out' = 'alone',
        phaseEnd = performance.now() + (startIn ? 0 : SEQ.FIRST * 1000),
        roundEnd: number | null = null;
    // The last frame (ms).
    let last: number | null = null;
    // When something was last playing (ms), and whether the star, alone, has had its move.
    let quietAt = -1e9,
        aloneMoved = true;
    // The mode last seen; auto's scene (for the date it was when last chosen); how far through the tour it is.
    let mode: string | null = null,
        autoLook = lookFor(today()),
        tourAt = 0;
    // The event playing, when the next is due, how many the scene has played, and one asked for (or 'relief', the star's rise).
    let ev: Playing | null = null,
        nextEv = 0,
        evCount = 0,
        pending: string | null = null;
    // The scene is coming in, and hasn't yet played the event it opens with (if it has one).
    let opening = false;
    // The star's move playing, when the next is due, and the last one it chose; when its rise began (ms).
    let move: Playing<MoveName> | null = null,
        nextMove = 20,
        lastMove: MoveName | 'relief' | null = null,
        riseAt: number | null = null;
    // A move the visitor has asked for, not begun yet.
    let asked: MoveName | 'relief' | null = null;
    // A run of events or moves: how many moves it has played, and when its next is due.
    let runAt = 0,
        runNext = 0;
    // The shudder after a blizzard: when it starts.
    let shakeAt = -99;

    const secs = (now: number) => (now - since) / 1000;

    const want = (): Want => {
        const m = mode || 'auto';
        if (m === 'auto') return { look: autoLook, cycle: true };
        if (m === 'tour') return { look: TOUR[tourAt % TOUR.length], cycle: true, tour: true };
        const [kind, id, play] = m.split(':'),
            of = (scene: string) => (scene === 'star' ? null : scene);
        if (kind === 'ev') return { look: of(id), play };
        if (kind === 'run') return { look: of(id), run: id };
        return { look: of(m) };
    };

    /** The scene asked for is hushed now: it comes in, if it isn't, and stays, and nothing starts by itself (see types.ts). */
    const hushed = () => {
        const { look: id } = want();
        return id !== null && (SCENES[id].hush?.(today()) ?? false);
    };
    /** A move that needs the star alone is asked for, or playing. */
    const solo = () => NO_SCENE.includes(asked ?? move?.name ?? '');
    /** Something is playing on the star: an event, a move, the rise, or the shudder after a blizzard (pending or running). */
    const busy = (now: number) => ev !== null || move !== null || riseAt !== null || secs(now) < shakeAt + 1.9;

    // A new choice: fade out what's on show, then bring in what was asked for.
    const change = (to: string, now: number) => {
        const first = mode === null;
        mode = to;
        runAt = runNext = 0;
        // (Its first event is playing already: the second is next.)
        evCount = look && ev?.name === SCENES[look].events[0]?.id ? 1 : 0;
        aloneMoved = true;
        const W = want();
        // (In place of any chosen before that hasn't played yet.)
        pending = W.play ?? null;
        if (first) return;
        if (pres > 0) phase = W.look === look ? 'in' : 'out';
        else {
            phase = 'alone';
            phaseEnd = now;
        }
    };

    // How many times each of the seldom ones has come up (from anywhere in its round, so it isn't always the same wait).
    const turns = new Map<string, number>();
    /** Whether an event whose turn it is is left out this time. */
    const passes = ({ id, oneIn, skip }: SceneEvent) => {
        if (skip?.(today())) return true;
        if (!oneIn) return false;
        const n = turns.get(id) ?? Math.floor(rand(0, oneIn));
        turns.set(id, n + 1);
        return n % oneIn !== 0;
    };
    // chosen: the visitor asked for it.
    const startEvent = (t: number, chosen = false) => {
        const { events } = SCENES[look!];
        if (!chosen) for (let i = 1; i < events.length && passes(events[evCount % events.length]); i++) evCount++;
        const { id, dur, move: along } = events[evCount++ % events.length];
        ev = { name: id, start: t, dur };
        if (along) {
            riseAt = null;
            move = { name: along, start: t, dur: moves[along].dur };
        }
        onEvent();
        return ev;
    };
    const startMove = (name: MoveName | 'relief', now: number) => {
        // The relief rises on its own clock, not as a move.
        if (name === 'relief') riseAt = now;
        else move = { name, start: secs(now), dur: moves[name].dur };
    };
    // After a move or the rise, a rest.
    const rest = (t: number) => {
        nextMove = t + rand(22, 34);
        nextEv = Math.max(nextEv, t + 3);
    };

    return {
        /** The scene chosen (laid out by the engine when it isn't the one that is), and the one laid out. */
        get chosen() {
            return chosen;
        },
        get look() {
            return look;
        },
        get pres() {
            return pres;
        },
        /** Whether the scene is fully up, to stay a while; whether the star is alone; and whether nothing is playing on it either. */
        get holding() {
            return phase === 'hold';
        },
        get alone() {
            return phase === 'alone' && pres === 0;
        },
        still: (now: number) => phase === 'alone' && pres === 0 && !busy(now),
        get ev() {
            return ev;
        },
        get move() {
            return move;
        },
        get shakeAt() {
            return shakeAt;
        },
        /** Seconds since the scene was laid out. */
        secs,
        /** How far through its rise the star is (0 to 1), or null when it isn't rising. */
        rise: (now: number) => (riseAt === null ? null : (now - riseAt) / LOOP),

        /** First each frame: which scene shows, and how much of it. ready: whether the scene laid out can be drawn yet. */
        advance(now: number, newMode: string, ready: boolean) {
            if (busy(now)) quietAt = now;
            const settled = now - quietAt > SEQ.SETTLE * 1000;
            if (phase === 'alone' && (move || riseAt !== null)) aloneMoved = true;
            if (newMode !== mode) change(newMode, now);
            const W = want(),
                here = W.look === look && !solo();
            // (After a stall it carries on from where it was, rather than jumping.)
            const dt = Math.min(0.05, (now - (last ?? now)) / 1000);
            last = now;
            const fade = (way: 1 | -1, over: number) => {
                pres = Math.max(0, Math.min(1, pres + (way * dt) / over));
            };
            if (phase === 'alone') {
                pres = 0;
                if (solo()) phaseEnd = now;
                else if (!W.cycle || (settled && ((now >= phaseEnd && aloneMoved) || hushed()))) {
                    // The date's scene, checked as it's chosen: so a page left open moves on (to Midwinter at 2pm on the
                    // 21st, say) at the next change of scene, without a reload.
                    if ((mode || 'auto') === 'auto') W.look = autoLook = lookFor(today());
                    if (W.look) {
                        if (W.look !== chosen) onLook((chosen = W.look));
                        phase = 'in';
                        opening = true;
                    }
                }
            } else if (phase === 'in') {
                if (!W.look || solo()) phase = 'out';
                else if (!here) {
                    phase = 'alone';
                    phaseEnd = now;
                } else {
                    if (ready) fade(1, SEQ.FADE);
                    if (pres >= 1) {
                        phase = 'hold';
                        roundEnd = null;
                        phaseEnd = now + (W.tour ? SEQ.TOUR_HOLD : SEQ.HOLD) * 1000;
                        nextEv = Math.min(nextEv, secs(now) + 3);
                    }
                }
            } else if (phase === 'hold') {
                pres = 1;
                if (!here) phase = 'out';
                // (Not while anything is playing, the shake after a blizzard included: it waits for all to finish and settle.)
                // (After a hush it stays as long again.)
                else if (hushed()) {
                    roundEnd = null;
                    phaseEnd = now + (W.tour ? SEQ.TOUR_HOLD : SEQ.HOLD) * 1000;
                } else if (W.cycle && now >= phaseEnd) {
                    roundEnd ??= evCount + (W.tour ? 0 : SCENES[look!].events.length);
                    if (evCount >= roundEnd && settled) phase = 'out';
                }
            } else {
                const again = W.cycle && here;
                fade(-1, again ? SEQ.FADE : SEQ.CHANGE);
                if (pres <= 0) {
                    phase = 'alone';
                    // (A move that is one of the scene's events goes with it.)
                    if (move && (SCENE_ONLY as readonly string[]).includes(move.name)) ev = move = null;
                    if (W.tour) tourAt++;
                    phaseEnd = now + (again ? (W.tour ? SEQ.TOUR_ALONE : SEQ.ALONE) * 1000 : 0);
                    // Between showings (not touring) the star plays a move of its own soon after the scene has gone.
                    aloneMoved = !again || !!W.tour;
                    if (!aloneMoved) nextMove = secs(now) + SEQ.MOVE_IN;
                }
            }
        },

        /** The scene chosen is being laid out: it begins afresh. */
        begin(now: number) {
            look = chosen;
            since = now;
            ev = move = riseAt = null;
            nextEv = 3;
            nextMove = 18;
            evCount = 0;
            shakeAt = -99;
        },

        /** Plays a move (or the rise) as soon as the scene, or the star alone, is fully up: over any event, in place of any move
         * playing. It is the visitor's own choice, so any of them, on any scene. */
        ask(name: MoveName | 'relief') {
            asked = name;
        },

        /** Then, with the scene laid out: starts and ends its events, and the star's moves and rise. */
        play(now: number) {
            const t = secs(now),
                { run } = want(),
                free = () => !ev && !move && riseAt === null;
            if (asked && (phase === 'hold' || (phase === 'alone' && pres === 0))) {
                move = riseAt = null;
                startMove(asked, now);
                runNext = t + (asked === 'relief' ? LOOP / 1000 + 2 : moves[asked].dur + 4);
                asked = null;
            }
            if (opening && pres > 0 && !hushed()) {
                opening = false;
                const [first] = SCENES[look!].events;
                if (first?.opens && !asked && (!pending || pending === first.id)) {
                    pending = null;
                    evCount = 0;
                    runNext = t + startEvent(t).dur + 3;
                }
            }
            if (pending === 'relief') {
                pending = null;
                riseAt ??= now;
            }
            if (pending && phase === 'hold' && !ev) {
                // A chosen event (or, if it isn't one of this scene's, the next).
                const i = SCENES[look!].events.findIndex((e) => e.id === pending);
                if (i >= 0) evCount = i;
                pending = null;
                startEvent(t, true);
            }
            if (ev && t > ev.start + ev.dur) {
                // After a blizzard the star shudders, its pieces pull apart a little, and the snow falls off (see elements/snow.ts).
                if (EVENTS[ev.name].shakes) shakeAt = t + 0.8;
                onEventEnd();
                ev = null;
                nextEv = t + rand(...(SCENES[look!].gap ?? [13, 20]));
            }
            if (hushed()) {
                // (Nothing begins.)
            } else if (run) {
                if (free() && t >= runNext) {
                    if (run !== 'star' && phase === 'hold') runNext = t + startEvent(t, true).dur + 3;
                    else if (run === 'star' && pres === 0) {
                        const name = STAR_RUN[runAt++ % STAR_RUN.length];
                        startMove(name, now);
                        runNext = name === 'relief' ? t + LOOP / 1000 + 2 : t + moves[name].dur + 4;
                    }
                }
            } else {
                if (free() && t >= nextEv && phase === 'hold') startEvent(t);
                // (Moves only while the scene is fully up or fully gone, never during a fade.)
                if (
                    free() &&
                    t >= nextMove &&
                    t > shakeAt + 2 &&
                    (phase === 'hold' || (phase === 'alone' && pres === 0))
                ) {
                    const names = ([...Object.keys(moves), 'relief'] as (MoveName | 'relief')[]).filter(
                        (m) =>
                            m !== lastMove &&
                            !(SCENE_ONLY as readonly string[]).includes(m) &&
                            (pres === 0 || !ALONE_ONLY.includes(m)) &&
                            (!SCENES[chosen].calm || CALM.includes(m)),
                    );
                    lastMove = names[Math.floor(Math.random() * names.length)];
                    startMove(lastMove, now);
                }
            }
            // (A move stays a little after its end, to settle.)
            if (move && t > move.start + move.dur + 2.5) {
                move = null;
                rest(t);
            }
            if (riseAt !== null && now - riseAt >= LOOP) {
                riseAt = null;
                rest(t);
            }
        },
    };
};
