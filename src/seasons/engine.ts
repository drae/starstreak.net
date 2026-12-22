// The seasonal star: the relief star in three.js with 2D layers behind and in front, and a scene for the date that
// fades in and out. The scenes are in ./scenes/ (one file each), what they're made of (snow, fireworks, the sleigh…) in
// ./elements/, the star's pieces and moves in ./star/, what plays when in sequence.ts, settings in config.ts.
import { today } from '../lib/today.ts';
import {
    Color,
    DirectionalLight,
    Group,
    HemisphereLight,
    PMREMGenerator,
    PerspectiveCamera,
    SRGBColorSpace,
    Scene as Stage,
    Vector3,
    WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { envelope } from '../lib/util.ts';
import { SPLASH } from './config.ts';
import { drawGrass, drawGround, layGround } from './elements/ground.ts';
import { makeSkies } from './elements/skies.ts';
import { drawTrail } from './elements/trail.ts';
import { SCENES, lookFor } from './scenes/index.ts';
import { makeSequence } from './sequence.ts';
import { makeStanding } from './standing.ts';
import { makeCaps } from './star/caps.ts';
import { makeCovers } from './star/covers.ts';
import { makeFrost } from './star/frost.ts';
import { makeMoves } from './star/moves/index.ts';
import type { MoveName } from './star/moves/index.ts';
import { makePanes, tintPanes } from './star/panes.ts';
import { readPicture } from './star/picture.ts';
import { SH, SW } from './star/pieces.ts';
import { makePoser } from './star/pose.ts';
import { makeStickers } from './star/stickers.ts';
import { makeUniforms } from './star/uniforms.ts';
import type { Lamp, World } from './world.ts';

/** What is showing: the scene, and the mode (what the menu asks for: see want in sequence.ts). */
export interface State {
    look: string;
    mode: string;
}
export interface Options {
    mode?: string;
    /** Whether the scene comes straight in, rather than after a while of the star alone. */
    startIn?: boolean;
    /** 2 is the full thing. 1 (phones, slow machines): 30 fps, lower resolution, shadows and frost redrawn every third frame.
     * 0: also no shadows, frost blur or antialiasing. */
    quality?: number;
    onState?: (state: State) => void;
    /** The first frame is drawn. */
    onReady?: () => void;
    /** Frames were slow, so it has dropped to this quality. Without it, the quality stays as set. */
    onSlow?: (quality: number, medianFrameMs: number) => void;
}

// The stage is this much taller than the scene above it (CSS pixels): a strip for the ground under the star.
const GROUND = 100;
// How far below the middle the star sits (CSS pixels), and the camera's field of view (degrees).
const DROP = 18,
    FOV = 35;

/** Screen pixels per star pixel, on a stage this size. */
const starScale = (w: number, h: number) => Math.min((w * 0.66) / SW, ((h - GROUND) * 0.68) / SH);

/** A soft shadow on the ground under something standing on it. */
const footShadow = (g: CanvasRenderingContext2D, x: number, y: number, rx: number) => {
    g.save();
    g.translate(x, y);
    g.scale(1, 0.28);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    rg.addColorStop(0, 'rgba(40,55,75,0.26)');
    rg.addColorStop(1, 'rgba(40,55,75,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
};

/** Tells whether frames have been slow: the median time between the last 60 (ms) if it is over limit, else null. */
const makeSlowCheck = () => {
    let gaps: number[] = [];
    return (gap: number, limit: number) => {
        gaps.push(gap);
        if (gaps.length > 60) gaps.shift();
        if (gaps.length < 60) return null;
        const median = gaps.slice().sort((a, b) => a - b)[30];
        if (median <= limit) return null;
        gaps = [];
        return median;
    };
};

export class Seasons {
    state: State;
    private options: Options;
    private retry?: ReturnType<typeof setTimeout>;
    private raf = 0;
    private asked: MoveName | 'relief' | null = null;
    private renderer?: WebGLRenderer;

    constructor(options: Options = {}) {
        this.options = options;
        this.state = { look: lookFor(today()), mode: options.mode ?? 'auto' };
    }

    setState(o: Partial<State>) {
        Object.assign(this.state, o);
        this.options.onState?.(this.state);
    }

    /** Plays one of the star's moves (or its rise) on the scene showing. */
    play(name: MoveName | 'relief') {
        this.asked = name;
    }

    /** Starts it, on three canvases one over another: behind the star, the star, and in front of it. */
    mount(back: HTMLCanvasElement, gl: HTMLCanvasElement, front: HTMLCanvasElement) {
        const img = new Image();
        img.onload = () => this.start(img, back, gl, front);
        img.src = SPLASH;
    }

    destroy() {
        clearTimeout(this.retry);
        cancelAnimationFrame(this.raf);
        this.renderer?.dispose();
    }

    private start(img: HTMLImageElement, back: HTMLCanvasElement, gl: HTMLCanvasElement, front: HTMLCanvasElement) {
        // (Not laid out yet.)
        if (!front.clientWidth) {
            this.retry = setTimeout(() => this.start(img, back, gl, front), 100);
            return;
        }
        const { startIn = false, onReady, onSlow } = this.options;
        // The scene is laid out at its base scale, a star pixel half a screen pixel, and the whole picture enlarged (or
        // shrunk) by k to the screen: snow, bulbs and the rest keep their size against the star.
        let k = 1;
        for (let i = 0; i < 6; i++) k *= starScale(front.clientWidth / k, front.clientHeight / k) / 0.5;
        // (The quality can drop while running, see the slow check in the loop: only resolution and antialiasing stay as first set.)
        let quality = this.options.quality ?? 2;
        // Resolution: at most 1.5 device pixels a pixel and 4 million a layer (the star's art is 794 px across, so more adds
        // GPU load and no detail).
        const dpr =
            k *
            Math.min(
                window.devicePixelRatio || 1,
                [1, 1.25, 1.5][quality],
                Math.sqrt(4e6 / (front.clientWidth * front.clientHeight)),
            );
        const w = front.clientWidth / k,
            h = front.clientHeight / k,
            H0 = h - GROUND;
        [back, front].forEach((c) => {
            c.width = w * dpr;
            c.height = h * dpr;
        });
        const bc = back.getContext('2d')!,
            fc = front.getContext('2d')!;

        // Star coordinates to the screen when flat: the camera is set so 1 star pixel is s screen pixels, a little low. It
        // frames a taller view centred on the scene, and the canvas shows its lower part.
        const s = starScale(w, h),
            HV = h + GROUND;
        const X = (x: number) => w / 2 + (x - 397) * s,
            Y = (y: number) => H0 / 2 + (y - 378) * s + DROP;
        const renderer = new WebGLRenderer({ canvas: gl, antialias: quality > 0, alpha: true });
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        renderer.shadowMap.enabled = quality > 0;
        // (The loop says when the shadows are redrawn.)
        renderer.shadowMap.autoUpdate = false;
        renderer.autoClear = false;
        this.renderer = renderer;
        const camera = new PerspectiveCamera(FOV, w / HV, 10, 8000);
        camera.setViewOffset(w, HV, 0, GROUND, w, h);
        camera.position.set(0, DROP / s, HV / (2 * s * Math.tan((FOV * Math.PI) / 360)));

        // The star's relief: lit only while raised, flat it shows its own colour unlit.
        const stage = new Stage(),
            env = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
        stage.environment = env;
        const hemi = new HemisphereLight(0xffffff, 0xcfe4f7, 0.35),
            key = new DirectionalLight(0xfff4e6, 1.9),
            rim = new DirectionalLight(0x9fd3ff, 0.7);
        rim.position.set(700, -300, 300);
        // (Its bias, against shadows striping the sheets as they part, is pose.ts's.)
        key.castShadow = true;
        key.shadow.mapSize.setScalar(quality === 2 ? 2048 : 1024);
        const lit = key.shadow.camera;
        lit.left = lit.bottom = -700;
        lit.right = lit.top = 700;
        lit.near = 100;
        lit.far = 4000;
        const U = makeUniforms(),
            picture = readPicture(img),
            root = new Group(),
            panes = makePanes(picture, U);
        root.add(...panes.map((p) => p.mesh));
        stage.add(hemi, key, key.target, rim, root);
        const moves = makeMoves(panes, picture, U, root),
            setPose = makePoser({ panes, root, scene: stage, hemi, key, rim, U, moves });
        let pose: Pick<ReturnType<typeof setPose>, 'tiltV' | 'ringAt'> = { tiltV: 0, ringAt: () => 0 },
            shake = 0;

        // The whole star's paint as the visitor sees it, in star coordinates, for raindrops to refract.
        const starArt = document.createElement('canvas');
        starArt.width = SW;
        starArt.height = SH;
        const art = starArt.getContext('2d')!;

        const at = new Vector3();
        const proj: World['proj'] = (piece, sx, sy, lz = 22) => {
            const m = panes[piece];
            at.set(sx - m.cx, m.cy - sy, lz)
                .applyMatrix4(m.mesh.matrixWorld)
                .project(camera);
            return [(at.x + 1) * 0.5 * w, (1 - at.y) * 0.5 * h];
        };
        const { update: turnStickers, onGlass } = makeStickers(panes, proj),
            { update: moveCovers, onPiece } = makeCovers(panes, camera, w, h);

        const gx = X(397),
            gy = Y(866),
            grx = Math.min(w * 0.47, 310),
            gry = 62;
        // What each scene's hooks see: the stage, and the moment, kept up to date each frame.
        const world: World = {
            bc,
            fc,
            w,
            h,
            H0,
            s,
            dpr,
            X,
            Y,
            starX: (x) => (x - w / 2) / s + 397,
            starY: (y) => (y - H0 / 2 - DROP) / s + 378,
            t: 0,
            dt: 0,
            get ev() {
                return seq.ev;
            },
            trail: [],
            on: () => 0,
            lamp: null,
            glow: null,
            bow: null,
            get pres() {
                return seq.pres;
            },
            gx,
            gy,
            grx,
            gry,
            groundAt: (x, depth) => gy + depth * gry * Math.sqrt(Math.max(0, 1 - ((x - gx) / grx) ** 2)),
            proj,
            pieceAt: picture.pieceAt,
            painted: picture.painted,
            topY: picture.topY,
            starArt,
            onGlass,
            onPiece,
            panes,
            caps: makeCaps(picture.painted),
            get shake() {
                return shake;
            },
            get tiltV() {
                return pose.tiltV;
            },
            ringAt: (x, y) => pose.ringAt(x, y),
            // (Only once a scene is laid out, as the hooks are.)
            get scene() {
                return SCENES[seq.look!];
            },
            get night() {
                return skies.night;
            },
            get quality() {
                return quality;
            },
        };
        const standing = makeStanding(world, renderer, camera, env, (x, y) => [
            (x - w / 2) / s,
            -(y - H0 / 2 - DROP) / s,
        ]);
        const drawFrost = makeFrost(world, U);
        Object.values(SCENES).forEach((sc) => sc.init?.(world));
        const seq = makeSequence({
            look: this.state.look,
            startIn,
            moves,
            onLook: (look) => this.setState({ look }),
            onEvent: () => world.scene.onEvent?.(world),
            onEventEnd: () => world.scene.onEventEnd?.(world),
        });
        const skies = makeSkies(world);

        // Tints the star for as much of the scene as is showing.
        const tint = () => {
            const { tint: paint, night, nightShade } = world.scene,
                { pres } = seq;
            tintPanes(panes, paint ? [paint[0], paint[1] * pres] : null, night ? pres : 0, nightShade);
        };
        // How much of the scene was showing when the star was last tinted for it (-1: not yet).
        let tintedAt = -1;

        // Lays out the scene chosen.
        const layOut = (now: number) => {
            seq.begin(now);
            tint();
            art.clearRect(0, 0, SW, SH);
            panes.forEach((m) => art.drawImage(m.art, m.x0, m.y0));
            world.trail.length = 0;
            const { sunlight } = world.scene;
            if (sunlight) {
                U.uSunAt.value.set(...sunlight.at, sunlight.reach);
                // (As it is on the screen: it is mixed in after the colours are.)
                const { r, g, b } = new Color(sunlight.colour).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
                U.uSunCol.value.set(r, g, b);
            }
            layGround(world);
            standing.build(world.scene);
            world.scene.reset?.(world);
            standing.prepare();
            tintedAt = -1;
        };

        // Shows as much of the scene as there should be: the 2D layers by their opacity, the 3D things by their materials, the
        // star's tint by degrees.
        const show = () => {
            const { pres } = seq,
                opacity = String(Math.round(pres * 1000) / 1000);
            if (back.style.opacity !== opacity) back.style.opacity = front.style.opacity = opacity;
            standing.fade(pres);
            // Re-tint only looks that tint the star or have night glass, in fewer steps below full quality: each re-tint
            // redraws and re-uploads every piece's textures.
            if (!seq.look || !(world.scene.tint || world.scene.night)) return;
            const step = quality === 2 ? 0.08 : 0.24;
            if (tintedAt < 0 || Math.abs(pres - tintedAt) > step || (pres !== tintedAt && (pres === 0 || pres === 1))) {
                tint();
                tintedAt = pres;
            }
        };

        const tooSlow = makeSlowCheck();
        let frame = 0,
            last = performance.now(),
            lastDraw = 0,
            idleDrawn = false,
            ready = false;
        const draw = (now: number) => {
            // Below full quality, 30 frames a second (on a 60 or 120 Hz screen, every second or fourth refresh).
            if (quality < 2 && now - lastDraw < 31) return;
            const gap = now - lastDraw;
            lastDraw = now;
            frame++;
            seq.advance(now, this.state.mode, standing.ready);
            show();
            if (seq.look !== seq.chosen) layOut(now);
            const dt = Math.min(0.05, (now - last) / 1000),
                t = seq.secs(now);
            last = now;
            world.t = t;
            world.dt = dt;
            if (this.asked) seq.ask(this.asked);
            this.asked = null;
            seq.play(now);
            const { ev, move } = seq,
                rise = seq.rise(now),
                { scene } = world;
            // The splatter's data, fetched once the page has settled, before the still star stops drawing.
            if (t > 3 && !move) {
                moves.splat.load();
                moves.pool.load();
                moves.lantern.load();
            }
            // The star alone and still: the scene's layers are hidden and the star doesn't move, so draw nothing.
            const idle = seq.still(now);
            if (idle && idleDrawn) return;
            idleDrawn = idle;
            // Too slow? Once a scene is up, if the median time between frames is well over the target (60 fps at quality 2, 30
            // below), drop a level, in place: no restart, nothing visible but a calmer frame rate. The site is told (onSlow)
            // so a later restart, for a new size, starts there.
            if (onSlow && quality > 0 && seq.holding && t > 3) {
                const median = tooSlow(gap, quality === 2 ? 22 : 45);
                if (median !== null) {
                    quality--;
                    onSlow(quality, median);
                }
            }
            const e = ev ? envelope((t - ev.start) / ev.dur, 0.2, 0.3) : 0;
            world.on = (name) => (seq.ev?.name === name ? e : 0);

            // The star: how it stands now.
            shake = envelope((t - seq.shakeAt) / 1.8, 0.2, 0.45);
            const { breath } = (pose = setPose({
                t,
                ms: t * 1000,
                dt,
                rise,
                move,
                pres: seq.pres,
                shake,
                gust: world.on('gust'),
            }));

            // With the star alone the scene's layers are hidden, so they aren't drawn (but for the first frame, which readies them).
            const hidden = seq.alone && ready;
            world.lamp = null;
            world.glow = null;
            world.bow = null;
            if (!hidden) {
                // ---- Behind the star.
                bc.setTransform(dpr, 0, 0, dpr, 0, 0);
                skies.draw(world);
                scene.sky?.(world);
                // The ground, and the grass at the back of it.
                drawGround(world);
                standing.things.forEach((p) => {
                    if (p.shadow) footShadow(bc, p.sx + p.shadow * 0.15, p.sy + 1, p.shadow);
                });
                scene.afterGround?.(world);
                drawGrass(world, false);
                scene.behindEvents?.(world);
                drawTrail(world);
                if (breath > 0.01) {
                    // A soft light behind the star, showing through the gaps as the pieces part.
                    // (Dimmer at night where the scene asks: its glowAtNight.)
                    const [cx, cy] = proj(0, 397, 400, 0),
                        R = 330 * s,
                        a = breath * (1 - (1 - (scene.glowAtNight ?? 1)) * world.night);
                    const lg = bc.createRadialGradient(cx, cy, 0, cx, cy, R);
                    lg.addColorStop(0, `rgba(255,250,235,${0.75 * a})`);
                    lg.addColorStop(0.6, `rgba(255,245,225,${0.35 * a})`);
                    lg.addColorStop(1, 'rgba(255,245,225,0)');
                    bc.fillStyle = lg;
                    bc.fillRect(cx - R, cy - R, R * 2, R * 2);
                }
                standing.drawBehind();
                if (seq.pres > 0) drawFrost(quality === 2 || frame % 3 === 0);
            }

            // (As its scene fades in it comes after it: over a sky half there as well, the glass would go dark before the sky.)
            U.uFrosted.value = hidden ? 0 : seq.pres ** 2;
            const sunny = U.uFrosted.value * (scene.sunlight?.flicker?.(t) ?? 1);
            U.uSunny.value.set(scene.sunlight?.edges ?? 0, scene.sunlight?.warmth ?? 0).multiplyScalar(sunny);
            U.uSunGlass.value = (scene.sunlight?.glass ?? 0) * sunny;
            const lamp = world.lamp as Lamp | null,
                bow = world.bow as World['bow'],
                glow = world.glow as World['glow'];
            U.uBowA.value = (bow?.much ?? 0) * U.uFrosted.value;
            if (bow) U.uBow.value.set(...bow.at, bow.r, bow.wide);
            U.uLamp.value = (lamp?.much ?? 0) * U.uFrosted.value;
            if (lamp) {
                U.uLampAt.value.set(...lamp.at, lamp.reach);
                U.uLampCol.value.set(...lamp.colour);
                U.uLampGlass.value = lamp.glass ?? 0;
            }
            U.uGlowA.value = (glow?.much ?? 0) * U.uFrosted.value;
            if (glow) {
                const tx = U.uGlow.value;
                if (tx.image !== glow.canvas) {
                    // (Another size: its place on the GPU has to be made anew.)
                    tx.dispose();
                    tx.image = glow.canvas;
                }
                tx.needsUpdate = true;
            }
            U.uRime.value = (scene.rime ?? 0) * U.uFrosted.value;

            // ---- The star, and the things standing on the ground.
            // Its shadows, while there is the light to cast them (and at first, so their shaders are built then): below full
            // quality only every few frames, or every frame while the star moves.
            const often = quality === 2 || frame % (quality === 1 ? 3 : 6) === 0 || rise !== null || move !== null;
            renderer.shadowMap.needsUpdate = !ready || (key.intensity > 0 && often);
            renderer.clear();
            renderer.render(stage, camera);
            turnStickers();
            moveCovers();
            if (!hidden) {
                standing.draw();

                // ---- In front of the star.
                fc.setTransform(dpr, 0, 0, dpr, 0, 0);
                fc.clearRect(0, 0, w, h);
                scene.onStar?.(world);
                scene.ground?.(world);
                scene.front?.(world);
                // Grass at the front of the patch goes over whatever stands in it.
                drawGrass(world, true);
                scene.particles?.(world);
            }

            if (!ready) {
                ready = true;
                onReady?.();
            }
        };
        const loop = (now: number) => {
            draw(now);
            this.raf = requestAnimationFrame(loop);
        };
        this.raf = requestAnimationFrame(loop);
    }
}

export { SCENES, EVENTS, YEAR_ORDER, lookFor, runLabel } from './scenes/index.ts';
