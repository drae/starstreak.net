// The seasonal star: the relief star in three.js with 2D layers behind and in front, and a scene for the date that
// fades in and out. The scenes are in ./scenes/ (one file each), what they're made of (snow, fireworks, the sleigh…) in
// ./elements/, the star's pieces in ./star/, settings in config.ts.
import {
    WebGLRenderer,
    Scene,
    PerspectiveCamera,
    Group,
    DirectionalLight,
    Color,
    Vector3,
    Quaternion,
    PMREMGenerator,
    HemisphereLight,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const THREE = {
    WebGLRenderer,
    Scene,
    PerspectiveCamera,
    Group,
    DirectionalLight,
    Color,
    Vector3,
    Quaternion,
    PMREMGenerator,
    HemisphereLight,
    RoomEnvironment,
};
import { SPLASH, NIGHT_SKY, SEQ } from './config.ts';
import { makeCaps } from './star/caps.ts';
import { ALONE_ONLY, STAR_RUN, makeMoves } from './star/moves/index.ts';
import { makePanes, tintPanes } from './star/panes.ts';
import { readPicture } from './star/picture.ts';
import { LOOP, PIECES, SH, SW } from './star/pieces.ts';
import { makePoser } from './star/pose.ts';
import { makeUniforms } from './star/uniforms.ts';
import { SCENES as LOOKS, EVENTS, lookFor } from './scenes/index.ts';
import { layBackdrop, paintSky } from './elements/backdrop.ts';
import { drawGrass, drawGround, layGround } from './elements/ground.ts';
import { rand, clamp01, smooth, envelope } from '../lib/util.ts';

export class Seasons {
    /** @param {{ mode?: string, startIn?: boolean, quality?: number, onState?: (state: { look: string, mode: string }) => void, onReady?: () => void, onSlow?: (quality: number, medianFrameMs: number) => void }} [options] */
    constructor({ mode = 'auto', startIn = false, quality = 2, onState, onReady, onSlow } = {}) {
        this.state = { look: lookFor(new Date()), mode };
        this.startIn = startIn;
        this.fit = true;
        this.quality = quality;
        this.onSlow = onSlow;
        this.onState = onState;
        this.onReady = onReady;
        this.cmd = { raise: false, play: false };
    }

    setState(o) {
        Object.assign(this.state, o);
        if (this.onState) this.onState(this.state);
    }

    mount(back, gl, front) {
        this.back = back;
        this.gl = gl;
        this.front = front;
        const img = new Image();
        img.onload = () => {
            this.img = img;
            this.start();
        };
        img.src = SPLASH;
    }

    destroy() {
        clearTimeout(this.retry);
        cancelAnimationFrame(this.raf);
        if (this.renderer) this.renderer.dispose();
    }

    start() {
        const T = THREE;
        const { back, gl, front } = this;
        if (!T || !back || !gl || !front || !front.clientWidth) {
            this.retry = setTimeout(() => this.start(), 100);
            return;
        }
        // With fit (the site), the scene is laid out at its base scale, a star pixel half a screen pixel, and the whole
        // picture enlarged (or shrunk) by k to the screen: snow, bulbs and the rest keep their size against the star.
        let k = 1;
        if (this.fit) {
            const sFor = (W, H) => Math.min((W * 0.66) / SW, ((H - 100) * 0.68) / SH);
            for (let i = 0; i < 6; i++) k *= sFor(front.clientWidth / k, front.clientHeight / k) / 0.5;
        }
        // Resolution: on the site at most 1.5 device pixels a pixel and 4 million a layer (the star's art is 794 px across, so
        // more adds GPU load and no detail).
        // Quality 2 is the full thing. 1 (phones, slow machines): 30 fps, lower resolution, shadows and frost redrawn every
        // third frame. 0: also no shadows, frost blur or antialiasing. The site chooses, and steps down on onSlow.
        // (Q can drop while running, see the slow check in the loop: only resolution and antialiasing stay as first set.)
        let Q = this.quality ?? 2;
        let dpr = Math.min(window.devicePixelRatio || 1, this.fit ? [1, 1.25, 1.5][Q] : 2);
        if (this.fit) dpr = Math.min(dpr, Math.sqrt(4e6 / (front.clientWidth * front.clientHeight)));
        dpr *= k;
        // The stage is 100px taller than the scene above it: that strip is for the ground under the star.
        const w = front.clientWidth / k,
            h = front.clientHeight / k,
            GROUND = 100,
            H0 = h - GROUND;
        [back, front].forEach((c) => {
            c.width = w * dpr;
            c.height = h * dpr;
        });
        const bc = back.getContext('2d'),
            fc = front.getContext('2d');

        // Star coordinates to the screen when flat: the camera is set so 1 star pixel is s screen pixels, a little low.
        const s = Math.min((w * 0.66) / SW, (H0 * 0.68) / SH),
            drop = 18,
            FOV = 35;
        // The camera frames a taller view centred on the scene, and the canvas shows its lower part.
        const HV = h + GROUND,
            D = HV / (2 * s * Math.tan((FOV * Math.PI) / 360));
        const X = (x) => w / 2 + (x - 397) * s,
            Y = (y) => H0 / 2 + (y - 378) * s + drop;
        // What each scene's hooks see (see world.ts): the stage, and the moment, kept up to date each frame.
        const world = {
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
            starY: (y) => (y - H0 / 2 - drop) / s + 378,
            t: 0,
            dt: 0,
            get ev() {
                return ev;
            },
            get trail() {
                return trail;
            },
            on: () => 0,
            get pres() {
                return pres;
            },
            get gx() {
                return gx;
            },
            get gy() {
                return gy;
            },
            get grx() {
                return grx;
            },
            get gry() {
                return gry;
            },
            proj: (k, sx, sy, lz) => proj(k, sx, sy, lz),
            groundAt: (x, depth) => groundAt(x, depth),
            get scene() {
                return LOOKS[look];
            },
            get night() {
                return night;
            },
            get shake() {
                return shake;
            },
            get tiltV() {
                return pose.tiltV;
            },
            ringAt: (x, y) => pose.ringAt(x, y),
            pieceAt: (x, y) => pieceAt(x, y),
            painted: (x, y) => painted(x, y),
            get topY() {
                return topY;
            },
            get starArt() {
                return starArt;
            },
            onGlass: (g, k) => onGlass(g, k),
            get caps() {
                return caps;
            },
            get panes() {
                return meshes;
            },
            get quality() {
                return Q;
            },
        };

        const renderer = new T.WebGLRenderer({ canvas: gl, antialias: Q > 0, alpha: true });
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        renderer.shadowMap.enabled = Q > 0;
        // Below full quality the shadow map is redrawn every few frames, or every frame while the star moves.
        renderer.shadowMap.autoUpdate = Q === 2;
        renderer.autoClear = false;
        this.renderer = renderer;
        const camera = new T.PerspectiveCamera(FOV, w / HV, 10, 8000);
        camera.setViewOffset(w, HV, 0, GROUND, w, h);
        camera.position.set(0, drop / s, D);

        // The relief, as on the Relief board: lit only while raised, flat it shows its own colour unlit.
        const scene = new T.Scene();
        const pmrem = new T.PMREMGenerator(renderer);
        const env = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
        scene.environment = env;
        const hemi = new T.HemisphereLight(0xffffff, 0xcfe4f7, 0.35);
        scene.add(hemi);
        const key = new T.DirectionalLight(0xfff4e6, 1.9);
        key.castShadow = true;
        key.shadow.mapSize.set(Q === 2 ? 2048 : 1024, Q === 2 ? 2048 : 1024);
        key.shadow.camera.left = key.shadow.camera.bottom = -700;
        key.shadow.camera.right = key.shadow.camera.top = 700;
        key.shadow.camera.near = 100;
        key.shadow.camera.far = 4000;
        key.shadow.bias = -0.0004;
        // Each sheet is flat and casts onto its own surface: push the test off it so it doesn't stripe as the sheets part.
        key.shadow.normalBias = 1.6;
        key.shadow.normalBias = 1.5;
        scene.add(key);
        scene.add(key.target);
        const rim = new T.DirectionalLight(0x9fd3ff, 0.7);
        rim.position.set(700, -300, 300);
        scene.add(rim);

        const U = makeUniforms(),
            picture = readPicture(this.img),
            { painted, pieceAt, topY } = picture;
        const root = new T.Group();
        scene.add(root);
        const meshes = makePanes(picture, U);
        meshes.forEach((m) => root.add(m.mesh));
        const moves = makeMoves(meshes, picture, U, root),
            setPose = makePoser({ panes: meshes, root, scene, hemi, key, rim, U, moves });
        // The whole star's paint as the visitor sees it, in star coordinates, for raindrops to refract.
        const starArt = document.createElement('canvas');
        starArt.width = SW;
        starArt.height = SH;
        const sag = starArt.getContext('2d');
        const paintStarArt = () => {
            sag.clearRect(0, 0, SW, SH);
            meshes.forEach((m) => sag.drawImage(m.art, m.x0, m.y0));
        };

        // A point on a piece, wherever that piece is now, in screen pixels. lz is height above the paint.
        const v3 = new T.Vector3();
        const proj = (k, sx, sy, lz = 22) => {
            const m = meshes[k];
            v3.set(sx - m.cx, m.cy - sy, lz)
                .applyMatrix4(m.mesh.matrixWorld)
                .project(camera);
            return [(v3.x + 1) * 0.5 * w, (1 - v3.y) * 0.5 * h];
        };

        // ---- Things on the ground, in 3D: their own scene and light, drawn last over the relief.
        const propScene = new T.Scene();
        propScene.environment = env;
        propScene.environmentIntensity = 0.3;
        const propHemi = new T.HemisphereLight(0xeef4fb, 0x7088b2, 0.7);
        const propKey = new T.DirectionalLight(0xfff4e6, 1.7);
        propKey.position.set(-900, 520, 700);
        propScene.add(propHemi, propKey);
        const propRoot = new T.Group();
        propScene.add(propRoot);
        // A screen point on the ground to the world (star pixels, origin at the star's middle, z = 0).
        const toWorld = (sx, sy) => [(sx - w / 2) / s, -(sy - H0 / 2 - drop) / s];
        // What stands on the ground for each look, built when the look changes: [object, screen x, depth, shadow radius].
        let props = [];
        const buildProps = (lk) => {
            propRoot.children.slice().forEach((c) => propRoot.remove(c));
            props = [];
            const stand = (obj, x, { depth, y, shadow = 0, lift = 0, zk = 40, step }) => {
                const sx = X(x),
                    sy = y === undefined ? groundAt(sx, depth) : Y(y),
                    [wx, wy] = toWorld(sx, sy);
                obj.position.set(wx, wy + lift, depth * zk);
                propRoot.add(obj);
                props.push({ obj, sx, sy, shadow, lift, step });
            };
            LOOKS[lk].props?.(world, stand);
        };
        let lastPropT = 0;
        const lightC = new T.Color();
        const stepProps = (t) => {
            const dtP = Math.min(0.05, Math.max(0, t - lastPropT));
            lastPropT = t;
            const lit = 1 - 0.55 * night * (LOOKS[look].nightLight?.dim ?? 1);
            propHemi.intensity = 0.7 * lit;
            propKey.intensity = 1.9 * lit;
            // A scene's nightLight (see types.ts): the props take the colours of its light at night, so they sit in
            // the scene rather than staying lit as by day.
            const NL = LOOKS[look]?.nightLight,
                nl = NL ? night : 0;
            propHemi.color.set(0xeef4fb);
            propHemi.groundColor.set(0x7088b2);
            propKey.color.set(0xfff4e6);
            propScene.environmentIntensity = 0.3;
            if (nl > 0) {
                propHemi.color.lerp(lightC.set(NL.sky), nl);
                propHemi.groundColor.lerp(lightC.set(NL.ground), nl);
                propKey.color.lerp(lightC.set(NL.key), nl);
                propScene.environmentIntensity = 0.3 * (1 - (1 - NL.env) * nl);
            }
            props.forEach((p) => {
                p.step?.(world, dtP);
            });
        };

        const caps = makeCaps(painted);
        // Things on the star as stickers on the glass: what is drawn on a pane is drawn through that pane's turn,
        // so it tips and foreshortens with the glass, and fades as the pane turns away (and is gone from behind). paneL,
        // set each frame when on: per pane, how its glass maps a step in star pixels to the screen, relative to how it did
        // at rest (paneN0), so at rest it is exactly the identity and nothing changes.
        let paneL = null,
            paneN0 = null;
        const onGlass = (g, k) => {
            if (!paneL || !paneL[k]) return 1;
            const L = paneL[k],
                det = L[0] * L[3] - L[1] * L[2];
            if (det < 0.04) return 0;
            g.transform(L[0], L[1], L[2], L[3], 0, 0);
            return det < 0.3 ? smooth(det / 0.3) : 1;
        };
        Object.values(LOOKS).forEach((sc) => sc.init?.(world));

        // ---- The ground: where it lies (elements/ground.ts lays it).
        const gx = X(397),
            gy = Y(866),
            grx = Math.min(w * 0.47, 310),
            gry = 62;
        const groundAt = (x, depth) => gy + depth * gry * Math.sqrt(Math.max(0, 1 - ((x - gx) / grx) ** 2));
        // Soft shadow on the ground under something standing on it.
        const footShadow = (g, x, y, rx, a) => {
            g.save();
            g.translate(x, y);
            g.scale(1, 0.28);
            const rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
            rg.addColorStop(0, `rgba(40,55,75,${a})`);
            rg.addColorStop(1, 'rgba(40,55,75,0)');
            g.fillStyle = rg;
            g.beginPath();
            g.arc(0, 0, rx, 0, Math.PI * 2);
            g.fill();
            g.restore();
        };
        // ---- State for the current look.
        let look = null,
            since = 0,
            last = performance.now(),
            ev = null,
            nextEv = 0,
            evCount = 0,
            relStart = null;
        let trail = [],
            day = 0,
            dayScene = null;
        // The shudder after a blizzard: when it starts, and how strong it is now.
        let shakeAt = -99,
            shake = 0;
        // The star's own moves, now and then (the relief's rise among them).
        let runAt = 0,
            runNext = 0;
        let move = null,
            nextMove = 20,
            pose = { tiltV: 0, ringAt: () => 0 };
        let night = 0;
        // Presence of the scene (0 = the star alone, 1 = the scene in full), its phase and when the phase ends (ms).
        // quietAt: when the last thing playing (event, move, rise, shake) stopped; aloneMoved: the star alone has had its move.
        // roundEnd: the event count the scene's last round ends at, set when HOLD is up.
        let quietAt = -1e9,
            aloneMoved = true,
            roundEnd = null;
        let compiling = false,
            pres = 0,
            phase = 'alone',
            phaseEnd = performance.now() + (this.startIn ? 0 : SEQ.FIRST * 1000),
            seqMode = null,
            tourAt = 0,
            pendingPlay = null,
            tintAt = -1,
            fadeMats = [];
        const TOUR = Object.keys(LOOKS);
        const sky = Array.from({ length: 70 }, () => ({
            x: rand(0, w),
            y: rand(0, h * 0.85),
            r: rand(0.4, 1.3),
            ph: rand(0, 6.3),
        }));
        const reset = (now) => {
            look = this.state.look;
            since = now;
            tintPanes(
                meshes,
                LOOKS[look].tint ? [LOOKS[look].tint[0], LOOKS[look].tint[1] * pres] : null,
                LOOKS[look].night ? pres : 0,
                LOOKS[look].nightShade,
            );
            paintStarArt();
            ev = null;
            nextEv = 3;
            evCount = 0;
            relStart = null;
            shakeAt = -99;
            move = null;
            nextMove = 18;
            trail = [];
            layGround(world);
            buildProps(look);
            LOOKS[look].reset?.(world);
            // Everything of the scene in 3D fades with it: collect those materials once per scene.
            fadeMats = [];
            propRoot.traverse((o) => {
                if (!o.material) return;
                [].concat(o.material).forEach((m) => {
                    if (m.userData.op === undefined) m.userData = { ...m.userData, op: m.opacity, tr: m.transparent };
                    // Transparent from the start: switching it on and off for each fade recompiles the shader, a long stall on
                    // weak GPUs at the start and end of every fade.
                    if (!m.transparent) {
                        m.transparent = true;
                        m.needsUpdate = true;
                    }
                    if (!fadeMats.includes(m)) fadeMats.push(m);
                });
            });
            // Compile the new scene's shaders in the background; the fade waits for them (compiling on the first frame of the
            // fade stalls it). Hidden things are skipped by compile, so show them for the call.
            compiling = false;
            if (renderer.compileAsync) {
                const pv = propRoot.visible;
                propRoot.visible = true;
                compiling = true;
                // Upload their textures now too: compiling doesn't, and a first-frame upload stalls the fade just the same.
                if (renderer.initTexture)
                    fadeMats.forEach((m) =>
                        ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'alphaMap', 'bumpMap'].forEach((key) => {
                            if (m[key]) renderer.initTexture(m[key]);
                        }),
                    );
                renderer
                    .compileAsync(propScene, camera)
                    .catch(() => {})
                    .then(() => {
                        compiling = false;
                    });
                // And draw it all once, invisibly (at no opacity), shadows included, while the star is alone and still: the
                // shadow shaders and anything else built on a first draw are built now, not on the fade's first frame.
                const ops = fadeMats.map((m) => m.opacity);
                fadeMats.forEach((m) => {
                    m.opacity = 0;
                });
                if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
                renderer.render(propScene, camera);
                fadeMats.forEach((m, i) => {
                    m.opacity = ops[i];
                });
                propRoot.visible = pv;
            }
            tintAt = -1;
        };
        const startEvent = (t) => {
            const list = LOOKS[look].events.map((e) => e.id),
                name = list[evCount++ % list.length];
            ev = { name, start: t, dur: EVENTS[name].dur };
            LOOKS[look].onEvent?.(world);
        };
        const endEvent = (t) => {
            // After a blizzard the star shudders, its pieces pull apart a little, and the snow falls off (see elements/snow.ts).
            if (EVENTS[ev.name].shakes) shakeAt = t + 0.8;
            LOOKS[look].onEventEnd?.(world);
            ev = null;
            nextEv = t + rand(13, 20);
        };

        // What the mode asks for: which scene, and whether it comes and goes or stays. (Auto's scene for the date is
        // looked up only when the star, alone, is about to bring a scene in: see sequence.)
        let autoLook = lookFor(new Date());
        const want = () => {
            const m = this.state.mode || 'auto';
            if (m === 'auto') return { look: autoLook, cycle: true };
            if (m === 'tour') return { look: TOUR[tourAt % TOUR.length], cycle: true, tour: true };
            if (m === 'star') return { look: null };
            if (m.startsWith('ev:')) {
                const [, lk, name] = m.split(':');
                return { look: lk === 'star' ? null : lk, play: name };
            }
            // A scene's events one after another, round and round; for the star, its moves and then its rise.
            if (m.startsWith('run:')) {
                const lk = m.slice(4);
                return { look: lk === 'star' ? null : lk, run: lk };
            }
            return { look: m };
        };
        // Something playing on the star: an event, a move, the rise, or the shake after a blizzard (pending or running).
        const busy = (t) => ev !== null || move !== null || relStart !== null || t < shakeAt + 1.9;
        const sequence = (now) => {
            const W = want();
            if (busy((now - since) / 1000)) quietAt = now;
            const still = now - quietAt > SEQ.SETTLE * 1000;
            if (phase === 'alone' && (move || relStart !== null)) aloneMoved = true;
            if (this.state.mode !== seqMode) {
                // A new choice: fade out what's on show (quickly), then bring in what was asked for.
                const first = seqMode === null;
                seqMode = this.state.mode;
                runAt = 0;
                runNext = 0;
                evCount = 0;
                aloneMoved = true;
                if (W.play === 'relief') {
                    this.cmd.raise = true;
                } else if (W.play) pendingPlay = W.play;
                if (!first) {
                    if (W.look && W.look === look && pres > 0) {
                        phase = 'in';
                    } else if (pres > 0) {
                        phase = 'out';
                        phaseEnd = now + 1200;
                    } else {
                        phase = 'alone';
                        phaseEnd = now;
                    }
                }
            }
            const fadeTo = (p, secs) => {
                pres = Math.max(
                    0,
                    Math.min(
                        1,
                        pres +
                            (((p > pres ? 1 : -1) * (16.7 / 1000)) / secs) *
                                Math.max(1, (now - (this.lastSeq || now)) / 16.7),
                    ),
                );
            };
            this.lastSeq = now;
            if (phase === 'alone') {
                pres = 0;
                const due = (now >= phaseEnd || !W.cycle) && (!W.cycle || (aloneMoved && still));
                // The date's scene, checked as it's chosen: so a page left open moves on (to Midwinter at 2pm on the
                // 21st, say) at the next change of scene, without a reload.
                if (due && (this.state.mode || 'auto') === 'auto') W.look = autoLook = lookFor(new Date());
                if (W.look && due) {
                    if (W.look !== this.state.look) {
                        this.state.look = W.look;
                        this.setState({ look: W.look });
                    }
                    phase = 'in';
                }
            } else if (phase === 'in') {
                if (!W.look) {
                    phase = 'out';
                } else if (look !== W.look) {
                    phase = 'alone';
                    phaseEnd = now;
                } else {
                    if (!compiling) fadeTo(1, SEQ.FADE);
                    if (pres >= 1) {
                        phase = 'hold';
                        roundEnd = null;
                        phaseEnd = now + (W.tour ? SEQ.TOUR_HOLD : SEQ.HOLD) * 1000;
                        nextEv = Math.min(nextEv, (now - since) / 1000 + 3);
                    }
                }
            } else if (phase === 'hold') {
                pres = 1;
                if (!W.look || W.look !== look) {
                    phase = 'out';
                }
                // (Not while anything is playing, the shake after a blizzard included: it waits for all to finish and settle.)
                else if (W.cycle && now >= phaseEnd) {
                    if (roundEnd === null) roundEnd = evCount + (W.tour ? 0 : LOOKS[look].events.length);
                    if (evCount >= roundEnd && still) phase = 'out';
                }
                if (phase !== 'hold') roundEnd = null;
            } else if (phase === 'out') {
                fadeTo(0, this.state.mode === seqMode && W.cycle && W.look === look ? SEQ.FADE : 1.2);
                if (pres <= 0) {
                    phase = 'alone';
                    if (W.tour) tourAt++;
                    phaseEnd = now + (W.cycle && W.look === look ? (W.tour ? SEQ.TOUR_ALONE : SEQ.ALONE) * 1000 : 0);
                    // Between showings (not touring) the star plays a move of its own soon after the scene has gone.
                    aloneMoved = !(W.cycle && !W.tour && W.look === look);
                    if (!aloneMoved) nextMove = (now - since) / 1000 + SEQ.MOVE_IN;
                }
            }
            // Show it: the 2D layers by their opacity, the 3D things by their materials, the star's tint by degrees.
            const op = String(Math.round(pres * 1000) / 1000);
            if (back.style.opacity !== op) {
                back.style.opacity = op;
                front.style.opacity = op;
            }
            fadeMats.forEach((m) => {
                m.opacity = m.userData.op * pres;
            });
            propRoot.visible = pres > 0.001;
            // Re-tint only looks that tint the star or have night glass, in fewer steps below full quality: each re-tint
            // redraws and re-uploads every piece's textures.
            const tintStep = Q === 2 ? 0.08 : 0.24;
            if (
                look &&
                (LOOKS[look].tint || LOOKS[look].night) &&
                (tintAt < 0 || Math.abs(pres - tintAt) > tintStep || (pres !== tintAt && (pres === 0 || pres === 1)))
            ) {
                const tn = LOOKS[look].tint;
                tintPanes(
                    meshes,
                    tn ? [tn[0], tn[1] * pres] : null,
                    LOOKS[look].night ? pres : 0,
                    LOOKS[look].nightShade,
                );
                tintAt = pres;
            }
        };

        let frame = 0,
            lastDraw = 0,
            idleDrawn = false,
            slow = [];
        const loop = (now) => {
            // Below full quality, 30 frames a second (on a 60 or 120 Hz screen, every second or fourth refresh).
            if (Q < 2 && now - lastDraw < 31) {
                this.raf = requestAnimationFrame(loop);
                return;
            }
            const gap = now - lastDraw;
            lastDraw = now;
            frame++;
            sequence(now);
            if (look !== this.state.look) reset(now);
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const t = (now - since) / 1000;
            world.t = t;
            world.dt = dt;

            // Events and the relief take turns.
            if (this.cmd.raise) {
                this.cmd.raise = false;
                if (relStart === null) relStart = now;
            }
            if (this.cmd.play) {
                this.cmd.play = false;
                if (!ev) {
                    if (phase === 'hold') startEvent(t);
                    else if (want().look) {
                        pendingPlay = pendingPlay || true;
                        if (phase === 'alone') {
                            phaseEnd = now;
                            aloneMoved = true;
                        }
                    }
                }
            }
            if (pendingPlay && phase === 'hold' && !ev) {
                // A chosen moment: start that event (or the next one of this scene).
                const list = LOOKS[look].events.map((e) => e.id),
                    want = pendingPlay === true ? null : list.indexOf(pendingPlay);
                if (want !== null && want >= 0) evCount = want;
                pendingPlay = null;
                startEvent(t);
            }
            if (ev && t > ev.start + ev.dur) endEvent(t);
            const RUN = want().run;
            if (RUN && !ev && !move && relStart === null && t >= runNext) {
                if (RUN !== 'star' && phase === 'hold') {
                    startEvent(t);
                    runNext = t + ev.dur + 3;
                } else if (RUN === 'star' && pres === 0) {
                    const step = STAR_RUN[runAt++ % STAR_RUN.length];
                    if (step === 'relief') {
                        relStart = now;
                        runNext = t + LOOP / 1000 + 2;
                    } else {
                        move = { name: step, start: t, dur: moves[step].dur };
                        runNext = t + move.dur + 4;
                    }
                }
            }
            if (!RUN && !ev && !move && relStart === null && t >= nextEv && phase === 'hold') startEvent(t);
            // (Moves only while the scene is fully up or fully gone, never during a fade.)
            if (
                !RUN &&
                !ev &&
                !move &&
                relStart === null &&
                t >= nextMove &&
                t > shakeAt + 2 &&
                (phase === 'hold' || (phase === 'alone' && pres === 0))
            ) {
                const names = [...Object.keys(moves), 'relief'].filter(
                    (m) => m !== this.lastMove && (pres === 0 || !ALONE_ONLY.includes(m)),
                );
                const name = names[Math.floor(Math.random() * names.length)];
                this.lastMove = name;
                // The relief rises on its own clock (as from the menu), not as a move.
                if (name === 'relief') relStart = now;
                else move = { name, start: t, dur: moves[name].dur };
            }
            if (move && t > move.start + move.dur + 2.5) {
                move = null;
                nextMove = t + rand(22, 34);
                nextEv = Math.max(nextEv, t + 3);
            }
            // The star alone and still: the scene's layers are hidden and the star doesn't move, so draw nothing.
            // (The splatter's data, fetched once the page has settled, before the still star stops drawing.)
            if (t > 3 && !move) moves.splat.load();
            const idle = phase === 'alone' && pres === 0 && !busy(t);
            if (idle && idleDrawn) {
                this.raf = requestAnimationFrame(loop);
                return;
            }
            idleDrawn = idle;
            // Too slow? Once a scene is up, if the median time between frames (of the last 60) is well over the target
            // (60 fps at quality 2, 30 below), drop a level, in place: no restart, nothing visible but a calmer frame rate.
            // The site is told (onSlow) so a later restart, for a new size, starts there.
            if (this.onSlow && Q > 0 && phase === 'hold' && t > 3) {
                slow.push(gap);
                if (slow.length > 60) slow.shift();
                const median = slow.length === 60 ? slow.slice().sort((a, b) => a - b)[30] : 0;
                if (median > (Q === 2 ? 22 : 45)) {
                    Q--;
                    slow = [];
                    renderer.shadowMap.autoUpdate = false;
                    this.onSlow(Q, median);
                }
            }
            const e = ev ? envelope((t - ev.start) / ev.dur, 0.2, 0.3) : 0;
            const on = (name) => (ev && ev.name === name ? e : 0);
            world.on = on;

            // The star: how it stands now (star/pose.ts), with its rise over when that is.
            if (relStart !== null && now - relStart >= LOOP) {
                relStart = null;
                nextMove = t + rand(22, 34);
                nextEv = Math.max(nextEv, t + 3);
            }
            shake = envelope((t - shakeAt) / 1.8, 0.2, 0.45);
            pose = setPose({
                t,
                ms: now - since,
                dt,
                rise: relStart === null ? null : (now - relStart) / LOOP,
                move,
                shake,
                gust: on('gust'),
            });

            // ---- Behind the star.
            bc.setTransform(dpr, 0, 0, dpr, 0, 0);
            // Both settle on exactly in or out (they'd only ever get closer).
            const near = (v, to) => (Math.abs(v - to) < 0.002 ? to : v);
            night = near(
                night + ((LOOKS[look].night ? 1 : 0) - night) * Math.min(1, dt * 3),
                LOOKS[look].night ? 1 : 0,
            );
            // (The scene's daytime sky fades in with it, and out with the next, if that has none.)
            const today = LOOKS[look].daySky ? LOOKS[look] : null;
            if (today) dayScene = today;
            day = near(day + ((today ? 1 : 0) - day) * Math.min(1, dt * 3), today ? 1 : 0);
            const nightStops = LOOKS[look].nightSky ?? NIGHT_SKY,
                dayIn = day === 1,
                nightIn = night === 1 && day === 0;
            // A sky fully in is a picture, kept and copied; one fading is painted.
            if (dayIn) layBackdrop(world, dayScene, dayScene.daySky);
            else if (nightIn) layBackdrop(world, LOOKS[look], nightStops);
            else bc.clearRect(0, 0, w, h);
            if (night > 0.01 && !dayIn) {
                bc.save();
                bc.globalAlpha = night;
                if (!nightIn) paintSky(bc, world, nightStops);
                bc.fillStyle = '#fff';
                // (Unless the scene draws its own.)
                if (!LOOKS[look].ownStars)
                    sky.forEach((p) => {
                        bc.globalAlpha = night * (0.45 + 0.4 * Math.sin(t * 1.5 + p.ph));
                        bc.beginPath();
                        bc.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                        bc.fill();
                    });
                bc.restore();
            }
            if (day > 0.01 && dayScene) {
                bc.save();
                bc.globalAlpha = day;
                if (!dayIn) paintSky(bc, world, dayScene.daySky);
                dayScene.sun?.(world);
                bc.restore();
            }
            if (!dayIn && !nightIn) LOOKS[look].stillSky?.(bc, world);
            LOOKS[look].sky?.(world);
            // The ground, and the grass at the back of it.
            drawGround(world);
            props.forEach((p) => {
                if (p.shadow) footShadow(bc, p.sx + p.shadow * 0.15, p.sy + 1, p.shadow, 0.26);
            });
            LOOKS[look].afterGround?.(world);
            drawGrass(world, false);
            LOOKS[look].behindEvents?.(world);
            if (trail.length) {
                bc.save();
                trail.forEach((p) => {
                    p.age += dt;
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    bc.globalAlpha = clamp01(1 - p.age / p.life) * (0.6 + 0.4 * Math.sin(p.age * 30));
                    bc.fillStyle = p.col || '#e8b020';
                    bc.beginPath();
                    bc.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                    bc.fill();
                });
                bc.restore();
                trail = trail.filter((p) => p.age < p.life);
            }

            if (pose.breath > 0.01) {
                // A soft light behind the star, showing through the gaps as the pieces part.
                // (Dimmer at night where the scene asks: its glowAtNight.)
                const [cx, cy] = proj(0, 397, 400, 0),
                    R = 330 * s,
                    gk = pose.breath * (1 - (1 - (LOOKS[look]?.glowAtNight ?? 1)) * night);
                const lg = bc.createRadialGradient(cx, cy, 0, cx, cy, R);
                lg.addColorStop(0, `rgba(255,250,235,${0.75 * gk})`);
                lg.addColorStop(0.6, `rgba(255,245,225,${0.35 * gk})`);
                lg.addColorStop(1, 'rgba(255,245,225,0)');
                bc.fillStyle = lg;
                bc.fillRect(cx - R, cy - R, R * 2, R * 2);
            }
            // ---- Frosted glass: blur what is behind the star, inside its pieces (fades out as the pieces lift away).
            // (Also out while the star turns: its flat outline can't follow the turn's perspective.)
            const frost = (1 - pose.raised) * (1 - smooth(pose.unfrost * 3));
            // (Not while the scene is faded out: the back layer is hidden then.)
            if (frost > 0.02 && pres > 0.01) {
                const blurNow = Q === 2 || frame % 3 === 0 || !this.frostCv;
                if (!this.frostCv) {
                    this.frostCv = document.createElement('canvas');
                    this.starPath = new Path2D();
                    PIECES.forEach(([d]) => this.starPath.addPath(new Path2D(d)));
                }
                // Blurred at a quarter of the size (it is blurred anyway): a full-size blur every frame is the costliest thing here.
                const fcv = this.frostCv,
                    FQ = 4,
                    fw = Math.ceil(back.width / FQ),
                    fh = Math.ceil(back.height / FQ);
                if (fcv.width !== fw || fcv.height !== fh) {
                    fcv.width = fw;
                    fcv.height = fh;
                    fcv.dataset.fresh = '';
                }
                const fg = fcv.getContext('2d');
                if (Q > 0 && (blurNow || fcv.dataset.fresh !== '1')) {
                    fg.setTransform(1, 0, 0, 1, 0, 0);
                    fg.clearRect(0, 0, fw, fh);
                    fg.filter = `blur(${Math.max(1, Math.round((9 * dpr) / FQ))}px)`;
                    fg.drawImage(back, 0, 0, fw, fh);
                    fg.filter = 'none';
                    fcv.dataset.fresh = '1';
                }
                bc.save();
                // The outline follows the star wherever it is (pushed by a gust, tilting): mapped through the centre piece.
                const [ox, oy] = proj(0, 0, 0, 0),
                    [ax, ay] = proj(0, 100, 0, 0),
                    [bx2, by2] = proj(0, 0, 100, 0);
                bc.setTransform(
                    (dpr * (ax - ox)) / 100,
                    (dpr * (ay - oy)) / 100,
                    (dpr * (bx2 - ox)) / 100,
                    (dpr * (by2 - oy)) / 100,
                    dpr * ox,
                    dpr * oy,
                );
                bc.clip(this.starPath);
                bc.setTransform(1, 0, 0, 1, 0, 0);
                bc.globalAlpha = frost;
                bc.imageSmoothingQuality = 'high';
                if (Q > 0) bc.drawImage(fcv, 0, 0, back.width, back.height);
                if (LOOKS[look].night) {
                    const sx0 = dpr * X(60),
                        sy0 = dpr * Y(60),
                        sx1 = dpr * X(740),
                        sy1 = dpr * Y(740);
                    const sheen = bc.createLinearGradient(sx0, sy0, sx1, sy1);
                    sheen.addColorStop(0, 'rgba(255,255,255,0.2)');
                    sheen.addColorStop(0.3, 'rgba(255,255,255,0.07)');
                    sheen.addColorStop(0.42, 'rgba(255,255,255,0.13)');
                    sheen.addColorStop(0.5, 'rgba(255,255,255,0.03)');
                    sheen.addColorStop(1, 'rgba(255,255,255,0.06)');
                    bc.fillStyle = sheen;
                } else bc.fillStyle = 'rgba(255,255,255,0.16)';
                bc.fillRect(0, 0, back.width, back.height);
                bc.restore();
            }

            // ---- The relief.
            if (Q < 2 && (frame % (Q === 1 ? 3 : 6) === 0 || relStart !== null || move))
                renderer.shadowMap.needsUpdate = true;
            renderer.clear();
            renderer.render(scene, camera);
            stepProps(t);
            renderer.render(propScene, camera);

            // ---- In front of the star.
            fc.setTransform(dpr, 0, 0, dpr, 0, 0);
            fc.clearRect(0, 0, w, h);
            {
                const M = meshes.map((m, k) => {
                    const [ox, oy] = proj(k, m.cx, m.cy, 24),
                        [ax, ay] = proj(k, m.cx + 100, m.cy, 24),
                        [bx, by] = proj(k, m.cx, m.cy + 100, 24);
                    return [(ax - ox) / 100, (ay - oy) / 100, (bx - ox) / 100, (by - oy) / 100];
                });
                if (!paneN0) paneN0 = M;
                // Relative to rest: L times the inverse of the rest map (null where it hasn't moved at all, to leave it be).
                paneL = M.map((L, k) => {
                    const R = paneN0[k];
                    if (L.every((v, i) => v === R[i])) return null;
                    const di = 1 / (R[0] * R[3] - R[1] * R[2]),
                        i0 = R[3] * di,
                        i1 = -R[1] * di,
                        i2 = -R[2] * di,
                        i3 = R[0] * di;
                    return [L[0] * i0 + L[2] * i1, L[1] * i0 + L[3] * i1, L[0] * i2 + L[2] * i3, L[1] * i2 + L[3] * i3];
                });
            }
            LOOKS[look].onStar?.(world);

            LOOKS[look].ground?.(world);
            LOOKS[look].front?.(world);
            // Grass at the front of the patch goes over whatever stands in it.
            drawGrass(world, true);

            // ---- Particles.
            LOOKS[look].particles?.(world);

            if (!this.ready) {
                this.ready = true;
                if (this.onReady) this.onReady();
            }
            this.raf = requestAnimationFrame(loop);
        };
        this.raf = requestAnimationFrame(loop);
    }
}

export { SCENES, EVENTS, YEAR_ORDER, lookFor, runLabel } from './scenes/index.ts';
