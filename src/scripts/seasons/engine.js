// The seasonal star: the relief star in three.js with 2D layers behind and in front, and a scene for the date that
// fades in and out. The scenes are in ./scenes/ (one file each), the star's pieces in ./star/, settings in config.ts.
import {
    WebGLRenderer,
    Scene,
    PerspectiveCamera,
    Group,
    Mesh,
    Points,
    Shape,
    ExtrudeGeometry,
    BufferGeometry,
    BufferAttribute,
    MeshStandardMaterial,
    MeshPhysicalMaterial,
    PointsMaterial,
    TextureLoader,
    SRGBColorSpace,
    AmbientLight,
    DirectionalLight,
    Color,
    Vector2,
    Vector3,
    Quaternion,
    MathUtils,
    PlaneGeometry,
    CanvasTexture,
    DoubleSide,
    PMREMGenerator,
    ACESFilmicToneMapping,
    HemisphereLight,
    TorusGeometry,
    SphereGeometry,
    LatheGeometry,
    CatmullRomCurve3,
    BoxGeometry,
    CylinderGeometry,
    ConeGeometry,
    RepeatWrapping,
    MeshDepthMaterial,
    RGBADepthPacking,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const THREE = {
    WebGLRenderer,
    Scene,
    PerspectiveCamera,
    Group,
    Mesh,
    Points,
    Shape,
    ExtrudeGeometry,
    BufferGeometry,
    BufferAttribute,
    MeshStandardMaterial,
    MeshPhysicalMaterial,
    PointsMaterial,
    TextureLoader,
    SRGBColorSpace,
    AmbientLight,
    DirectionalLight,
    Color,
    Vector2,
    Vector3,
    Quaternion,
    MathUtils,
    PlaneGeometry,
    CanvasTexture,
    DoubleSide,
    PMREMGenerator,
    ACESFilmicToneMapping,
    HemisphereLight,
    TorusGeometry,
    SphereGeometry,
    LatheGeometry,
    CatmullRomCurve3,
    BoxGeometry,
    CylinderGeometry,
    ConeGeometry,
    RepeatWrapping,
    MeshDepthMaterial,
    RGBADepthPacking,
    RoomEnvironment,
};
import { SPLASH, SPLAT_MAP, SPLAT_DATA, GLASS, GLASS_NIGHT, MOVE_DUR, STAR_RUN, SEQ, RIM } from './config.ts';
import { PIECES, SW, SH, LOOP, LAYERS, LAYER_GAP, WALL_SLICES, SPLASH_AT, blur, edgeRuns } from './star/pieces.ts';
import { SCENES as LOOKS, EVENTS, lookFor } from './scenes/index.ts';
import { SPRING_FLOWERS } from './scenes/spring.ts';
import { SHAMROCKS } from './scenes/stpatrick.ts';
import { ROSES } from './scenes/stgeorge.ts';
import { THISTLES } from './scenes/standrew.ts';
import { LEAF } from './scenes/autumn.ts';
import { EGGS } from './scenes/easter.ts';
import { VSHIFT, TIDE_HEAD, TIDE, RIPFN, NSHIFT } from './shaders.ts';
import { fluff } from './geometry.ts';
import { rand, pick, clamp01, smooth, easeInOut, easeOut, easeOutBack, envelope, tone } from '../util.ts';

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
        this.cmd = { raise: false, play: false, move: null };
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

    // The splash in star coordinates: its pixels, which piece each pixel belongs to, which are paint, and paint height.
    prepare() {
        const c = document.createElement('canvas');
        c.width = SW;
        c.height = SH;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(this.img, SPLASH_AT.x, SPLASH_AT.y, SPLASH_AT.size, SPLASH_AT.size);
        const px = g.getImageData(0, 0, SW, SH).data;
        const piece = new Int8Array(SW * SH).fill(-1),
            cover = new Uint8Array(SW * SH);
        PIECES.forEach(([d], k) => {
            g.clearRect(0, 0, SW, SH);
            g.fillStyle = '#fff';
            g.fill(new Path2D(d));
            const m = g.getImageData(0, 0, SW, SH).data;
            for (let i = 0; i < SW * SH; i++)
                if (m[i * 4 + 3] > cover[i]) {
                    cover[i] = m[i * 4 + 3];
                    piece[i] = k;
                }
        });
        const height = new Float32Array(SW * SH),
            paint = new Uint8Array(SW * SH);
        for (let i = 0; i < SW * SH; i++) {
            const lum = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
            const p = clamp01((0.93 - lum) / 0.08) * (cover[i] > 127 ? 1 : 0);
            paint[i] = p > 0.5 ? 1 : 0;
            height[i] = p * (5 + (1 - lum) * 34);
        }
        blur(height, 2);
        blur(height, 1);
        // The glass rim: how near each pixel is to its piece's edge, graded smoothly from the anti-aliased
        // outline (blurred coverage), so the rim has soft edges and no steps on the diagonals.
        const rim = new Float32Array(SW * SH);
        for (let i = 0; i < SW * SH; i++) rim[i] = cover[i] / 255;
        blur(rim, 2);
        blur(rim, 1);
        for (let i = 0; i < SW * SH; i++) rim[i] = smooth((0.93 - rim[i]) / 0.33) * (cover[i] / 255);
        return { px, piece, paint, height, cover, rim };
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
        // What each scene's hooks see (see scenes/world.ts): the stage, and the moment, kept up to date each frame.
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
            t: 0,
            dt: 0,
            get ev() {
                return ev;
            },
            get trail() {
                return trail;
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

        const U = {
            uTime: { value: 0 },
            uWind: { value: 0 },
            uHaze: { value: 0 },
            uRip: { value: 0 },
            uRipA: { value: 0 },
            uRipC: { value: new T.Vector2() },
            uScaleZ: { value: 1 },
            uTide: { value: 1e4 },
            uSlosh: { value: 0 },
            uTilt: { value: 0 },
            uSpHide: { value: 2 },
            uWipe: { value: 2 },
            uSpT: { value: null },
        };
        // The splatter's map (loaded later, see loadSplats; a blank stand-in until then).
        U.uSpT.value = new T.CanvasTexture(document.createElement('canvas'));
        const { px, piece, paint, cover, rim: edge } = this.prepare();
        const painted = (x, y) => {
            x = Math.round(x);
            y = Math.round(y);
            return x >= 0 && y >= 0 && x < SW && y < SH && paint[y * SW + x] === 1;
        };
        const root = new T.Group();
        scene.add(root);
        // Tone thresholds for the sheets, from how dark the paint is across the whole star.
        const darkAt = (i) => 1 - (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
        const darks = [];
        for (let i = 0; i < SW * SH; i += 3) if (paint[i] && cover[i] > 127) darks.push(darkAt(i));
        darks.sort((a, b) => a - b);
        const thr = [0, 0, ...[0.32, 0.58, 0.8].map((q) => darks[Math.floor(q * (darks.length - 1))] || 1)];
        const meshes = PIECES.map(([d, dx, dy, dz, rz], k) => {
            const n = d.match(/-?[\d.]+/g).map(Number);
            const xs = n.filter((_, i) => i % 2 === 0),
                ys = n.filter((_, i) => i % 2 === 1);
            const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2),
                x1 = Math.min(SW, Math.ceil(Math.max(...xs)) + 2);
            const y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2),
                y1 = Math.min(SH, Math.ceil(Math.max(...ys)) + 2);
            const bw = x1 - x0,
                bh = y1 - y0;
            const cx = xs.reduce((a, b) => a + b, 0) / xs.length,
                cy = ys.reduce((a, b) => a + b, 0) / ys.length;
            // This piece's paint alone, cropped to its box; kept untinted in base, tinted per look in art.
            const base = document.createElement('canvas');
            base.width = bw;
            base.height = bh;
            const bg = base.getContext('2d');
            const img = bg.createImageData(bw, bh),
                imgN = bg.createImageData(bw, bh);
            for (let y = 0; y < bh; y++)
                for (let x = 0; x < bw; x++) {
                    const i = (y + y0) * SW + (x + x0),
                        o = (y * bw + x) * 4;
                    img.data[o] = px[i * 4];
                    img.data[o + 1] = px[i * 4 + 1];
                    img.data[o + 2] = px[i * 4 + 2];
                    if (piece[i] !== k) {
                        img.data[o + 3] = 0;
                        continue;
                    }
                    const lum = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255,
                        pv = clamp01((0.93 - lum) / 0.08);
                    const r = RIM * edge[i] * (1 - pv),
                        glass = GLASS + (0.9 - GLASS) * r,
                        glassN = GLASS_NIGHT + (0.8 - GLASS_NIGHT) * r;
                    for (let c = 0; c < 3; c++) img.data[o + c] += (255 - img.data[o + c]) * r;
                    img.data[o + 3] = cover[i] * (glass + (1 - glass) * pv);
                    imgN.data[o] = img.data[o];
                    imgN.data[o + 1] = img.data[o + 1];
                    imgN.data[o + 2] = img.data[o + 2];
                    imgN.data[o + 3] = cover[i] * (glassN + (1 - glassN) * pv);
                }
            bg.putImageData(img, 0, 0);
            const baseN = document.createElement('canvas');
            baseN.width = bw;
            baseN.height = bh;
            baseN.getContext('2d').putImageData(imgN, 0, 0);
            const art = document.createElement('canvas');
            art.width = bw;
            art.height = bh;
            const ag = art.getContext('2d');
            ag.drawImage(base, 0, 0);
            const tex = new T.CanvasTexture(art);
            tex.colorSpace = T.SRGBColorSpace;
            tex.anisotropy = 4;
            // Sheet 0 is the whole piece (glass and paint); sheets 1..LAYERS hold paint at least as dark as their tone,
            // each with its own anti-aliased cut edge, so the relief has crisp, square edges with gaps between.
            const layers = [];
            for (let b = 1; b <= LAYERS; b++) {
                const mask = document.createElement('canvas');
                mask.width = bw;
                mask.height = bh;
                const mg = mask.getContext('2d'),
                    md = mg.createImageData(bw, bh);
                for (let y = 0; y < bh; y++)
                    for (let x = 0; x < bw; x++) {
                        const i = (y + y0) * SW + (x + x0),
                            o = (y * bw + x) * 4;
                        if (piece[i] !== k) continue;
                        const d = darkAt(i),
                            pv = clamp01((d - 0.07) / 0.08);
                        md.data[o + 3] = cover[i] * pv * (b === 1 ? 1 : clamp01((d - thr[b]) / 0.035 + 0.5));
                    }
                mg.putImageData(md, 0, 0);
                const cv = document.createElement('canvas');
                cv.width = bw;
                cv.height = bh;
                const lt = new T.CanvasTexture(cv);
                lt.colorSpace = T.SRGBColorSpace;
                lt.anisotropy = 4;
                layers.push({ mask, cv, g: cv.getContext('2d'), tex: lt });
            }
            const mesh = new T.Group();
            const mats = [],
                walls = [];
            [{ tex }, ...layers].forEach((L, b) => {
                const geo = new T.PlaneGeometry(bw, bh, Math.ceil(bw / 16), Math.ceil(bh / 16));
                geo.translate(x0 + bw / 2 - cx, cy - (y0 + bh / 2), 0);
                const mat = new T.MeshStandardMaterial({
                    map: L.tex,
                    emissiveMap: L.tex,
                    emissive: 0xffffff,
                    transparent: true,
                    alphaTest: 0.02,
                    roughness: 0.5,
                    metalness: 0,
                    side: T.DoubleSide,
                });
                const uLayer = { value: b },
                    uPC = { value: new T.Vector2(cx, cy) };
                mat.onBeforeCompile = (sh) => {
                    sh.uniforms.uTime = U.uTime;
                    sh.uniforms.uWind = U.uWind;
                    sh.uniforms.uHaze = U.uHaze;
                    sh.uniforms.uRip = U.uRip;
                    sh.uniforms.uRipA = U.uRipA;
                    sh.uniforms.uRipC = U.uRipC;
                    sh.uniforms.uScaleZ = U.uScaleZ;
                    sh.uniforms.uLayer = uLayer;
                    sh.vertexShader =
                        'uniform float uTime;\nuniform float uWind;\nuniform float uHaze;\nuniform float uRip;\nuniform float uRipA;\nuniform vec2 uRipC;\nuniform float uScaleZ;\nuniform float uLayer;\n' +
                        RIPFN +
                        sh.vertexShader
                            .replace('#include <beginnormal_vertex>', NSHIFT)
                            .replace('#include <begin_vertex>', VSHIFT);
                    sh.uniforms.uTide = U.uTide;
                    sh.uniforms.uSlosh = U.uSlosh;
                    sh.uniforms.uTilt = U.uTilt;
                    sh.uniforms.uSpHide = U.uSpHide;
                    sh.uniforms.uWipe = U.uWipe;
                    sh.uniforms.uSpT = U.uSpT;
                    sh.uniforms.uPC = uPC;
                    sh.vertexShader =
                        'varying vec3 vTW;\nvarying vec2 vSP;\nuniform vec2 uPC;\n' +
                        sh.vertexShader.replace(
                            '#include <project_vertex>',
                            '#include <project_vertex>\nvTW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSP = vec2(position.x + uPC.x, uPC.y - position.y);',
                        );
                    sh.fragmentShader =
                        TIDE_HEAD +
                        sh.fragmentShader.replace(
                            '#include <dithering_fragment>',
                            '#include <dithering_fragment>\n' + TIDE,
                        );
                };
                const sheet = new T.Mesh(geo, mat);
                sheet.position.z = b * LAYER_GAP;
                sheet.renderOrder = b;
                sheet.receiveShadow = true;
                if (b > 0) {
                    // Shadows in the shape of the cut-out, not of the sheet's rectangle.
                    sheet.castShadow = true;
                    sheet.customDepthMaterial = new T.MeshDepthMaterial({
                        depthPacking: T.RGBADepthPacking,
                        map: L.tex,
                        alphaTest: 0.5,
                    });
                    // Its shadow moves with it in the ripple.
                    sheet.customDepthMaterial.onBeforeCompile = mat.onBeforeCompile;
                }
                mats.push(mat);
                mesh.add(sheet);
                // The step's side, below this sheet: copies of its cut-out, a shade darker, filling the gap.
                if (b > 0) {
                    const wall = new T.MeshStandardMaterial({
                        map: L.tex,
                        color: 0xd6dde6,
                        emissive: 0xffffff,
                        emissiveMap: L.tex,
                        emissiveIntensity: 0.35,
                        transparent: true,
                        alphaTest: 0.35,
                        roughness: 0.7,
                        metalness: 0,
                        side: T.DoubleSide,
                    });
                    wall.onBeforeCompile = mat.onBeforeCompile;
                    for (let j = 1; j < WALL_SLICES; j++) {
                        const sl = new T.Mesh(geo, wall);
                        sl.position.z = (b - 1 + j / WALL_SLICES) * LAYER_GAP;
                        sl.renderOrder = b - 1 + j / WALL_SLICES;
                        mesh.add(sl);
                    }
                    walls.push(wall);
                }
            });
            const home = new T.Vector3(cx - 397, 378 - cy, 0);
            mesh.position.copy(home);
            root.add(mesh);
            const tumble = new T.Vector3(
                (Math.random() - 0.5) * 0.9,
                (Math.random() - 0.5) * 0.9,
                (rz * Math.PI) / 180,
            );
            return {
                mesh,
                mats,
                walls,
                layers,
                baseN,
                home,
                out: new T.Vector3(dx, -dy, dz),
                tumble,
                cx,
                cy,
                base,
                art,
                ag,
                tex,
                x0,
                y0,
            };
        });
        // The edge glint: a thin ribbon along each piece's outline, over its glass and relief, lit only where a
        // bright spot with a fading tail runs along it. glintU[k] is how far round piece k the spot is (0 to 1.3, so the
        // tail runs off the end); the ribbon is hidden otherwise. One quad per edge: where two overlap at a corner it
        // flares, like a facet catching the light.
        const glintU = PIECES.map(() => ({ value: -1 })),
            glintAmp = { value: 0 };
        const glints = PIECES.map(([d], k) => {
            const m = meshes[k],
                n = d.match(/-?[\d.]+/g).map(Number),
                pts = [];
            for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]);
            pts.push(pts[0]);
            const len = [0];
            for (let i = 1; i < pts.length; i++)
                len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
            const L = len[len.length - 1],
                HW = 8,
                Z = (LAYERS + 0.5) * LAYER_GAP,
                pos = [],
                ag = [],
                idx = [];
            for (let i = 0; i < pts.length - 1; i++) {
                const [x0, y0] = pts[i],
                    [x1, y1] = pts[i + 1],
                    sl = Math.hypot(x1 - x0, y1 - y0) || 1,
                    nx = (-(y1 - y0) / sl) * HW,
                    ny = ((x1 - x0) / sl) * HW,
                    b = pos.length / 3;
                [
                    [x0 + nx, y0 + ny, len[i], 1],
                    [x0 - nx, y0 - ny, len[i], -1],
                    [x1 + nx, y1 + ny, len[i + 1], 1],
                    [x1 - nx, y1 - ny, len[i + 1], -1],
                ].forEach(([x, y, l, sd]) => {
                    pos.push(x - m.cx, m.cy - y, Z);
                    ag.push(l / L, sd);
                });
                idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
            }
            const geo = new T.BufferGeometry();
            geo.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
            geo.setAttribute('aG', new T.BufferAttribute(new Float32Array(ag), 2));
            geo.setIndex(idx);
            const mat = new T.MeshStandardMaterial({
                transparent: true,
                depthTest: false,
                depthWrite: false,
                side: T.DoubleSide,
            });
            mat.onBeforeCompile = (sh) => {
                sh.uniforms.uHead = glintU[k];
                sh.uniforms.uAmp = glintAmp;
                sh.vertexShader =
                    'attribute vec2 aG;\nvarying vec2 vG;\n' +
                    sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aG;');
                // A vivid blue glow with a thin white core at the head: the edges it runs along are the white glass cut lines,
                // so a white glint alone vanishes into them.
                sh.fragmentShader =
                    'varying vec2 vG;\nuniform float uHead;\nuniform float uAmp;\n' +
                    sh.fragmentShader.replace(
                        '#include <dithering_fragment>',
                        'float dd = uHead - vG.x;\nfloat g = dd >= 0.0 ? exp(-dd / 0.11) : exp(dd / 0.005);\nfloat flare = exp(-abs(dd) / 0.006);\nfloat across = 1.0 - vG.y * vG.y;\nfloat core = pow(across, 10.0) * smoothstep(0.3, 1.0, g) + flare * pow(across, 2.0);\n' +
                            'gl_FragColor = vec4(mix(vec3(0.05, 0.45, 1.0), vec3(1.0), clamp(core * 1.4, 0.0, 1.0)), clamp(uAmp * (g * pow(across, 1.3) * 1.3 + flare * sqrt(across)), 0.0, 1.0));',
                    );
            };
            const gm = new T.Mesh(geo, mat);
            gm.renderOrder = 60;
            gm.frustumCulled = false;
            gm.visible = false;
            m.mesh.add(gm);
            return gm;
        });
        // Shown (at no strength) for the first frame, so its shader is built with the star's, not on the first glint.
        let glintWarm = true;
        // Lights drawn in 3D. glowMat: a material whose colour and alpha come only from body (GLSL ending in
        // gl_FragColor = ...), given vG and vI (from the geometry's aG and aI) and vL (the local position).
        const glowMat = (name, uniforms, decl, body, vdecl = '', vbody = '') => {
            const mat = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide });
            mat.customProgramCacheKey = () => 'glow:' + name;
            mat.onBeforeCompile = (sh) => {
                Object.assign(sh.uniforms, uniforms);
                sh.vertexShader =
                    'attribute vec2 aG;\nattribute float aI;\nvarying vec2 vG;\nvarying float vI;\nvarying vec2 vL;\n' +
                    vdecl +
                    sh.vertexShader.replace(
                        '#include <begin_vertex>',
                        '#include <begin_vertex>\nvG = aG; vI = aI; vL = position.xy;\n' + vbody,
                    );
                sh.fragmentShader =
                    'varying vec2 vG;\nvarying float vI;\nvarying vec2 vL;\nuniform float uTime;\n' +
                    decl +
                    sh.fragmentShader.replace('#include <dithering_fragment>', body);
            };
            return mat;
        };
        const glowGeo = (pos, ag, ai, idx) => {
            const geo = new T.BufferGeometry();
            geo.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
            geo.setAttribute('aG', new T.BufferAttribute(new Float32Array(ag), 2));
            geo.setAttribute('aI', new T.BufferAttribute(new Float32Array(ai), 1));
            geo.setIndex(idx);
            return geo;
        };
        // The constellation, after the star-creatures of fantasy games: the body turns to a deep night sky, clouded and
        // thick with stars, carrying on a little past its edge and fraying out, a glinting line between; a bright star flares in the middle and out
        // along each arm, and glowing lines run out from the middle through them to the middle of each tip. Everything is
        // built once and only drawn while it runs.
        const CU = {
            uTime: U.uTime,
            uDots: { value: 0 },
            uDraw: { value: 0 },
            uAmp: { value: 0 },
            uBody: { value: 0 },
        };
        const conG = new T.Group(),
            conPane = [];
        {
            const ZB = (LAYERS + 0.4) * LAYER_GAP;
            // The sky: clouds of deep blue, violet and teal, a brighter band across it, and three sizes of star (a dust of
            // faint ones, a scatter of middling ones and a few bright ones with spikes), all twinkling.
            const SKYGLSL = `
float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float stars(vec2 p, float sz, float dens, float rad, float sp) {
  vec2 q = p / sz, c = floor(q), f = fract(q) - 0.5;
  float h = hsh(c), h2 = fract(h * 91.7 + 0.31);
  if (h < 1.0 - dens) return 0.0;
  vec2 o = f - (vec2(h2, fract(h * 13.3)) - 0.5) * 0.7;
  float d = length(o), tw = 0.5 + 0.5 * sin(uTime * (1.2 + 3.5 * h2) + h * 40.0);
  float s = smoothstep(rad * (0.5 + h2), 0.0, d);
  s += sp * (exp(-abs(o.x) * 60.0) * exp(-abs(o.y) * 9.0) + exp(-abs(o.y) * 60.0) * exp(-abs(o.x) * 9.0));
  return s * (0.45 + 0.55 * tw);
}
// (A hash without sine for the smooth noise: the sine one's huge multiplier blows up the tiny rounding differences
// between neighbouring cells' corners into visible seams.)
float hn(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hn(i), hn(i + vec2(1.0, 0.0)), f.x), mix(hn(i + vec2(0.0, 1.0)), hn(i + vec2(1.0, 1.0)), f.x), f.y); }
vec4 sky(vec2 p) {
float n1 = sin(p.x * 0.011 + uTime * 0.21) * sin(p.y * 0.009 - uTime * 0.16);
float n2 = sin((p.x + p.y) * 0.023 + uTime * 0.27) * sin((p.x - p.y) * 0.017 - uTime * 0.12);
float n3 = sin(p.x * 0.047 - p.y * 0.031 + uTime * 0.4);
float band = exp(-pow((p.x * 0.6 - p.y * 0.8 + 90.0) / 150.0, 2.0)) * (0.7 + 0.3 * n3);
vec3 col = vec3(0.015, 0.035, 0.15);
col = mix(col, vec3(0.06, 0.24, 0.66), clamp(0.5 + 0.5 * n1, 0.0, 1.0) * 0.8);
col = mix(col, vec3(0.22, 0.10, 0.48), clamp(n2, 0.0, 1.0) * 0.55);
col = mix(col, vec3(0.05, 0.42, 0.62), clamp(-n2, 0.0, 1.0) * 0.35);
col += vec3(0.16, 0.30, 0.55) * band;
float st = stars(p, 6.0, 0.35, 0.16, 0.0) * (0.35 + 0.65 * band) + stars(p + 31.0, 15.0, 0.3, 0.12, 0.0) + stars(p + 77.0, 43.0, 0.45, 0.07, 0.5) * 1.4;
col += vec3(0.8, 0.9, 1.0) * st;
return vec4(col, st);
}
`;
            const bodyMat = glowMat(
                'conbody',
                CU,
                'uniform float uBody;\n' + SKYGLSL,
                'vec4 sk = sky(vG);\ngl_FragColor = vec4(sk.rgb, uBody * clamp(0.82 + sk.a, 0.0, 1.0));',
            );
            bodyMat.depthTest = false;
            // The outer edge, for the fringe and the edge line: the panes' edges with nothing beside them on one side (the cut lines between panes
            // have a pane on both sides), each with its outward normal (in star pixels, y down).
            const outer = [];
            const inPane = (x, y) =>
                x >= 0 && y >= 0 && x < SW && y < SH && piece[Math.floor(y) * SW + Math.floor(x)] >= 0;
            PIECES.forEach(([dd], k) => {
                const m = meshes[k],
                    n = dd.match(/-?[\d.]+/g).map(Number),
                    pts = [];
                for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]);
                const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x - m.cx, m.cy - y)));
                // (A flat extrusion of the piece's outline.)
                const geo = new T.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: false, curveSegments: 1 }),
                    P = geo.attributes.position,
                    ag = [],
                    ai = [];
                for (let i = 0; i < P.count; i++) {
                    ag.push(P.getX(i) + m.cx, m.cy - P.getY(i));
                    ai.push(k);
                }
                geo.setAttribute('aG', new T.BufferAttribute(new Float32Array(ag), 2));
                geo.setAttribute('aI', new T.BufferAttribute(new Float32Array(ai), 1));
                const body = new T.Mesh(geo, bodyMat);
                body.position.z = ZB;
                body.renderOrder = 55;
                body.frustumCulled = false;
                body.visible = false;
                m.mesh.add(body);
                conPane.push(body);
                pts.forEach(([x0, y0], i) => {
                    const [x1, y1] = pts[(i + 1) % pts.length],
                        ln = Math.hypot(x1 - x0, y1 - y0),
                        nx = -(y1 - y0) / ln,
                        ny = (x1 - x0) / ln,
                        mx = (x0 + x1) / 2,
                        my = (y0 + y1) / 2;
                    [1, -1].forEach((sd) => {
                        if (
                            !inPane(mx + nx * sd * 14, my + ny * sd * 14) &&
                            !inPane(mx + nx * sd * 24, my + ny * sd * 24) &&
                            inPane(mx - nx * sd * 6, my - ny * sd * 6)
                        )
                            outer.push([x0, y0, x1, y1, nx * sd, ny * sd, ln]);
                    });
                });
            });
            // The bright stars: a single one in the middle, and out along each arm's middle line one halfway and one on the
            // middle of its tip's edge. They light in that order (vI: 0, 1, 2), and the lines run out from the middle through them.
            const C = [396.8, 400.2],
                ZC = 40,
                L = (sx, sy) => [sx - 397, 378 - sy],
                P = [[C[0], C[1], 78, 0]];
            for (let i = 0; i < 5; i++) {
                const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5,
                    ca = Math.cos(a),
                    sa = Math.sin(a);
                let r = 250;
                while (r < 460 && inPane(C[0] + ca * (r + 1), C[1] + sa * (r + 1))) r++;
                P.push([C[0] + ca * 180, C[1] + sa * 180, 50, 1], [C[0] + ca * (r - 3), C[1] + sa * (r - 3), 70, 2]);
            }
            let pos = [],
                ag = [],
                ai = [],
                idx = [];
            P.forEach(([sx, sy, R, grp]) => {
                const [x, y] = L(sx, sy),
                    b = pos.length / 3;
                [
                    [-1, -1],
                    [1, -1],
                    [-1, 1],
                    [1, 1],
                ].forEach(([u, v]) => {
                    pos.push(x + u * R, y + v * R, ZC);
                    ag.push(u, v);
                    ai.push(grp);
                });
                idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
            });
            const dots = new T.Mesh(
                glowGeo(pos, ag, ai, idx),
                glowMat(
                    'condots',
                    CU,
                    'uniform float uDots;\nuniform float uAmp;\n',
                    `float r2 = dot(vG, vG);
float k = clamp(uDots - vI, 0.0, 1.0);
float pop = 1.0 + 1.2 * k * (1.0 - k) * 4.0;
float tw = 0.85 + 0.15 * sin(uTime * 3.0 + vL.x * 0.05);
float spike = exp(-abs(vG.x) * 22.0) * exp(-abs(vG.y) * 1.6) + exp(-abs(vG.y) * 22.0) * exp(-abs(vG.x) * 1.6);
float glow = exp(-r2 * 5.0 / pop);
float a = uAmp * k * tw * clamp(glow + spike + exp(-r2 * 50.0), 0.0, 1.0);
gl_FragColor = vec4(mix(vec3(0.12, 0.5, 1.0), vec3(1.0), clamp(exp(-r2 * 22.0) * 1.6 + spike * 0.7, 0.0, 1.0)), a);`,
                ),
            );
            // The lines: from the middle star to each halfway star (vI 0) and on to the tip star (vI 1), glowing white at the
            // core with a wide blue glow, drawn outwards as uDraw goes 0 to 2, with light pulsing out along them.
            pos = [];
            ag = [];
            ai = [];
            idx = [];
            for (let i = 0; i < 5; i++)
                [
                    [P[0], P[1 + 2 * i], 0],
                    [P[1 + 2 * i], P[2 + 2 * i], 1],
                ].forEach(([p0, p1, seg]) => {
                    const [x0, y0] = L(p0[0], p0[1]),
                        [x1, y1] = L(p1[0], p1[1]),
                        ln = Math.hypot(x1 - x0, y1 - y0),
                        HW = 15,
                        nx = (-(y1 - y0) / ln) * HW,
                        ny = ((x1 - x0) / ln) * HW,
                        b = pos.length / 3;
                    [
                        [x0 + nx, y0 + ny, 0, 1],
                        [x0 - nx, y0 - ny, 0, -1],
                        [x1 + nx, y1 + ny, 1, 1],
                        [x1 - nx, y1 - ny, 1, -1],
                    ].forEach(([x, y, u, v]) => {
                        pos.push(x, y, ZC - 1);
                        ag.push(u, v);
                        ai.push(seg);
                    });
                    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
                });
            const lines = new T.Mesh(
                glowGeo(pos, ag, ai, idx),
                glowMat(
                    'conlines',
                    CU,
                    'uniform float uDraw;\nuniform float uAmp;\n',
                    `float y = abs(vG.y), along = vI + vG.x;
float lit = clamp((uDraw - along) * 10.0, 0.0, 1.0);
float pulse = 0.8 + 0.3 * sin(along * 9.0 - uTime * 4.0);
float core = exp(-y * 9.0), halo = exp(-y * 2.6);
gl_FragColor = vec4(mix(vec3(0.15, 0.5, 1.0), vec3(1.0), clamp(core * 1.3, 0.0, 1.0)), clamp(uAmp * lit * pulse * (core + 0.6 * halo), 0.0, 1.0));`,
                ),
            );
            // The fringe: the night sky carrying on a little past the star's outer edge and fraying out into wisps that
            // drift outwards and curl, a few of its stars in them. One flat sheet over the star, cut by a distance-from-the-
            // star map (made once at half size): nothing inside (the body is there), nor in the narrow gaps between the
            // panes, which stay clear.
            const FM = 80,
                FQ = 2,
                fw = Math.ceil((SW + 2 * FM) / FQ),
                fh = Math.ceil((SH + 2 * FM) / FQ);
            // (Two-pass chamfer distances, in cells, to the cells seed() picks.)
            const chamfer = (seed) => {
                const D = new Float32Array(fw * fh);
                for (let i = 0; i < fw * fh; i++) D[i] = seed(i) ? 0 : 1e9;
                for (let j = 0; j < fh; j++)
                    for (let i = 0; i < fw; i++) {
                        let v = D[j * fw + i];
                        if (i > 0) v = Math.min(v, D[j * fw + i - 1] + 1);
                        if (j > 0) {
                            v = Math.min(v, D[(j - 1) * fw + i] + 1);
                            if (i > 0) v = Math.min(v, D[(j - 1) * fw + i - 1] + 1.414);
                            if (i < fw - 1) v = Math.min(v, D[(j - 1) * fw + i + 1] + 1.414);
                        }
                        D[j * fw + i] = v;
                    }
                for (let j = fh - 1; j >= 0; j--)
                    for (let i = fw - 1; i >= 0; i--) {
                        let v = D[j * fw + i];
                        if (i < fw - 1) v = Math.min(v, D[j * fw + i + 1] + 1);
                        if (j < fh - 1) {
                            v = Math.min(v, D[(j + 1) * fw + i] + 1);
                            if (i < fw - 1) v = Math.min(v, D[(j + 1) * fw + i + 1] + 1.414);
                            if (i > 0) v = Math.min(v, D[(j + 1) * fw + i - 1] + 1.414);
                        }
                        D[j * fw + i] = v;
                    }
                return D;
            };
            // Grown by GAP cells and shrunk back (a closing): gaps under about twice that across fill in.
            const GAP = 10,
                dIn = chamfer((i) => inPane((i % fw) * FQ + FQ / 2 - FM, Math.floor(i / fw) * FQ + FQ / 2 - FM));
            // The fringe is measured from the panes themselves; the gaps (filled by the closing but not panes: the cut lines,
            // open where they meet the outside between two arms) are kept clear, and the fringe thins near them.
            const dOut = chamfer((i) => dIn[i] > GAP),
                dist = dIn.slice(),
                dGap = chamfer((i) => dOut[i] > GAP && dIn[i] > 0),
                GM = 40;
            // Softened twice with a 3 x 3 average (but kept at 0 inside), so the chamfer's kinks don't show as steps.
            for (let pass = 0; pass < 2; pass++) {
                const src = dist.slice();
                for (let j = 1; j < fh - 1; j++)
                    for (let i = 1; i < fw - 1; i++) {
                        if (src[j * fw + i] === 0) continue;
                        let t = 0;
                        for (let dj = -1; dj <= 1; dj++)
                            for (let di = -1; di <= 1; di++) t += src[(j + dj) * fw + i + di];
                        dist[j * fw + i] = t / 9;
                    }
            }
            const closedAt = (x, y) => {
                const i = Math.floor((x + FM) / FQ),
                    j = Math.floor((y + FM) / FQ);
                return i >= 0 && j >= 0 && i < fw && j < fh && dOut[j * fw + i] > GAP;
            };
            const dc = document.createElement('canvas');
            dc.width = fw;
            dc.height = fh;
            const dg = dc.getContext('2d'),
                di = dg.createImageData(fw, fh);
            for (let i = 0; i < fw * fh; i++) {
                const v = Math.round(Math.min(255, (dist[i] * FQ * 255) / FM));
                di.data[i * 4] = v;
                di.data[i * 4 + 1] = Math.round(Math.min(255, (dGap[i] * FQ * 255) / GM));
                di.data[i * 4 + 3] = 255;
            }
            dg.putImageData(di, 0, 0);
            const dtex = new T.CanvasTexture(dc);
            dtex.flipY = false;
            const FU = { ...CU, uDist: { value: dtex } };
            const fx0 = -FM,
                fy0 = -FM,
                fx1 = SW + FM,
                fy1 = SH + FM;
            const fpos = [],
                fag = [];
            [
                [fx0, fy0],
                [fx1, fy0],
                [fx0, fy1],
                [fx1, fy1],
            ].forEach(([sx, sy]) => {
                const [x, y] = L(sx, sy);
                fpos.push(x, y, ZB + 2);
                fag.push(sx, sy);
            });
            const fringe = new T.Mesh(
                glowGeo(fpos, fag, [0, 0, 0, 0], [0, 1, 2, 1, 3, 2]),
                glowMat(
                    'confringe',
                    FU,
                    'uniform float uBody;\nuniform sampler2D uDist;\n' +
                        SKYGLSL +
                        `vec2 dAt2(vec2 p) { return texture2D(uDist, (p + ${FM}.0) / vec2(${fw * FQ}.0, ${fh * FQ}.0)).rg * vec2(${FM}.0, ${GM}.0); }\n`,
                    `vec2 dd = dAt2(vG);
float d = dd.x, dg = dd.y;
if (d < 1.0 || dg < 1.0) discard;
// Out from the middle (smooth everywhere, unlike the coarse map's slope); the wisps' pattern drifts that way and curls.
// (Two copies of the pattern, each sliding out a short way and fading as the other takes over, so the drift never
// runs far enough for small wobbles in the direction to tear it into streaks.)
vec2 nrm = normalize(vG - vec2(396.8, 400.2) + 0.001);
vec2 q = vG * 0.028;
q += 1.3 * vec2(vn(q * 0.8 + vec2(uTime * 0.17, 3.1)), vn(q * 0.8 + vec2(7.7, -uTime * 0.14)));
float f1 = fract(uTime * 0.12), f2 = fract(uTime * 0.12 + 0.5), w1 = 1.0 - abs(2.0 * f1 - 1.0);
vec2 q1 = q - nrm * f1 * 1.4, q2 = q - nrm * f2 * 1.4 + 5.3;
float wisp = w1 * (0.6 * vn(q1) + 0.4 * vn(q1 * 2.3 + 11.0)) + (1.0 - w1) * (0.6 * vn(q2) + 0.4 * vn(q2 * 2.3 + 11.0));
wisp = clamp(0.5 + (wisp - 0.5) * 1.5, 0.0, 1.0);
// Near a gap's mouth: shorter, and clear of it by a margin that follows the wisps, so the opening isn't a neat cut.
float gapK = smoothstep(1.0, 6.0 + 24.0 * wisp, dg);
float reach = (12.0 + 62.0 * wisp) * (0.55 + 0.45 * smoothstep(4.0, 38.0, dg)) * smoothstep(0.0, 0.7, uBody);
float e = d / max(reach, 1.0);
float a = (1.0 - smoothstep(0.15, 1.0, e)) * mix(1.0, smoothstep(0.32, 0.68, wisp), smoothstep(0.05, 0.5, e));
vec4 sk = sky(vG);
a = gapK * max(a * (1.0 - 0.3 * e), sk.a * smoothstep(0.35, 0.65, wisp) * (1.0 - smoothstep(0.8, 1.6, e)));
if (a < 0.004) discard;
// (Bluer as it thins, so it reads as the sky fading out, not grey over a pale page.)
vec3 col = mix(sk.rgb, max(sk.rgb, vec3(0.12, 0.38, 0.95)), (0.35 + 0.6 * smoothstep(0.05, 0.6, e)) * (1.0 - clamp(sk.a, 0.0, 1.0)));
gl_FragColor = vec4(col, uBody * a * clamp(0.82 + sk.a, 0.0, 1.0));`,
                ),
            );
            fringe.material.depthTest = false;
            // The edge line: a thin glinting line round the outer edge, between the star and its fringe; white at the core
            // with a blue glow, glints running round it and now and then a faint sparkle. aG: the angle round the middle (unwrapped along
            // each edge, so it runs on smoothly), and across.
            const epos = [],
                eag = [],
                eai = [],
                eidx = [],
                EW = 9;
            outer
                .filter(([x0, y0, x1, y1, nx, ny]) => !closedAt((x0 + x1) / 2 + nx * 10, (y0 + y1) / 2 + ny * 10))
                .forEach(([x0, y0, x1, y1, nx, ny]) => {
                    const a0 = Math.atan2(y0 - C[1], x0 - C[0]);
                    let a1 = Math.atan2(y1 - C[1], x1 - C[0]);
                    if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI;
                    else if (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
                    const b = epos.length / 3;
                    [
                        [x0, y0, a0],
                        [x1, y1, a1],
                    ].forEach(([sx, sy, an]) =>
                        [1, -1].forEach((v) => {
                            const [x, y] = L(sx + nx * EW * v, sy + ny * EW * v);
                            epos.push(x, y, ZB + 3);
                            eag.push(an, v);
                            eai.push(0);
                        }),
                    );
                    eidx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
                });
            const edge = new T.Mesh(
                glowGeo(epos, eag, eai, eidx),
                glowMat(
                    'conedge',
                    CU,
                    'uniform float uBody;\nfloat hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n',
                    `float y = abs(vG.y);
float core = exp(-y * y * 40.0), halo = exp(-y * 3.5);
float sweep = pow(0.5 + 0.5 * sin(vG.x * 3.0 - uTime * 1.4), 18.0) + 0.6 * pow(0.5 + 0.5 * sin(vG.x * 5.0 + uTime * 0.9 + 1.3), 24.0);
float spark = pow(hsh(vec2(floor(vG.x * 40.0), floor(uTime * 2.5))), 60.0);
float k = smoothstep(0.3, 1.0, uBody) * (0.35 + 1.4 * sweep + 0.35 * spark);
gl_FragColor = vec4(mix(vec3(0.3, 0.65, 1.0), vec3(1.0), clamp(core * (0.6 + sweep + spark), 0.0, 1.0)), clamp(k * (core + 0.45 * halo), 0.0, 1.0));`,
                ),
            );
            edge.material.depthTest = false;
            fringe.renderOrder = 54;
            edge.renderOrder = 56;
            lines.renderOrder = 71;
            dots.renderOrder = 72;
            fringe.frustumCulled = edge.frustumCulled = lines.frustumCulled = dots.frustumCulled = false;
            conG.add(fringe, edge, lines, dots);
            conG.visible = false;
            root.add(conG);
        }
        // Like the glint: shown (at no strength) on the first frame, so its shaders are built with the star's.
        let conWarm = true;
        const pieceAt = (x, y) => piece[Math.round(y) * SW + Math.round(x)];
        const tintPieces = (tint, nightGlass) =>
            meshes.forEach((m) => {
                const g = m.ag,
                    n = +nightGlass || 0,
                    src = n >= 0.5 ? m.baseN : m.base;
                g.globalCompositeOperation = 'copy';
                g.globalAlpha = n > 0 && n < 1 ? 1 - n : 1;
                g.drawImage(n >= 1 ? m.baseN : m.base, 0, 0);
                if (n > 0 && n < 1) {
                    g.globalCompositeOperation = 'lighter';
                    g.globalAlpha = n;
                    g.drawImage(m.baseN, 0, 0);
                }
                g.globalAlpha = 1;
                if (tint) {
                    g.globalCompositeOperation = 'color';
                    g.globalAlpha = tint[1];
                    g.fillStyle = tint[0];
                    g.fillRect(0, 0, m.art.width, m.art.height);
                    g.globalAlpha = 1;
                    g.globalCompositeOperation = 'destination-in';
                    g.drawImage(src, 0, 0);
                }
                g.globalCompositeOperation = 'source-over';
                m.tex.needsUpdate = true;
                m.layers.forEach((L) => {
                    L.g.globalCompositeOperation = 'copy';
                    L.g.drawImage(m.art, 0, 0);
                    L.g.globalCompositeOperation = 'destination-in';
                    L.g.drawImage(L.mask, 0, 0);
                    L.g.globalCompositeOperation = 'source-over';
                    L.tex.needsUpdate = true;
                });
            });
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

        // The splatter: the star is wiped clean in back-and-forth strokes, then it is painted as a splatter painting
        // is, one colour at a time, lightest first (the darker paint
        // sits on top, as in the relief), each colour a single flick of a brush across the star: every splat of that colour
        // lands as the flick sweeps over it, fast, and spreads out from its middle in a moment. All worked out offline
        // (scripts/make-splat.mjs): here it is only loaded, once the page is quiet.
        let splats = null,
            spLoading = false;
        const SPL_WIPE = 1.7,
            SPL_T0 = 1.9,
            SPL_FLY = 0.09;
        let SPL_LEN = 5;
        const loadSplats = () => {
            if (spLoading) return;
            spLoading = true;
            const img = new Image();
            Promise.all([
                fetch(SPLAT_DATA).then((r) => r.json()),
                new Promise((ok, no) => {
                    img.onload = ok;
                    img.onerror = no;
                    img.src = SPLAT_MAP;
                }),
            ])
                .then(([d]) => {
                    // (A new texture: the stand-in was made at another size, and a texture can't change size once on the GPU.)
                    const tx = new T.CanvasTexture(img);
                    tx.flipY = false;
                    U.uSpT.value = tx;
                    SPL_LEN = d.len;
                    splats = d.drops.map(([x, y, R, t0, j]) => {
                        const [fx, fy] = d.flicks[j],
                            k = piece[Math.min(SH - 1, y) * SW + Math.min(SW - 1, x)];
                        // In from the side the flick starts from, a little scattered.
                        return {
                            x,
                            y,
                            R,
                            t0,
                            col: d.colours[j],
                            k: k < 0 ? 0 : k,
                            ox: -fx + rand(-0.25, 0.25),
                            oy: fy + rand(-0.25, 0.25),
                        };
                    });
                })
                .catch(() => {
                    spLoading = false;
                });
        };

        // The blobs in flight: a few discs reused, each coming in from in front of the star and off to one side and landing
        // where its splat starts (perspective shrinks it as it nears the glass). Shown at no strength on the first frame, so
        // the shader is built then.
        const blobPool = [];
        for (let i = 0; i < 16; i++) {
            const bu = { uTime: U.uTime, uCol: { value: new T.Color() }, uA: { value: 0 }, uSeed: { value: i * 1.7 } };
            const bm = new T.Mesh(
                glowGeo(
                    [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0],
                    [-1, -1, 1, -1, -1, 1, 1, 1],
                    [0, 0, 0, 0],
                    [0, 1, 2, 1, 3, 2],
                ),
                glowMat(
                    'splatblob',
                    bu,
                    'uniform vec3 uCol;\nuniform float uA;\nuniform float uSeed;\n',
                    `// A wet blob of paint, wobbling as it flies, with a small glint.
float an = atan(vG.y, vG.x), r = length(vG) / (0.88 + 0.06 * sin(3.0 * an + uTime * 17.0 + uSeed) + 0.04 * sin(5.0 * an - uTime * 23.0 + uSeed * 2.0));
vec2 hp = vG - vec2(-0.3, 0.32);
float a = smoothstep(1.0, 0.9, r) * uA, hl = exp(-dot(hp, hp) * 70.0);
gl_FragColor = vec4(mix(uCol, vec3(1.0), hl * 0.55), a);`,
                ),
            );
            bm.material.depthTest = false;
            bm.renderOrder = 80;
            bm.frustumCulled = false;
            bm.visible = false;
            root.add(bm);
            blobPool.push({ m: bm, u: bu });
        }
        let blobWarm = true;

        // The topmost paint of the top point (things placed at random keep clear of the top point).
        let topY = 60;
        find: for (let y = 0; y < 300; y++)
            for (let x = 382; x <= 412; x++)
                if (painted(x, y) && painted(x, y + 6)) {
                    topY = y;
                    break find;
                }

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
        const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.9, ...o });
        const canvasTex = (cw, ch, paint) => {
            const c = document.createElement('canvas');
            c.width = cw;
            c.height = ch;
            paint(c.getContext('2d'), cw, ch);
            const tx = new T.CanvasTexture(c);
            tx.colorSpace = T.SRGBColorSpace;
            tx.wrapS = tx.wrapT = T.RepeatWrapping;
            return tx;
        };
        // Wrapping paper.
        const paperTex = (base, motif, col2) =>
            canvasTex(128, 128, (g, cw, ch) => {
                g.fillStyle = base;
                g.fillRect(0, 0, cw, ch);
                g.fillStyle = g.strokeStyle = col2;
                if (motif === 'stripes') {
                    g.lineWidth = 9;
                    for (let i = -cw; i < cw * 2; i += 30) {
                        g.beginPath();
                        g.moveTo(i, 0);
                        g.lineTo(i + ch, ch);
                        g.stroke();
                    }
                }
                if (motif === 'dots')
                    for (let y = 8; y < ch; y += 21)
                        for (let x = (y / 21) % 2 ? 18 : 8; x < cw; x += 21) {
                            g.beginPath();
                            g.arc(x, y, 4.5, 0, Math.PI * 2);
                            g.fill();
                        }
                if (motif === 'stars')
                    for (let y = 16; y < ch; y += 32)
                        for (let x = (y / 32) % 2 ? 32 : 16; x < cw; x += 32) {
                            g.beginPath();
                            for (let k = 0; k < 10; k++) {
                                const r = k % 2 ? 3.2 : 8,
                                    a = (k / 10) * Math.PI * 2 - Math.PI / 2;
                                g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
                            }
                            g.fill();
                        }
            });
        // A present: the box, a ribbon that goes right round it both ways, a bow with tails, and a cap of snow.
        // A prop that never moves, made of many small meshes, drawn as one mesh per material: far fewer draw calls (the
        // presents and the sapling were most of Christmas's 478). Only plain indexed geometry is merged; anything else stays.
        const bake = (grp) => {
            grp.updateMatrixWorld(true);
            const inv = grp.matrixWorld.clone().invert(),
                buckets = new Map(),
                out = new T.Group();
            grp.traverse((o) => {
                if (!o.isMesh) return;
                const g = o.geometry,
                    names = Object.keys(g.attributes).sort().join();
                if (!g.index || names !== 'normal,position,uv' || Array.isArray(o.material)) {
                    const m = o.clone();
                    m.matrixAutoUpdate = false;
                    m.matrix.copy(inv).multiply(o.matrixWorld);
                    out.add(m);
                    return;
                }
                const list = buckets.get(o.material) || [];
                list.push([g, inv.clone().multiply(o.matrixWorld)]);
                buckets.set(o.material, list);
            });
            buckets.forEach((list, mat) => {
                let nv = 0,
                    ni = 0;
                list.forEach(([g]) => {
                    nv += g.attributes.position.count;
                    ni += g.index.count;
                });
                const pos = new Float32Array(nv * 3),
                    nor = new Float32Array(nv * 3),
                    uv = new Float32Array(nv * 2),
                    idx = new Uint32Array(ni);
                const v = new T.Vector3(),
                    nm = inv.clone();
                let ov = 0,
                    oi = 0;
                list.forEach(([g, mx]) => {
                    nm.copy(mx).invert().transpose();
                    const P = g.attributes.position,
                        N = g.attributes.normal,
                        U = g.attributes.uv,
                        I = g.index;
                    for (let i = 0; i < P.count; i++) {
                        v.fromBufferAttribute(P, i).applyMatrix4(mx);
                        pos.set([v.x, v.y, v.z], (ov + i) * 3);
                        v.fromBufferAttribute(N, i).transformDirection(nm);
                        nor.set([v.x, v.y, v.z], (ov + i) * 3);
                        uv[(ov + i) * 2] = U.getX(i);
                        uv[(ov + i) * 2 + 1] = U.getY(i);
                    }
                    for (let i = 0; i < I.count; i++) idx[oi + i] = I.getX(i) + ov;
                    ov += P.count;
                    oi += I.count;
                });
                const geo = new T.BufferGeometry();
                geo.setAttribute('position', new T.BufferAttribute(pos, 3));
                geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
                geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
                geo.setIndex(new T.BufferAttribute(idx, 1));
                const m = new T.Mesh(geo, mat);
                m.castShadow = true;
                out.add(m);
            });
            return out;
        };

        const makePresent = ([bw, bh, bd, base, motif, col2, rib]) => {
            const grp = new T.Group();
            const tex = paperTex(base, motif, col2);
            tex.repeat.set(bw / 70, bh / 70);
            const body = new T.Mesh(new T.BoxGeometry(bw, bh, bd), std(0xffffff, { map: tex, roughness: 0.7 }));
            body.position.y = bh / 2;
            const rw = Math.max(5, bw * 0.13),
                ribMat = std(rib, { roughness: 0.35, metalness: 0.1 });
            const band1 = new T.Mesh(new T.BoxGeometry(bw + 1.4, bh + 1.4, rw), ribMat);
            const band2 = new T.Mesh(new T.BoxGeometry(rw, bh + 1.4, bd + 1.4), ribMat);
            band1.position.y = band2.position.y = bh / 2;
            const bowR = rw * 1.5;
            const loopGeo = new T.TorusGeometry(bowR, rw * 0.26, 10, 28);
            [-1, 1].forEach((sd) => {
                const loop = new T.Mesh(loopGeo, ribMat);
                loop.scale.set(1, 0.72, 1);
                loop.position.set(sd * bowR * 0.95, bh + bowR * 0.62, 0);
                loop.rotation.set(0, sd * 0.45, sd * 0.42);
                const tail = new T.Mesh(new T.BoxGeometry(rw * 0.85, 0.9, bowR * 1.7), ribMat);
                tail.position.set(sd * rw * 0.6, bh + 1.4, bowR * 0.75 * sd);
                tail.rotation.y = sd * 0.5;
                grp.add(loop, tail);
            });
            const knot = new T.Mesh(new T.SphereGeometry(rw * 0.6, 16, 12), ribMat);
            knot.position.y = bh + rw * 0.4;
            const cap = new T.Mesh(
                fluff(new T.SphereGeometry(1, 24, 12), 0.04),
                std(0xffffff, { roughness: 1, emissive: 0x1c2026 }),
            );
            cap.scale.set(bw * 0.4, 3.2, bd * 0.4);
            cap.position.set(-bw * 0.12, bh + 1, bd * 0.08);
            grp.add(body, band1, band2, knot, cap);
            return grp;
        };
        const snowMat = std(0xffffff, { roughness: 0.95, emissive: 0x141a22 });
        const treeBend = { value: 0 };
        // A sad little sapling: spindly and nearly bare, thin branches reaching up with a little fan of needles at each tip,
        // a dusting of snow, a top that bows right over, and one red bauble weighing down the branch below it.
        const makeSapling = () => {
            const grp = new T.Group();
            const bark = std(0x6b4a2e, { roughness: 1 }),
                needles = std(0x3f7a3a, { roughness: 0.85 }),
                tsnow = snowMat.clone();
            // In a blizzard the whole tree bends with the wind, more the higher up it is (in the shader: it is baked into one
            // mesh per material).
            [bark, needles, tsnow].forEach((m) => {
                m.onBeforeCompile = (sh) => {
                    sh.uniforms.uBend = treeBend;
                    sh.vertexShader =
                        'uniform float uBend;\n' +
                        sh.vertexShader.replace(
                            '#include <begin_vertex>',
                            '#include <begin_vertex>\n  float bh = clamp(position.y / 190.0, 0.0, 1.4);\n  transformed.x += uBend * 46.0 * bh * bh;\n  transformed.y -= uBend * uBend * 10.0 * bh * bh * bh;',
                        );
                };
            });
            const H = 190;
            // The trunk: one smooth bend, nearly straight low down, bowing over more and more towards the top.
            const trunk = [new T.Vector3(0, 0, 0)],
                dirs = [],
                cum = [0];
            const SEGS = [
                [0.3, 0.0],
                [0.13, 0.06],
                [0.11, 0.14],
                [0.1, 0.22],
                [0.1, 0.3],
                [0.09, 0.36],
                [0.09, 0.4],
                [0.08, 0.42],
            ];
            let lean = 0.03;
            SEGS.forEach(([f, bend], i) => {
                lean += bend;
                const dir = new T.Vector3(Math.sin(lean), Math.cos(lean), 0.06).normalize(),
                    len = H * f;
                const a0 = trunk[i],
                    a1 = a0.clone().addScaledVector(dir, len);
                const r0 = 2.8 - 2.0 * cum[i],
                    r1 = 2.8 - 2.0 * (cum[i] + f);
                const seg = new T.Mesh(new T.CylinderGeometry(r1, r0, len, 6), bark);
                seg.position.copy(a0).lerp(a1, 0.5);
                seg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
                grp.add(seg);
                if (i) {
                    const j = new T.Mesh(new T.SphereGeometry(r0, 8, 6), bark);
                    j.position.copy(a0);
                    grp.add(j);
                }
                trunk.push(a1);
                dirs.push(dir);
                cum.push(cum[i] + f);
            });
            const at = (u) => {
                for (let i = 0; i < SEGS.length; i++)
                    if (u <= cum[i + 1]) return trunk[i].clone().lerp(trunk[i + 1], (u - cum[i]) / SEGS[i][0]);
                return trunk[trunk.length - 1].clone();
            };
            // A fan of needles: thin strands splayed from the tip.
            const fan = (size, snow) => {
                const f = new T.Group();
                for (let i = 0; i < 9; i++) {
                    const sp = -0.85 + (i / 8) * 1.7,
                        L = size * (0.75 + 0.3 * Math.sin(i * 2.3));
                    const n = new T.Mesh(new T.CylinderGeometry(0.35, 0.6, L, 4), needles);
                    n.geometry.translate(0, L / 2, 0);
                    n.rotation.set(0.25 * Math.sin(i * 1.7), 0, -Math.PI / 2 + sp);
                    f.add(n);
                }
                if (snow) {
                    const sn = new T.Mesh(fluff(new T.SphereGeometry(size * 0.3, 12, 8), 0.5), tsnow);
                    sn.scale.set(1.5, 0.45, 1);
                    sn.position.set(size * 0.35, size * 0.12, 0);
                    f.add(sn);
                }
                return f;
            };
            // Branches: [height up the trunk, turn round it, rise from level, length, snow?]
            const branches = [
                [0.24, 0.3, 0.55, 40, true],
                [0.33, 3.3, 0.5, 36, false],
                [0.46, 2.6, 0.6, 32, true],
                [0.55, 0.2, 0.55, 30, false],
                [0.72, 3.4, 0.6, 22, true],
            ];
            branches.forEach(([u, turn, rise, len, snow]) => {
                const b = new T.Group(),
                    arm = new T.Group();
                b.position.copy(at(u));
                b.rotation.y = turn;
                arm.rotation.z = rise;
                const twig = new T.Mesh(new T.CylinderGeometry(0.55, 1, len, 5), bark);
                twig.rotation.z = -Math.PI / 2;
                twig.position.x = len / 2;
                const tip = fan(len * 0.42, snow);
                tip.position.x = len;
                arm.add(twig, tip);
                b.add(arm);
                grp.add(b);
            });
            // The bowed tip: a fan pointing the way the top bends.
            const tipDir = dirs[dirs.length - 1],
                top = fan(16, true);
            top.position.copy(trunk[trunk.length - 1]);
            top.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), tipDir);
            grp.add(top);
            // The highest branch carries the bauble, and droops under it.
            const bb = new T.Group(),
                barm = new T.Group(),
                blen = 32;
            bb.position.copy(at(0.66));
            bb.rotation.y = 0.7;
            barm.rotation.z = -0.15;
            const btw = new T.Mesh(new T.CylinderGeometry(0.5, 0.9, blen, 5), bark);
            btw.rotation.z = -Math.PI / 2;
            btw.position.x = blen / 2;
            const btip = fan(12, false);
            btip.position.x = blen;
            btip.rotation.z = -0.55;
            const bx = blen * 0.82;
            // The bauble hangs from its own pivot, so it can swing (kept out of the baked mesh).
            const pend = new T.Group();
            pend.position.set(bx, 0, 0);
            const string = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 8, 4), std(0xc9a640));
            string.position.set(0, -4, 0);
            const bauble = new T.Mesh(
                new T.SphereGeometry(8.5, 20, 14),
                std(0xc81e2a, { roughness: 0.25, metalness: 0.3 }),
            );
            bauble.position.set(0, -16, 0);
            const cap = new T.Mesh(
                new T.CylinderGeometry(2.2, 2.2, 3, 8),
                std(0xd4b24c, { roughness: 0.4, metalness: 0.6 }),
            );
            cap.position.set(0, -8, 0);
            pend.add(string, bauble, cap);
            barm.add(btw, btip, pend);
            grp.userData.pend = pend;
            bb.add(barm);
            grp.add(bb);
            grp.traverse((o) => {
                if (o.isMesh) o.castShadow = true;
            });
            return grp;
        };

        const makeSnowman = (party = false) => {
            // Hand-made: three balls not quite stacked straight, the whole thing leaning a little,
            // twig arms at odd angles, and a battered top hat (at New Year, a party hat instead).
            const grp = new T.Group(),
                body = new T.Group();
            grp.add(body);
            body.rotation.set(0.03, -0.22, 0.13);
            const r1 = 52,
                r2 = 38,
                r3 = 27,
                y1 = r1 * 0.92,
                y2 = y1 + r1 * 0.78 + r2 * 0.72,
                y3 = y2 + r2 * 0.8 + r3 * 0.78;
            const balls = [
                [r1, 0, y1, 0, 0],
                [r2, 6, y2, -3, 0.12],
                [r3, -3, y3, 4, -0.1],
            ].map(([r, x, y, z, ry]) => {
                const g = new T.Group();
                g.position.set(x, y, z);
                g.rotation.y = ry;
                g.add(new T.Mesh(fluff(new T.SphereGeometry(r, 40, 28), 1.2), snowMat));
                body.add(g);
                return g;
            });
            const [, mid, head] = balls;
            const coal = std(0x18181c, { roughness: 0.6 });
            const on = (g, r, dx, dy, size) => {
                const d = new T.Vector3(dx, dy, 1).normalize();
                const m = new T.Mesh(new T.SphereGeometry(size, 10, 8), coal);
                m.position.set(d.x * r, d.y * r, d.z * r);
                g.add(m);
            };
            [
                [-0.3, 0.42, 3.4],
                [0.34, 0.38, 3.1],
            ].forEach(([dx, dy, sz]) => on(head, r3, dx, dy, sz));
            for (let i = 0; i < 5; i++)
                on(head, r3, -0.34 + i * 0.17, -0.1 - 0.1 * Math.sin((i / 4) * Math.PI) + (i === 3 ? 0.03 : 0), 2.1);
            [
                [0.04, 0.44],
                [-0.02, 0.1],
                [0.05, -0.25],
            ].forEach(([dx, dy]) => on(mid, r2, dx, dy, 3.6));
            const nose = new T.Mesh(new T.ConeGeometry(5.5, 34, 16), std(0xe67e22, { roughness: 0.7 }));
            nose.geometry.rotateX(Math.PI / 2);
            nose.position.set(4, 3, r3 + 14);
            nose.rotation.set(0.08, 0.3, 0);
            head.add(nose);
            // Arms: fairly straight twigs, one higher and flatter than the other, each with a single small fork.
            const twig = std(0x5a3c22, { roughness: 1 });
            [
                [-1, 1.28, 0.25, 76],
                [1, 1.02, -0.2, 68],
            ].forEach(([sd, ang, fwd, len]) => {
                const arm = new T.Group();
                const main = new T.Mesh(new T.CylinderGeometry(1.7, 3, len, 6), twig);
                main.position.y = len / 2;
                main.rotation.z = sd * 0.04;
                const br = new T.Mesh(new T.CylinderGeometry(0.9, 1.4, 18, 5), twig);
                br.position.set(-sd * 4, len * 0.74, 0);
                br.rotation.z = sd * 0.55;
                arm.add(main, br);
                arm.position.set(sd * r2 * 0.86, 6 + (sd < 0 ? 4 : -2), -3);
                arm.rotation.set(fwd, 0, -sd * ang);
                mid.add(arm);
            });
            const scarfMat = std(0xa8262c, { roughness: 1 });
            const scarf = new T.Mesh(new T.TorusGeometry(r3 * 0.68, 6.5, 12, 36), scarfMat);
            scarf.rotation.x = Math.PI / 2 - 0.12;
            scarf.rotation.y = 0.1;
            scarf.position.y = -r3 * 0.9;
            const tail = new T.Mesh(new T.BoxGeometry(13, 44, 4), scarfMat);
            tail.geometry.translate(0, -20, 0);
            tail.position.set(10, -r3 * 0.95, r3 * 0.68);
            head.add(scarf, tail);
            if (party) {
                // A striped party hat at a jaunty angle, with a pompom, big enough to sit down over the top of his head.
                const stripes = canvasTex(256, 256, (g, cw, ch) => {
                    g.fillStyle = '#f2c230';
                    g.fillRect(0, 0, cw, ch);
                    g.fillStyle = '#d6336c';
                    for (let i = -4; i < 8; i++) {
                        g.beginPath();
                        g.moveTo(i * 48, 0);
                        g.lineTo(i * 48 + 24, 0);
                        g.lineTo(i * 48 + 24 + 90, ch);
                        g.lineTo(i * 48 + 90, ch);
                        g.fill();
                    }
                    g.fillStyle = '#ffffff';
                    for (let i = 0; i < 26; i++) {
                        g.beginPath();
                        g.arc((i * 71) % cw, (i * 113) % ch, 5, 0, Math.PI * 2);
                        g.fill();
                    }
                });
                const hat = new T.Group();
                const cone = new T.Mesh(
                    new T.ConeGeometry(23, 62, 36, 1, true),
                    std(0xffffff, { map: stripes, roughness: 0.6, side: T.DoubleSide }),
                );
                cone.position.y = 31;
                const pom = new T.Mesh(fluff(new T.SphereGeometry(8, 16, 12), 1), std(0xf4f1ea, { roughness: 1 }));
                pom.position.y = 63;
                const trim = new T.Mesh(new T.TorusGeometry(23, 3.2, 8, 32), std(0x3a7de0, { roughness: 0.8 }));
                trim.rotation.x = Math.PI / 2;
                hat.add(cone, pom, trim);
                hat.position.set(-2, r3 * 0.6, 0);
                hat.rotation.set(-0.12, 0, 0.26);
                head.add(hat);
                grp.scale.setScalar(1.22);
                grp.userData.tail = tail;
                return grp;
            }
            // The top hat, tipped back and to one side.
            const felt = std(0x1c1c22, { roughness: 0.75 });
            const hat = new T.Group();
            const brim = new T.Mesh(new T.CylinderGeometry(29, 29, 3, 32), felt);
            const crown = new T.Mesh(new T.CylinderGeometry(18, 19.5, 36, 28), felt);
            crown.position.y = 19;
            const band = new T.Mesh(new T.CylinderGeometry(19.8, 19.8, 7, 28), std(0x8a1f24, { roughness: 0.8 }));
            band.position.y = 5.5;
            hat.add(brim, crown, band);
            hat.position.set(2, r3 * 0.82, -2);
            hat.rotation.set(-0.14, 0.3, 0.16);
            head.add(hat);
            grp.scale.setScalar(1.22);
            grp.userData.tail = tail;
            return grp;
        };
        // A bank of snow across the ground: barely there on the left, building up to the right, with soft
        // wind ripples on it.
        const makeBank = (W, Dz) => {
            const geo = new T.PlaneGeometry(W, Dz, 220, 90);
            geo.rotateX(-Math.PI / 2);
            const pos = geo.attributes.position,
                col = new Float32Array(pos.count * 4);
            for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i),
                    z = pos.getZ(i),
                    u = x / (W / 2),
                    v = z / (Dz / 2);
                const e = smooth((1 - u * u * 0.85 - v * v) * 1.8);
                // The crest wanders a little front to back, so it is not a straight ridge.
                const wob = 0.08 * Math.sin(z * 0.021 + 1.3) + 0.05 * Math.sin(z * 0.047 + 4.1);
                const ramp = Math.pow(smooth((u + 0.05 + wob) / 0.85), 2.6),
                    tail = smooth((1.02 - u) / 0.42);
                const swell = 1 + 0.12 * Math.sin(u * 5.3 + z * 0.012) * Math.sin(z * 0.03 + u * 2);
                let rip = 0;
                for (const [a, k] of [
                    [-0.12, 0.7],
                    [0.14, 1],
                    [0.38, 0.8],
                ]) {
                    const d = (x - (a * (W / 2) + 0.28 * z + 6 * Math.sin(z * 0.025 + a * 7))) / 38;
                    rip += k * Math.exp(-d * d * (d < 0 ? 0.6 : 1.4));
                }
                // A smaller hump of snow on the way, before the big crest.
                const hd = (x - (0.1 * (W / 2) + 0.28 * z + 8 * Math.sin(z * 0.02 + 2))) / 58;
                const hump = Math.exp(-hd * hd * (hd < 0 ? 0.55 : 1.3)) * smooth((v + 1) / 0.5) * smooth((1 - v) / 0.5);
                const hy = (104 * ramp * tail * swell + 40 * hump + 7 * rip * smooth((u + 0.3) / 0.4) * tail + 1.5) * e;
                pos.setY(i, hy);
                col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1;
                // Where it is barely raised it fades out, so it rises out of the snow under it rather than sitting on it.
                col[i * 4 + 3] = smooth(e * 2.2) * smooth((hy - 2) / 16);
            }
            geo.setAttribute('color', new T.BufferAttribute(col, 4));
            geo.computeVertexNormals();
            // (Where it has faded right out it is dropped, so it can't hide the presents behind an invisible edge.)
            const m = new T.Mesh(
                geo,
                std(0xdbe5f1, {
                    roughness: 1,
                    vertexColors: true,
                    transparent: true,
                    alphaTest: 0.12,
                    envMapIntensity: 0.25,
                }),
            );
            m.rotation.x = 0.1;
            m.userData.bank = true;
            return m;
        };
        const eggTex = ([c0, c1]) =>
            canvasTex(256, 128, (g, cw, ch) => {
                g.fillStyle = c0;
                g.fillRect(0, 0, cw, ch);
                g.strokeStyle = c1;
                g.lineWidth = 9;
                g.lineJoin = 'round';
                g.beginPath();
                for (let x = 0; x <= cw; x += 16) g.lineTo(x, ch * 0.52 + ((x / 16) % 2 ? -9 : 9));
                g.stroke();
                g.fillStyle = c1;
                for (let x = 10; x < cw; x += 32) {
                    g.beginPath();
                    g.arc(x, ch * 0.78, 5, 0, Math.PI * 2);
                    g.fill();
                    g.beginPath();
                    g.arc(x + 16, ch * 0.28, 4, 0, Math.PI * 2);
                    g.fill();
                }
            });
        const makeEgg = (cols, size) => {
            const pts = [];
            for (let i = 0; i <= 24; i++) {
                const th = (i / 24) * Math.PI;
                pts.push(
                    new T.Vector2(
                        Math.max(0.001, Math.sin(th) * 38 * (1 + 0.13 * Math.cos(th))),
                        (1 - Math.cos(th)) * 50,
                    ),
                );
            }
            const m = new T.Mesh(new T.LatheGeometry(pts, 40), std(0xffffff, { map: eggTex(cols), roughness: 0.45 }));
            const grp = new T.Group();
            grp.add(m);
            grp.scale.setScalar(size);
            return grp;
        };
        // What stands on the ground for each look, built when the look changes: [object, screen x, depth, shadow radius].
        let props = [];
        // Grouped on the left: a back row, a front row and one off to the side; one stacked on another.
        const PRESENT_SET = [
            [20, 0.1, [58, 42, 50, '#b3202a', 'stripes', '#d94a4a', '#f2d06b'], 0.45],
            [105, 0.1, [50, 62, 50, '#1f6e43', 'stars', '#f2d06b', '#d63a3a'], -0.35],
            [185, 0.1, [44, 34, 44, '#d6a531', 'stripes', '#f5e0a0', '#1f6e43'], 0.2],
            [55, 0.8, [58, 40, 50, '#3a5fb0', 'dots', '#e9eef3', '#f0f0f0'], 0.6],
            [140, 0.8, [36, 48, 36, '#b3202a', 'stars', '#f6e7b0', '#e9eef3'], -0.15],
            [220, 0.8, [40, 30, 40, '#6b3fa0', 'dots', '#f2d06b', '#f2d06b'], 0.35],
            [268, 0.45, [30, 26, 30, '#c9ced6', 'stripes', '#eef1f5', '#b3202a'], -0.5],
        ];
        const buildProps = (lk) => {
            propRoot.children.slice().forEach((c) => propRoot.remove(c));
            props = [];
            const place = (obj, sxStar, depth, shadow, lift = 0, zk = 40) => {
                const sx = X(sxStar),
                    sy = groundAt(sx, depth),
                    [wx, wy] = toWorld(sx, sy);
                obj.position.set(wx, wy + lift, depth * zk);
                propRoot.add(obj);
                props.push({ obj, sx, sy, shadow, lift });
            };
            // The same drift in every snowy scene, so nothing shifts between them.
            if (lk === 'winter' || lk === 'christmas' || lk === 'midwinter' || lk === 'newyear')
                place(makeBank(800, 500), 570, 0.15, 0);
            // Sticking out of the drift on the right: its foot is buried. (Also at Midwinter and New Year.)
            if (lk === 'christmas' || lk === 'newyear' || lk === 'midwinter') {
                const sap = makeSapling(),
                    pend = sap.userData.pend;
                sap.updateMatrixWorld(true);
                const pivot = new T.Vector3().setFromMatrixPosition(pend.matrixWorld),
                    hang = new T.Quaternion();
                pend.getWorldQuaternion(hang);
                pend.parent.remove(pend);
                const tree = bake(sap),
                    pg = new T.Group();
                pend.position.set(0, 0, 0);
                pend.quaternion.copy(hang);
                // The swing is about the tree's z axis (side to side as we see it), whatever way the branch points.
                const sw = new T.Group();
                sw.add(pend);
                pg.add(sw);
                pg.position.copy(pivot);
                tree.add(pg);
                tree.userData.sway = { pg, sw, pivot, ang: 0, vel: 0 };
                tree.scale.setScalar(2.1);
                tree.rotation.y = -0.4;
                place(tree, 800, 0.12, 0, 4);
            }
            if (lk === 'winter') place(makeSnowman(), 25, 0.15, 42);
            if (lk === 'newyear') place(makeSnowman(true), 25, 0.15, 42);
            // On Boxing Day the presents have been opened.
            const boxing = new Date().getMonth() === 11 && new Date().getDate() === 26;
            if (lk === 'christmas' && !boxing)
                PRESENT_SET.forEach(([x, dep, spec, rot, on]) => {
                    const g = bake(makePresent(spec));
                    g.rotation.y = rot;
                    g.scale.setScalar(1.8);
                    place(g, 150 + (x - 150) * 1.38, dep, on ? 0 : spec[0] * s * 1.38, (on || 0) * 1.8, 120);
                });
            if (lk === 'stpatrick') {
                // The pot of gold at the rainbow's foot: an iron cauldron on three stubby legs, heaped with gold coins.
                const pot = new T.Group(),
                    iron = std(0x2a2a30, { roughness: 0.7, metalness: 0.2, emissive: 0x16161c }),
                    gold = std(0xf6c63a, { roughness: 0.45, metalness: 0.35, emissive: 0x6a4a00 });
                const prof = [
                    [0, 2],
                    [22, 3],
                    [36, 10],
                    [44, 24],
                    [45, 36],
                    [41, 47],
                    [35, 52],
                    [37, 55],
                    [41, 57],
                    [41, 60],
                    [34, 60],
                    [31, 55],
                ].map(([r, yy]) => new T.Vector2(r, yy));
                const body = new T.Mesh(new T.LatheGeometry(prof, 40), iron);
                pot.add(body);
                for (let l = 0; l < 3; l++) {
                    const leg = new T.Mesh(new T.CylinderGeometry(3.5, 5, 10, 8), iron);
                    const a = (l / 3) * Math.PI * 2 + 0.5;
                    leg.position.set(Math.cos(a) * 24, 1, Math.sin(a) * 24);
                    pot.add(leg);
                }
                // The heap: a low mound in a deeper gold, almost hidden under coins lying every which way on it, two golds so
                // the coins read as coins and not as a smooth yellow lid.
                const gold2 = std(0xc9921c, { roughness: 0.5, metalness: 0.35, emissive: 0x4a3000 });
                const heap = new T.Mesh(new T.SphereGeometry(41, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold2);
                heap.scale.set(1, 0.58, 1);
                heap.position.y = 54;
                pot.add(heap);
                const coinGeo = new T.CylinderGeometry(5.5, 5.5, 1.6, 16);
                const coin = (x2, y2, z2, rx, rz, m = gold) => {
                    const c = new T.Mesh(coinGeo, m);
                    c.position.set(x2, y2, z2);
                    c.rotation.set(rx, rand(0, 3), rz);
                    pot.add(c);
                };
                const top = (r) => 54 + 0.58 * Math.sqrt(Math.max(0, 41 * 41 - r * r));
                // Piled on the heap, in two loose layers, each coin tipped to the slope where it lies.
                for (let c = 0; c < 130; c++) {
                    const a = rand(0, 6.3),
                        r = 41 * Math.sqrt(Math.random()),
                        sl = Math.atan((0.58 * r) / Math.sqrt(Math.max(1, 41 * 41 - r * r)));
                    coin(
                        Math.cos(a) * r,
                        top(r) + rand(-0.5, 2.5),
                        Math.sin(a) * r,
                        Math.sin(a) * sl + rand(-0.35, 0.35),
                        -Math.cos(a) * sl + rand(-0.35, 0.35),
                        c % 3 ? gold : gold2,
                    );
                }
                // Spilling over the lip at the front: coins leaning out over the rim, one or two hanging off it.
                for (let c = 0; c < 18; c++) {
                    const a = rand(0.3, 2.8),
                        r = rand(38, 44);
                    coin(
                        Math.cos(a) * r,
                        rand(57, 62),
                        Math.sin(a) * r,
                        Math.sin(a) * rand(0.5, 1.1),
                        -Math.cos(a) * rand(0.5, 1.1),
                    );
                }
                // Scattered round its feet, mostly on the grass side (it stands near the grass's edge), and two small stacks.
                for (let c = 0; c < 22; c++) {
                    const a = rand(-0.4, 3.5),
                        r = Math.cos(a) > 0.2 ? rand(44, 54) : rand(46, 90);
                    coin(
                        Math.cos(a) * r,
                        rand(0.5, 3),
                        Math.sin(a) * r * 0.8 + 10,
                        rand(-0.25, 0.25),
                        rand(-0.25, 0.25),
                        c % 4 ? gold : gold2,
                    );
                }
                [
                    [-58, 30, 4],
                    [-30, 52, 3],
                ].forEach(([x2, z2, n]) => {
                    for (let k = 0; k < n; k++) coin(x2 + rand(-1, 1), 1 + k * 1.7, z2 + rand(-1, 1), 0, 0);
                });
                // Merged into one mesh per material (a couple of hundred coins would otherwise be as many draws, twice over
                // with the shadows: the main cost of this scene on a phone).
                const potB = bake(pot);
                potB.traverse((o) => {
                    if (o.isMesh) o.castShadow = true;
                });
                potB.userData.pot = { k: 0 };
                potB.scale.setScalar(0.001);
                place(potB, 397 + (grx * 0.86 - 3 * 9 * s * 1.6) / s, 0.3, 44 * s, 0, 40);
            }
            if (lk === 'easter')
                [
                    [300, 872, 0, 1.0, 0.6, -0.12],
                    [660, 862, 1, 0.85, 1.0, 0.2],
                    [110, 880, 2, 0.75, 1.3, 0.35],
                    [470, 896, 3, 0.7, 1.6, -0.3],
                ].forEach(([x, y, ci, size, d, tilt]) => {
                    const egg = makeEgg(EGGS[ci], size);
                    egg.userData = { pop: d, tilt, size };
                    const sx = X(x),
                        sy = Y(y),
                        [wx, wy] = toWorld(sx, sy);
                    egg.position.set(wx, wy, (y - 870) * 3);
                    egg.rotation.y = rand(-0.8, 0.8);
                    propRoot.add(egg);
                    props.push({ obj: egg, sx, sy, shadow: 26 * size, egg: true });
                });
        };
        let lastPropT = 0;
        const stepProps = (t, on) => {
            const dtP = Math.min(0.05, Math.max(0, t - lastPropT));
            lastPropT = t;
            const lit = 1 - 0.55 * night * (look === 'midwinter' ? 0.3 : 1);
            propHemi.intensity = 0.7 * lit;
            propKey.intensity = 1.9 * lit;
            // The snow on the snowman and the tree goes a little grey at night, a touch less than the drift so he still shows.
            snowMat.color.setScalar(1 - 0.3 * night * (look === 'midwinter' ? 0.3 : 1));
            props.forEach((p) => {
                // The snowbank goes blue-grey at night like the snow under it.
                if (p.obj.userData.bank) {
                    const dk = 1 - 0.4 * night * (look === 'midwinter' ? 0.3 : 1);
                    p.obj.material.color.setHex(0xdbe5f1).multiplyScalar(dk);
                    p.obj.material.envMapIntensity = 0.25 * dk;
                }
                if (p.egg) {
                    const k = easeOutBack(clamp01((t - p.obj.userData.pop) / 0.7)),
                        wig = on('wiggle');
                    p.obj.scale.setScalar(Math.max(0.001, k) * (p.obj.userData.size || 1));
                    p.obj.children[0].rotation.z = p.obj.userData.tilt + wig * 0.2 * Math.sin(t * 20 + p.sx);
                }
                if (p.obj.userData.tail)
                    p.obj.userData.tail.rotation.z = 0.15 + Math.sin(t * 1.6) * 0.12 * breeze(t, p.sx);
                const pg = p.obj.userData.pot;
                if (pg) {
                    // Up with a bounce once the rainbow is in; down again when its gold has gone.
                    const want2 = (ev && ev.name === 'rainbow' && t > ev.start + ev.dur * 0.2) || coins.length ? 1 : 0;
                    pg.k += (want2 - pg.k) * Math.min(1, dtP * 5);
                    const kk = want2 ? easeOutBack(clamp01(pg.k)) : pg.k;
                    p.obj.scale.setScalar(Math.max(0.001, kk * 1.5));
                }
                const sway = p.obj.userData.sway;
                if (sway) {
                    // The sapling in the blizzard: it bends right over with the wind in gusts and shivers; the bauble swings on its
                    // string, pushed by the bend and jiggled by the gusts, and settles after.
                    const bz = on('blizzard');
                    const bend =
                        bz * (0.55 + 0.3 * Math.sin(t * 1.9) * Math.sin(t * 0.7 + 1)) + bz * 0.06 * Math.sin(t * 13);
                    const db = (bend - (sway.bend || 0)) / Math.max(dtP, 0.001);
                    sway.bend = bend;
                    treeBend.value = bend;
                    const h = clamp01(sway.pivot.y / 190) ** 2;
                    sway.pg.position.set(
                        sway.pivot.x + bend * 46 * h,
                        sway.pivot.y - bend * bend * 10 * h * clamp01(sway.pivot.y / 190),
                        sway.pivot.z,
                    );
                    const target = 0.5 * bz + 0.18 * bz * Math.sin(t * 9.5);
                    sway.vel += ((target - sway.ang) * 40 - sway.vel * 2.2 - db * 0.9) * dtP;
                    sway.ang += sway.vel * dtP;
                    sway.sw.rotation.z = sway.ang;
                }
            });
        };

        // ---- Edges and spots on the paint.
        // Upward edges with paint inside, and (less snow, in clumps) those of the bare glass, such as the top point's.
        const up = (nx, ny) => ny < -0.25;
        const caps = edgeRuns(up, painted)
            .concat(edgeRuns(up, (x, y) => !painted(x, y)).map((e) => ({ ...e, bare: true })))
            .map((e, ei) => {
                const n = Math.max(3, Math.round(e.len / 6)),
                    flat = -e.ny,
                    pts = [];
                for (let i = 0; i <= n; i++) {
                    const f = i / n;
                    // Level edges hold an even blanket; slopes hold clumps with gaps; bare glass a thinner, broken line.
                    const patch = e.bare
                        ? flat > 0.7
                            ? 0.55 + 0.2 * Math.sin(i * 1.3 + ei * 2.7)
                            : 0.6 * clamp01(Math.sin(i * 0.6 + ei * 1.9) * 1.4 - 0.15)
                        : flat > 0.7
                          ? 0.8 + 0.2 * Math.sin(i * 1.7 + ei * 3.1)
                          : clamp01(Math.sin(i * 0.55 + ei * 2.3) * 1.3 - 0.2) * (0.7 + 0.3 * Math.sin(i * 2.1 + ei));
                    pts.push({
                        x: e.a[0] + (e.b[0] - e.a[0]) * f,
                        y: e.a[1] + (e.b[1] - e.a[1]) * f,
                        w: patch * Math.pow(Math.sin(Math.PI * f), 0.35),
                    });
                }
                return { ...e, flat, pts };
            });
        const ledges = caps.filter((c) => c.flat > 0.6 && !c.bare);
        const randomPaint = (minGap, others) => {
            for (let tries = 0; tries < 400; tries++) {
                const x = rand(40, 760),
                    y = rand(40, 730);
                if (!painted(x, y) || !painted(x + 8, y) || !painted(x - 8, y) || !painted(x, y + 8)) continue;
                if (y < topY + 120 && Math.abs(x - 400) < 110) continue;
                if (others.some((o) => Math.hypot(o.sx - x, o.sy - y) < minGap)) continue;
                return { sx: x, sy: y, k: pieceAt(x, y) };
            }
            return null;
        };

        // ---- 2D helpers, in screen pixels.
        const shape = (g, fill, stroke, width, build) => {
            g.beginPath();
            build();
            g.fillStyle = fill;
            g.fill();
            if (stroke) {
                g.strokeStyle = stroke;
                g.lineWidth = width;
                g.stroke();
            }
        };
        // A thistle, upright at the origin, about 26 tall at k 1: a spiny green cup scaled like a pine cone, a fanned
        // purple tuft that grows as it opens (o), and, if leaves, two jagged spiny leaves either side of its foot.
        const thistleHead = (g, o, k, col, mid, leaves) => {
            g.save();
            g.scale(k, k);
            g.lineCap = 'round';
            if (leaves) {
                // Side-on like the head, as on the Scottish emblem: a short stem below the cup, and two spiny leaves
                // sweeping up and out from it, toothed along both edges.
                g.strokeStyle = '#3f6a2e';
                g.lineWidth = 2.2;
                g.beginPath();
                g.moveTo(0, 0);
                g.quadraticCurveTo(0.6, 6, 0, 11.5);
                g.stroke();
                [
                    [-1, 9],
                    [1, 6],
                ].forEach(([sd, y0]) => {
                    const L = 15,
                        up = 0.55,
                        pts = [];
                    for (let i = 0; i <= 8; i++) {
                        const u = i / 8,
                            cx2 = sd * L * u,
                            cy2 = y0 - L * up * u * (1.3 - 0.3 * u),
                            wd = 3.2 * Math.sin(Math.PI * Math.min(1, u * 1.15)) + 0.2;
                        pts.push([cx2, cy2, wd, i % 2]);
                    }
                    g.beginPath();
                    pts.forEach(([x2, y2, wd, tooth], i) => {
                        const ny2 = -wd - (tooth ? 1.8 : 0);
                        if (i) g.lineTo(x2 + sd * (tooth ? 1 : 0), y2 + ny2);
                        else g.moveTo(x2, y2 + ny2);
                    });
                    for (let i = pts.length - 1; i >= 0; i--) {
                        const [x2, y2, wd, tooth] = pts[i];
                        g.lineTo(x2 + sd * (tooth ? 0 : 1), y2 + wd + (tooth ? 0 : 1.6));
                    }
                    g.closePath();
                    const lg = g.createLinearGradient(0, y0 - 8, 0, y0 + 4);
                    lg.addColorStop(0, '#6a9a48');
                    lg.addColorStop(1, '#3a6428');
                    g.fillStyle = lg;
                    g.fill();
                    g.strokeStyle = '#2f5222';
                    g.lineWidth = 0.6;
                    g.stroke();
                    g.strokeStyle = 'rgba(210,230,180,0.6)';
                    g.lineWidth = 0.5;
                    g.beginPath();
                    pts.forEach(([x2, y2], i) => (i ? g.lineTo(x2, y2) : g.moveTo(x2, y2)));
                    g.stroke();
                });
            }
            // The tuft: a layer of deeper strands behind, then strands fanned up and out, deeper at the base and paler at
            // the tips, lit from the left (lighter there, deeper on the right).
            const sh = tone;
            const n = 22;
            for (let i = 0; i < n; i++) {
                const a = -0.7 + (1.4 * (i + 0.5)) / n,
                    L = (8 + 3 * Math.sin(i * 2.1) ** 2) * Math.max(0.15, o);
                g.strokeStyle = sh(mid, -0.25);
                g.lineWidth = 1.5;
                g.beginPath();
                g.moveTo(Math.sin(a) * 2, -10);
                g.lineTo(Math.sin(a) * (2 + L), -10 - Math.cos(a) * L);
                g.stroke();
            }
            for (let pass = 0; pass < 2; pass++)
                for (let i = 0; i < n; i++) {
                    const a = -0.85 + (1.7 * i) / (n - 1),
                        L = (10 + 4 * Math.sin(i * 1.7) ** 2) * Math.max(0.15, o);
                    const r0 = pass ? 0.35 : 0,
                        r1 = pass ? 1 : 0.6,
                        lit = -a / 0.85;
                    g.strokeStyle = pass
                        ? i % 4 === 1
                            ? '#e8c4f6'
                            : sh(col, lit > 0 ? 0.3 * lit : 0.3 * lit)
                        : sh(mid, 0.15 * lit);
                    g.lineWidth = pass ? 1.15 : 1.7;
                    g.beginPath();
                    g.moveTo(Math.sin(a) * (3 + L * r0), -10 - Math.cos(a) * L * r0);
                    g.lineTo(Math.sin(a) * (3 + L * r1), -10 - Math.cos(a) * L * r1);
                    g.stroke();
                }
            const bg2 = g.createLinearGradient(-6.4, 0, 6.4, 0);
            bg2.addColorStop(0, sh(mid, 0.25));
            bg2.addColorStop(1, sh(mid, -0.35));
            g.fillStyle = bg2;
            g.beginPath();
            g.ellipse(0, -10, 6.4, 2, 0, 0, Math.PI * 2);
            g.fill();
            // The spiny cup, rounded: lit from the upper left, deeper underneath, shadowed just under the tuft.
            const cg = g.createRadialGradient(-2.4, -7.5, 0.5, 0, -4.5, 8);
            cg.addColorStop(0, '#b4d48a');
            cg.addColorStop(0.45, '#6f9a4a');
            cg.addColorStop(1, '#2c5020');
            g.fillStyle = cg;
            g.beginPath();
            g.ellipse(0, -4.5, 6.5, 6.2, 0, 0, Math.PI * 2);
            g.fill();
            g.save();
            g.beginPath();
            g.ellipse(0, -4.5, 6.5, 6.2, 0, 0, Math.PI * 2);
            g.clip();
            g.fillStyle = 'rgba(25,45,15,0.35)';
            g.beginPath();
            g.ellipse(0, -10.2, 7, 2.4, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
            g.strokeStyle = 'rgba(40,70,25,0.75)';
            g.lineWidth = 0.6;
            for (let r = 0; r < 3; r++)
                for (let c = 0; c < 4; c++) {
                    const x0 = -4.5 + c * 3 + (r % 2) * 1.5,
                        y0 = -8 + r * 3.2;
                    g.beginPath();
                    g.moveTo(x0 - 1.4, y0);
                    g.lineTo(x0, y0 + 1.6);
                    g.lineTo(x0 + 1.4, y0);
                    g.stroke();
                }
            g.strokeStyle = '#d6e4b4';
            g.lineWidth = 0.7;
            [-2.4, -1.7, -1, 1, 1.7, 2.4].forEach((a) => {
                g.beginPath();
                g.moveTo(Math.sin(a) * 6, -4.5 + Math.cos(a) * 5.5);
                g.lineTo(Math.sin(a) * 9, -4.5 + Math.cos(a) * 8.5);
                g.stroke();
            });
            g.restore();
        };
        // A shamrock at a screen point (or, local, in the current transform, unscaled), outside the star's flowers.
        const drawClover = (f, t, x, y, local) => drawFlower(f, t, 0, local ? [x, y, 1] : [x, y, s]);
        // A shamrock's three heart-shaped leaflets, in g's current transform, each shaded deeper at its base, with a pale
        // midrib. ground: one in the grass (smaller, and no dark halo, which is there to lift it off the paint).
        const cloverLeaves = (g, col, mid, ground, L) => {
            [0, 2.1, -2.1].forEach((a) => {
                g.save();
                g.rotate(a);
                const gr = g.createLinearGradient(0, 0, 0, -L);
                gr.addColorStop(0, mid);
                gr.addColorStop(0.7, col);
                gr.addColorStop(1, col);
                g.fillStyle = gr;
                g.beginPath();
                g.moveTo(0, 0);
                g.bezierCurveTo(-L * 0.2, -L * 0.3, -L * 0.8, -L * 0.5, -L * 0.45, -L * 0.95);
                g.bezierCurveTo(-L * 0.25, -L * 1.12, -L * 0.02, -L * 1.02, 0, -L * 0.8);
                g.bezierCurveTo(L * 0.02, -L * 1.02, L * 0.25, -L * 1.12, L * 0.45, -L * 0.95);
                g.bezierCurveTo(L * 0.8, -L * 0.5, L * 0.2, -L * 0.3, 0, 0);
                // A soft dark halo and a pale rim, so they stand out on the paint.
                // (A soft dark outline under the leaf, not a blurred shadow: much cheaper, especially on a phone.)
                if (!ground) {
                    g.strokeStyle = 'rgba(10,40,20,0.22)';
                    g.lineWidth = 3.2;
                    g.stroke();
                    g.strokeStyle = 'rgba(10,40,20,0.3)';
                    g.lineWidth = 1.8;
                    g.stroke();
                }
                g.fill();
                g.strokeStyle = 'rgba(240,255,230,0.85)';
                g.lineWidth = ground ? 0.6 : 0.9;
                g.stroke();
                g.strokeStyle = 'rgba(220,250,210,0.6)';
                g.lineWidth = 0.7;
                g.beginPath();
                g.moveTo(0, -L * 0.08);
                g.lineTo(0, -L * 0.72);
                g.stroke();
                g.restore();
            });
        };
        // Once open a shamrock's leaflets only sway, so they are drawn once, at the size they show on screen, into a picture
        // used from then on (three gradients and a dozen strokes for each of some twenty shamrocks, every frame, slowed
        // St Patrick's to a crawl on phones).
        const cloverCache = new Map();
        const cloverHead = (g, col, mid, ground, L) => {
            const m = g.getTransform(),
                sb = Math.max(0.5, Math.round(Math.hypot(m.a, m.b) * 4) / 4);
            const key = `${col}|${mid}|${ground}|${L}|${sb}`;
            let e = cloverCache.get(key);
            if (!e) {
                if (cloverCache.size > 100) cloverCache.clear();
                const R = Math.ceil((L * 1.2 + 3) * sb),
                    c = document.createElement('canvas');
                c.width = c.height = R * 2;
                const cg = c.getContext('2d');
                cg.setTransform(sb, 0, 0, sb, R, R);
                cloverLeaves(cg, col, mid, ground, L);
                e = { c, o: -R / sb, d: (R * 2) / sb };
                cloverCache.set(key, e);
            }
            g.drawImage(e.c, e.o, e.o, e.d, e.d);
        };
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
        const drawFlower = (f, t, rain, at) => {
            const age = t - f.born;
            if (age <= 0) return;
            const close = clamp01((t - f.dies) / 1.4);
            const open = easeOutBack(clamp01(age / 1.4)) * (1 - close) * (1 - 0.3 * rain),
                grow = clamp01(age / 0.8) * (1 - close);
            const [kind, col, mid] = f.fl;
            const [x, y] = at || proj(f.k, f.sx, f.sy, 24);
            const g = fc;
            g.save();
            g.translate(x, y);
            if (!at) {
                const vis = onGlass(g, f.k);
                if (vis <= 0) {
                    g.restore();
                    return;
                }
                if (vis < 1) g.globalAlpha *= vis;
            }
            g.scale((at ? at[2] : s) * f.size * 2.1, (at ? at[2] : s) * f.size * 2.1);
            g.rotate(
                Math.sin(t * 1.3 + f.spin) * 0.08 + ringAt(f.sx, f.sy) * 0.3 + windUp * 0.15 * Math.sin(t * 9 + f.spin),
            );
            {
                const rb = 1 + 0.18 * ringAt(f.sx, f.sy);
                g.scale(rb, rb);
            }
            if (kind === 'thistle') {
                // Upright, with its spiny leaves; the tuft grows as it opens. The whole thistle grows in and shrinks away with
                // the flower's life, like the other flowers (scaling only the tuft left the cup and leaves popping in and out).
                thistleHead(g, open, 1.25 * Math.max(0.001, easeOut(grow)), col, mid, true);
                g.restore();
                return;
            }
            if (kind === 'shamrock') {
                // Three heart-shaped leaflets on a short curved stem, each shaded deeper at its base, with a pale midrib.
                const o = Math.max(0.01, open),
                    L = (at ? 11 : 15) * o;
                g.strokeStyle = mid;
                g.lineWidth = 1.4;
                g.beginPath();
                g.moveTo(0, 0);
                g.quadraticCurveTo(2, 7 * grow, -1, 13 * grow);
                g.stroke();
                g.rotate(f.spin * 0.3 + Math.sin(t * 1.1 + f.spin) * 0.05);
                if (open >= 0.999 && close === 0) cloverHead(g, col, mid, !!at, L);
                else cloverLeaves(g, col, mid, !!at, L);
                g.restore();
                return;
            }
            // Two slim leaves behind the flower, pointing down either side, just their tips showing past the petals: broader
            // and grey-green for tulips, straps for daffodils, thin with a pale stripe for crocuses.
            const LEAF = {
                tulip: ['#5f8f5a', 3.4, 11],
                daffodil: ['#4f8f3a', 2.4, 12],
                crocus: ['#3f7f30', 1.5, 11],
                rose: ['#3f7a34', 4, 12],
                daisy: ['#4f8a3a', 2.2, 10],
            }[kind];
            [-0.5, 0.5].forEach((a) => {
                g.save();
                g.rotate(Math.PI + a);
                g.fillStyle = LEAF[0];
                g.beginPath();
                g.ellipse(0, -LEAF[2] * grow, LEAF[1], Math.max(0.1, LEAF[2] * grow), 0, 0, Math.PI * 2);
                g.fill();
                if (kind === 'crocus') {
                    g.fillStyle = 'rgba(240,250,230,0.7)';
                    g.fillRect(-0.4, -2 * LEAF[2] * grow, 0.8, 2 * LEAF[2] * grow);
                }
                g.restore();
            });
            g.rotate(f.spin + age * 0.1);
            const o = Math.max(0.01, open),
                w = Math.max(0.3, o);
            // Shading, like the summer flowers: each petal deeper towards the middle and lighter at its tip.
            const shade = (len, base = -0.3, tip = 0.3) => {
                const gr = g.createLinearGradient(0, 0, 0, -len);
                gr.addColorStop(0, tone(col, base));
                gr.addColorStop(0.55, col);
                gr.addColorStop(1, tone(col, tip));
                return gr;
            };
            // A pointed petal along -y, len long and wid wide.
            const petal = (len, wid) => {
                g.beginPath();
                g.moveTo(0, 0);
                g.bezierCurveTo(wid, -len * 0.3, wid * 0.8, -len * 0.8, 0, -len);
                g.bezierCurveTo(-wid * 0.8, -len * 0.8, -wid, -len * 0.3, 0, 0);
            };
            if (kind === 'rose') {
                // A red rose, as on the ground but face-on and opening in rings.
                drawHead({ kind: 'rose', spin: 0, red: [col, mid] }, o, 25);
            } else if (kind === 'daisy') {
                drawHead({ kind: 'daisy', spin: 0 }, o, 27);
            } else if (kind === 'daffodil') {
                // Six pointed petals round a frilled trumpet, deeper in colour.
                for (let i = 0; i < 6; i++) {
                    g.save();
                    g.rotate((i / 6) * Math.PI * 2);
                    petal(17 * o, 7.5 * w);
                    g.fillStyle = shade(17 * o, -0.22, 0.35);
                    g.fill();
                    g.strokeStyle = 'rgba(170,130,20,0.35)';
                    g.lineWidth = 0.8;
                    g.stroke();
                    g.restore();
                }
                const r = 7.5 * Math.min(1, o),
                    tg = g.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r * 1.1);
                tg.addColorStop(0, tone(mid, 0.35));
                tg.addColorStop(0.6, mid);
                tg.addColorStop(1, tone(mid, -0.25));
                g.fillStyle = tg;
                g.beginPath();
                for (let i = 0; i <= 24; i++) {
                    const a = (i / 24) * Math.PI * 2,
                        rr = r * (1 + 0.1 * Math.sin(i * Math.PI));
                    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
                }
                g.fill();
                g.strokeStyle = 'rgba(150,80,0,0.45)';
                g.lineWidth = 0.9;
                g.stroke();
                g.fillStyle = 'rgba(150,80,0,0.35)';
                g.beginPath();
                g.arc(0, 0, r * 0.5, 0, Math.PI * 2);
                g.fill();
            } else if (kind === 'tulip') {
                // A cup of six broad, rounded petals, three outer and three inner, and a dark heart with stamens.
                [
                    [0, 15, 10, 1],
                    [Math.PI / 3, 12, 8.5, 0.86],
                ].forEach(([r0, len, wid, sh]) => {
                    for (let i = 0; i < 3; i++) {
                        g.save();
                        g.rotate(r0 + (i / 3) * Math.PI * 2);
                        g.beginPath();
                        g.ellipse(0, -len * o * 0.5, wid * w, len * o * 0.55, 0, 0, Math.PI * 2);
                        g.fillStyle = shade(len * o, -0.35, 0.25);
                        g.fill();
                        g.fillStyle = `rgba(0,0,0,${0.12 * (1 - sh) + 0.04})`;
                        g.fill();
                        g.strokeStyle = 'rgba(80,10,20,0.3)';
                        g.lineWidth = 0.8;
                        g.stroke();
                        g.restore();
                    }
                });
                g.fillStyle = mid;
                g.beginPath();
                g.arc(0, 0, 4.2 * Math.min(1, o), 0, Math.PI * 2);
                g.fill();
                g.fillStyle = '#2a1a10';
                for (let i = 0; i < 6; i++) {
                    const a = (i / 6) * Math.PI * 2 + 0.5;
                    g.beginPath();
                    g.ellipse(Math.cos(a) * 3, Math.sin(a) * 3, 1.1, 1.1, 0, 0, Math.PI * 2);
                    g.fill();
                }
            } else {
                // Crocus: six slender pointed petals (the inner three paler), feathered veins, and a bright orange stigma.
                for (let i = 0; i < 6; i++) {
                    g.save();
                    g.rotate((i / 6) * Math.PI * 2);
                    petal((i % 2 ? 14 : 16) * o, 5.5 * w);
                    g.fillStyle = shade((i % 2 ? 14 : 16) * o, -0.3, 0.3);
                    g.fill();
                    if (i % 2) {
                        g.fillStyle = 'rgba(255,255,255,0.18)';
                        g.fill();
                    }
                    g.strokeStyle = 'rgba(60,20,90,0.3)';
                    g.lineWidth = 0.8;
                    g.stroke();
                    g.beginPath();
                    g.moveTo(0, -1);
                    g.lineTo(0, -9 * o);
                    g.stroke();
                    g.restore();
                }
                g.strokeStyle = mid;
                g.lineWidth = 1.6;
                g.lineCap = 'round';
                for (let i = 0; i < 3; i++) {
                    const a = (i / 3) * Math.PI * 2;
                    g.beginPath();
                    g.moveTo(0, 0);
                    g.lineTo(Math.cos(a) * 5 * Math.min(1, o), Math.sin(a) * 5 * Math.min(1, o));
                    g.stroke();
                }
                g.fillStyle = '#f6d23a';
                g.beginPath();
                g.arc(0, 0, 1.8, 0, Math.PI * 2);
                g.fill();
            }
            g.restore();
        };
        const drawHeadLive = (st, o, sz, g) => {
            if (st.kind === 'daffodil') {
                // Nodding to one side: six petals seen at an angle, and the trumpet pointing out of them.
                const side = st.spin > Math.PI ? 1 : -1,
                    R = sz * 0.52 * o,
                    w = sz * 0.15 * o,
                    T = sz * 0.4 * o;
                g.save();
                g.rotate(side * 1.2);
                g.strokeStyle = '#5e8a34';
                g.lineWidth = 1.4;
                g.beginPath();
                g.moveTo(0, 0);
                g.lineTo(0, -sz * 0.14);
                g.stroke();
                g.translate(0, -sz * 0.16);
                for (let i = 0; i < 6; i++) {
                    g.save();
                    g.scale(1, 0.5);
                    g.rotate(st.spin + (i / 6) * Math.PI * 2);
                    g.beginPath();
                    g.ellipse(0, -R * 0.5, R * 0.24, R * 0.52, 0, 0, Math.PI * 2);
                    g.fillStyle = st.col;
                    g.fill();
                    g.strokeStyle = 'rgba(170,130,20,0.35)';
                    g.lineWidth = 0.6;
                    g.stroke();
                    g.restore();
                }
                g.fillStyle = st.mid;
                g.beginPath();
                g.moveTo(-w, 0);
                g.lineTo(w, 0);
                g.lineTo(w * 1.3, -T);
                g.lineTo(-w * 1.3, -T);
                g.closePath();
                g.fill();
                g.beginPath();
                for (let i = 0; i <= 20; i++) {
                    const a = (i / 20) * Math.PI * 2,
                        r = 1 + 0.12 * Math.sin(i * Math.PI);
                    g.lineTo(Math.cos(a) * w * 1.45 * r, -T + Math.sin(a) * w * 0.5 * r);
                }
                g.fill();
                g.strokeStyle = 'rgba(150,80,0,0.5)';
                g.lineWidth = 0.7;
                g.stroke();
                g.fillStyle = 'rgba(150,80,0,0.45)';
                g.beginPath();
                g.ellipse(0, -T, w * 0.9, w * 0.28, 0, 0, Math.PI * 2);
                g.fill();
                g.restore();
            } else if (st.kind === 'crocus') {
                // An upright goblet of pointed petals that splay a little as it opens, the orange stigma showing.
                const h = sz * 0.72,
                    sp = 0.12 + 0.3 * o;
                [
                    [-sp, 0.85],
                    [sp, 0.85],
                    [0, 1],
                ].forEach(([a, k]) => {
                    g.save();
                    g.rotate(a);
                    g.beginPath();
                    g.moveTo(0, 0);
                    g.bezierCurveTo(sz * 0.2 * k, -h * 0.25, sz * 0.18 * k, -h * 0.8, 0, -h * k);
                    g.bezierCurveTo(-sz * 0.18 * k, -h * 0.8, -sz * 0.2 * k, -h * 0.25, 0, 0);
                    g.fillStyle = st.col;
                    g.fill();
                    if (a === 0) {
                        g.fillStyle = 'rgba(255,255,255,0.15)';
                        g.fill();
                    }
                    g.strokeStyle = 'rgba(60,20,90,0.35)';
                    g.lineWidth = 0.6;
                    g.stroke();
                    g.beginPath();
                    g.moveTo(0, -h * 0.1);
                    g.lineTo(0, -h * 0.55 * k);
                    g.stroke();
                    g.restore();
                });
                if (o > 0.4) {
                    g.strokeStyle = '#f08a1a';
                    g.lineWidth = 1.2;
                    g.lineCap = 'round';
                    [-0.3, 0, 0.3].forEach((a) => {
                        g.beginPath();
                        g.moveTo(0, -h * 0.45);
                        g.lineTo(Math.sin(a) * sz * 0.12, -h * 0.45 - Math.cos(a) * sz * 0.16 * o);
                        g.stroke();
                    });
                }
            } else if (st.kind === 'poppy') {
                // Four papery petals cupped round a dark centre, each with a black blotch at its base.
                for (let i = 0; i < 4; i++) {
                    g.save();
                    g.rotate(st.spin + (i * Math.PI) / 2 + (i % 2) * 0.12);
                    const pr = sz * 0.62 * o,
                        gr = g.createRadialGradient(0, 0, 0, 0, -sz * 0.4 * o, pr * 1.3);
                    gr.addColorStop(0, '#1d0d0c');
                    gr.addColorStop(0.22, '#8f0f12');
                    gr.addColorStop(0.6, '#d8261c');
                    gr.addColorStop(1, '#ee4a32');
                    g.fillStyle = gr;
                    g.globalAlpha = 0.93;
                    g.beginPath();
                    g.moveTo(0, 0);
                    g.bezierCurveTo(-pr * 1.1, -pr * 0.2, -pr * 0.95, -pr * 1.55, -pr * 0.1, -pr * 1.45);
                    g.quadraticCurveTo(pr * 0.15, -pr * 1.6, pr * 0.35, -pr * 1.42);
                    g.bezierCurveTo(pr * 1.1, -pr * 1.3, pr * 1.05, -pr * 0.15, 0, 0);
                    g.fill();
                    g.globalAlpha = 1;
                    g.strokeStyle = 'rgba(110,10,10,0.35)';
                    g.lineWidth = 0.6;
                    g.stroke();
                    g.restore();
                }
                g.fillStyle = '#2d3a22';
                g.beginPath();
                g.arc(0, 0, sz * 0.17 * o, 0, Math.PI * 2);
                g.fill();
                g.fillStyle = '#16120e';
                for (let i = 0; i < 12; i++) {
                    const a = (i / 12) * Math.PI * 2;
                    g.beginPath();
                    g.arc(Math.cos(a) * sz * 0.24 * o, Math.sin(a) * sz * 0.24 * o, 0.9, 0, Math.PI * 2);
                    g.fill();
                }
            } else if (st.kind === 'clock') {
                // A dandelion clock: a globe of fine white seeds on stalks round a small centre, thinning as the wind takes
                // them (st.left is how many are left).
                const n = 46,
                    left = st.left === undefined ? 1 : st.left,
                    R = sz * 0.44 * o;
                g.lineWidth = 0.5;
                for (let i = 0; i < n; i++) {
                    if (((i * 29) % n) / n >= left) continue;
                    const a = (i / n) * Math.PI * 2 + st.spin,
                        rr = R * (0.85 + 0.15 * Math.sin(i * 2.3)),
                        ex = Math.cos(a) * rr,
                        ey = Math.sin(a) * rr;
                    g.strokeStyle = 'rgba(245,242,230,0.55)';
                    g.beginPath();
                    g.moveTo(0, 0);
                    g.lineTo(ex * 0.82, ey * 0.82);
                    g.stroke();
                    g.fillStyle = 'rgba(255,253,245,0.75)';
                    g.beginPath();
                    g.arc(ex, ey, sz * 0.065, 0, Math.PI * 2);
                    g.fill();
                }
                g.fillStyle = '#b8a670';
                g.beginPath();
                g.arc(0, 0, sz * 0.07, 0, Math.PI * 2);
                g.fill();
            } else if (st.kind === 'thistle') {
                // A tall thistle's head, upright on its stem, swelling out of the bud as it opens rather than appearing whole.
                g.save();
                g.globalAlpha *= Math.min(1, o * 3);
                thistleHead(g, o, (sz / 24) * (0.4 + 0.6 * o), st.col || '#a764cc', st.mid || '#5e2d82', false);
                g.restore();
            } else if (st.kind === 'daisy') {
                // Ox-eye daisy: a ring of thin white petals and a domed yellow middle.
                const n = 18;
                for (let i = 0; i < n; i++) {
                    g.save();
                    g.rotate(st.spin + (i / n) * Math.PI * 2);
                    g.fillStyle = i % 2 ? '#fbfbf6' : '#f1f1ea';
                    g.strokeStyle = 'rgba(140,140,125,0.45)';
                    g.lineWidth = 0.5;
                    g.beginPath();
                    g.ellipse(0, -sz * 0.52 * o, sz * 0.1 * Math.max(0.4, o), sz * 0.36 * o, 0, 0, Math.PI * 2);
                    g.fill();
                    g.stroke();
                    g.restore();
                }
                const gr = g.createRadialGradient(-sz * 0.06, -sz * 0.06, 0, 0, 0, sz * 0.24);
                gr.addColorStop(0, '#ffd84a');
                gr.addColorStop(0.7, '#e7a914');
                gr.addColorStop(1, '#b97f0c');
                g.fillStyle = gr;
                g.beginPath();
                g.arc(0, 0, sz * 0.24 * Math.max(0.5, o), 0, Math.PI * 2);
                g.fill();
            } else if (st.kind === 'seedhead') {
                // A spent coneflower: the cone gone dark and a few dry petals hanging off it.
                [2.7, 3.2, 3.7, 2.3].forEach((a, i) => {
                    g.save();
                    g.rotate(a + Math.sin(st.ph + i) * 0.15);
                    g.fillStyle = i % 2 ? '#8a6a3a' : '#7a5a30';
                    g.beginPath();
                    g.ellipse(0, -sz * 0.42, sz * 0.06, sz * 0.26, 0.1, 0, Math.PI * 2);
                    g.fill();
                    g.restore();
                });
                const cg = g.createRadialGradient(-sz * 0.07, -sz * 0.1, 0, 0, 0, sz * 0.26);
                cg.addColorStop(0, '#7a5530');
                cg.addColorStop(1, '#2e1d0e');
                g.fillStyle = cg;
                g.beginPath();
                g.arc(0, 0, sz * 0.26, 0, Math.PI * 2);
                g.fill();
                g.fillStyle = 'rgba(160,120,70,0.7)';
                for (let i = 0; i < 22; i++) {
                    const a = i * 2.39996,
                        r = sz * 0.23 * Math.sqrt((i + 0.5) / 22);
                    g.beginPath();
                    g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.6, 0, Math.PI * 2);
                    g.fill();
                }
            } else if (st.kind === 'bronze') {
                // A rudbeckia going over: bronze and rust petals, a few already gone, round a dark cone.
                const n = 13;
                for (let i = 0; i < n; i++) {
                    if (!st.fresh && (i * 7 + Math.round(st.ph * 3)) % 5 === 0) continue;
                    const a = (i / n) * Math.PI * 2 + st.spin,
                        down = Math.max(0, -Math.cos(a));
                    g.save();
                    g.rotate(a);
                    const len = sz * (0.42 + 0.14 * down),
                        r0 = sz * 0.17;
                    const gr = g.createLinearGradient(0, -r0, 0, -r0 - len);
                    gr.addColorStop(0, '#8a3a12');
                    gr.addColorStop(0.4, '#c0662a');
                    gr.addColorStop(1, '#e0a040');
                    g.fillStyle = gr;
                    g.beginPath();
                    g.ellipse(0, -r0 - len / 2, sz * 0.11, len / 2, 0, 0, Math.PI * 2);
                    g.fill();
                    g.restore();
                }
                const cg = g.createRadialGradient(-sz * 0.06, -sz * 0.08, 0, 0, 0, sz * 0.22);
                cg.addColorStop(0, '#5a3418');
                cg.addColorStop(1, '#1e1008');
                g.fillStyle = cg;
                g.beginPath();
                g.arc(0, 0, sz * 0.22, 0, Math.PI * 2);
                g.fill();
            } else if (st.kind === 'aster') {
                // Michaelmas daisy: the last flowers of the year, lilac with a gold eye.
                const n = 22;
                for (let i = 0; i < n; i++) {
                    g.save();
                    g.rotate(st.spin + (i / n) * Math.PI * 2);
                    g.fillStyle = i % 2 ? '#b8a2e6' : '#a28ad6';
                    g.beginPath();
                    g.ellipse(0, -sz * 0.48, sz * 0.06, sz * 0.3, 0, 0, Math.PI * 2);
                    g.fill();
                    g.restore();
                }
                g.fillStyle = '#e4b02a';
                g.beginPath();
                g.arc(0, 0, sz * 0.18, 0, Math.PI * 2);
                g.fill();
            } else if (st.kind === 'plume') {
                // A grass gone to seed: a soft buff plume nodding at the top.
                for (let j = 0; j < 11; j++) {
                    g.fillStyle = j % 2 ? 'rgba(226,206,160,0.9)' : 'rgba(205,182,130,0.9)';
                    g.beginPath();
                    g.ellipse(
                        Math.sin(j * 1.7) * sz * 0.05 + (j % 2 ? 1 : -1) * sz * 0.05,
                        -j * sz * 0.085,
                        sz * 0.07,
                        sz * 0.13,
                        j % 2 ? 0.4 : -0.4,
                        0,
                        Math.PI * 2,
                    );
                    g.fill();
                }
            } else if (st.kind === 'wilted') {
                // A daisy past its best: fewer petals, browning, all hanging down.
                for (let i = 0; i < 9; i++) {
                    const a = Math.PI * (0.55 + 0.9 * (i / 8)) + Math.sin(st.ph + i) * 0.08;
                    g.save();
                    g.rotate(a);
                    g.fillStyle = i % 3 ? '#d8caa4' : '#bfa877';
                    g.beginPath();
                    g.ellipse(0, -sz * 0.45, sz * 0.08, sz * 0.3, 0, 0, Math.PI * 2);
                    g.fill();
                    g.restore();
                }
                g.fillStyle = '#9c7a2e';
                g.beginPath();
                g.arc(0, 0, sz * 0.19, 0, Math.PI * 2);
                g.fill();
            } else if (st.kind === 'echinacea') {
                // Coneflower: narrow mauve-pink petals that droop, round a raised spiky orange-brown cone.
                const n = 14;
                for (let i = 0; i < n; i++) {
                    const a = (i / n) * Math.PI * 2 + st.spin * 0.2,
                        down = Math.max(0, -Math.cos(a));
                    g.save();
                    g.rotate(a);
                    const len = sz * (0.5 + 0.22 * down) * o,
                        r0 = sz * 0.18;
                    const gr = g.createLinearGradient(0, -r0, 0, -r0 - len);
                    gr.addColorStop(0, '#9c3d84');
                    gr.addColorStop(0.5, '#d074b4');
                    gr.addColorStop(1, '#eba0d0');
                    g.fillStyle = gr;
                    g.beginPath();
                    g.moveTo(-sz * 0.05, -r0);
                    g.quadraticCurveTo(-sz * 0.12, -r0 - len * 0.6, -sz * 0.03, -r0 - len);
                    g.lineTo(0, -r0 - len * 0.94);
                    g.lineTo(sz * 0.03, -r0 - len);
                    g.quadraticCurveTo(sz * 0.12, -r0 - len * 0.6, sz * 0.05, -r0);
                    g.closePath();
                    g.fill();
                    g.restore();
                }
                const cr = sz * 0.27 * Math.max(0.5, o),
                    cg = g.createRadialGradient(-cr * 0.3, -cr * 0.45, 0, 0, -cr * 0.1, cr);
                cg.addColorStop(0, '#f0a040');
                cg.addColorStop(0.55, '#c0601c');
                cg.addColorStop(1, '#6a300e');
                g.fillStyle = cg;
                g.beginPath();
                g.arc(0, -cr * 0.12, cr, 0, Math.PI * 2);
                g.fill();
                g.fillStyle = 'rgba(255,190,90,0.85)';
                for (let i = 0; i < 26; i++) {
                    const a = i * 2.39996,
                        r = cr * 0.92 * Math.sqrt((i + 0.5) / 26);
                    g.beginPath();
                    g.arc(Math.cos(a) * r, Math.sin(a) * r - cr * 0.12, 0.7, 0, Math.PI * 2);
                    g.fill();
                }
            } else if (st.kind === 'rudbeckia') {
                // Black-eyed Susan: golden petals, darker at the base, round a near-black dome.
                const n = 13;
                for (let i = 0; i < n; i++) {
                    const a = (i / n) * Math.PI * 2 + st.spin,
                        down = Math.max(0, -Math.cos(a));
                    g.save();
                    g.rotate(a);
                    const len = sz * (0.44 + 0.1 * down) * o,
                        r0 = sz * 0.17,
                        wd = sz * 0.13 * Math.max(0.4, o);
                    const gr = g.createLinearGradient(0, -r0, 0, -r0 - len);
                    gr.addColorStop(0, '#c86f08');
                    gr.addColorStop(0.35, '#f0a514');
                    gr.addColorStop(1, '#fcc93a');
                    g.fillStyle = gr;
                    g.beginPath();
                    g.ellipse(0, -r0 - len / 2, wd, len / 2, 0, 0, Math.PI * 2);
                    g.fill();
                    g.strokeStyle = 'rgba(170,95,5,0.35)';
                    g.lineWidth = 0.5;
                    g.beginPath();
                    g.moveTo(0, -r0);
                    g.lineTo(0, -r0 - len * 0.85);
                    g.stroke();
                    g.restore();
                }
                const cr = sz * 0.22 * Math.max(0.5, o),
                    cg = g.createRadialGradient(-cr * 0.35, -cr * 0.4, 0, 0, 0, cr);
                cg.addColorStop(0, '#6e4220');
                cg.addColorStop(0.6, '#3a2010');
                cg.addColorStop(1, '#1c0f06');
                g.fillStyle = cg;
                g.beginPath();
                g.arc(0, 0, cr, 0, Math.PI * 2);
                g.fill();
            } else if (st.kind === 'rose') {
                // A garden rose seen from above: an outer ring of broad petals, a tighter inner ring and a curled heart.
                const ring = (n, dist, rx, ry, c0, c1, off) => {
                    for (let i = 0; i < n; i++) {
                        g.save();
                        g.rotate(st.spin + off + (i / n) * Math.PI * 2);
                        const gr = g.createRadialGradient(0, 0, 0, 0, -dist, rx * 1.4);
                        gr.addColorStop(0, c0);
                        gr.addColorStop(1, c1);
                        g.fillStyle = gr;
                        g.beginPath();
                        g.ellipse(0, -dist, rx, ry, 0, 0, Math.PI * 2);
                        g.fill();
                        g.strokeStyle = 'rgba(255,200,215,0.55)';
                        g.lineWidth = 0.7;
                        g.beginPath();
                        g.ellipse(0, -dist, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.9);
                        g.stroke();
                        g.restore();
                    }
                };
                // (St George's roses are a true red: st.red is [petal, deeper].)
                const R = st.red
                    ? [
                          [st.red[1], st.red[0]],
                          [st.red[1], st.red[0]],
                          ['#5a0610', st.red[0]],
                          ['#40040a', st.red[1]],
                      ]
                    : [
                          ['#7e1030', '#d8456a'],
                          ['#6e0d2a', '#c4345a'],
                          ['#600a24', '#b02a50'],
                          ['#4e0619', '#9a1f44'],
                      ];
                ring(5, sz * 0.36 * o, sz * 0.36 * o, sz * 0.3 * o, R[0][0], R[0][1], 0);
                ring(5, sz * 0.25 * o, sz * 0.27 * o, sz * 0.22 * o, R[1][0], R[1][1], 0.63);
                ring(4, sz * 0.14 * o, sz * 0.19 * o, sz * 0.15 * o, R[2][0], R[2][1], 0.3);
                const cr = sz * 0.13 * Math.max(0.4, o);
                const cg = g.createRadialGradient(0, 0, 0, 0, 0, cr);
                cg.addColorStop(0, R[3][0]);
                cg.addColorStop(1, R[3][1]);
                g.fillStyle = cg;
                g.beginPath();
                g.arc(0, 0, cr, 0, Math.PI * 2);
                g.fill();
                // The tight curl at the heart.
                g.strokeStyle = 'rgba(240,140,170,0.7)';
                g.lineWidth = 0.8;
                g.beginPath();
                for (let a = 0; a < Math.PI * 5; a += 0.2) {
                    const r = cr * (1 - a / (Math.PI * 5));
                    g.lineTo(Math.cos(a + st.spin) * r, Math.sin(a + st.spin) * r);
                }
                g.stroke();
            } else {
                // Cornflower: ragged blue florets with toothed ends round a dark middle.
                const n = 10;
                for (let i = 0; i < n; i++) {
                    g.save();
                    g.rotate(st.spin + (i / n) * Math.PI * 2 + (i % 2) * 0.1);
                    const r0 = sz * 0.15,
                        r1 = sz * (0.72 + (i % 3) * 0.06) * o,
                        wd = sz * 0.2 * o;
                    const gr = g.createLinearGradient(0, -r0, 0, -r1);
                    gr.addColorStop(0, '#24398f');
                    gr.addColorStop(1, '#5b8cf0');
                    g.fillStyle = gr;
                    g.beginPath();
                    g.moveTo(-wd * 0.25, -r0);
                    g.lineTo(-wd * 0.55, -r1 * 0.92);
                    for (let j = 0; j <= 4; j++) g.lineTo(-wd * 0.55 + (wd * 1.1 * j) / 4, -r1 * (j % 2 ? 0.86 : 1));
                    g.lineTo(wd * 0.25, -r0);
                    g.closePath();
                    g.fill();
                    g.restore();
                }
                g.fillStyle = '#2a2a5a';
                g.beginPath();
                g.arc(0, 0, sz * 0.17 * Math.max(0.5, o), 0, Math.PI * 2);
                g.fill();
            }
        };
        // A flower head once fully open doesn't change, so it is drawn once, at the size it shows on screen, into a
        // picture trimmed to what was drawn, and that picture is used from then on (dozens of petals, each with its own
        // gradient, every frame, was the main cost of the flower scenes). Heads still opening, and dandelion clocks
        // (which lose their seeds), are drawn as they are.
        const headCache = new Map();
        const drawHead = (st, o, sz) => {
            const g = fc;
            if (o < 0.999 || st.kind === 'clock') {
                drawHeadLive(st, o, sz, g);
                return;
            }
            const m = g.getTransform(),
                sb = Math.max(0.5, Math.round(Math.hypot(m.a, m.b) * 4) / 4);
            const key = `${st.kind}|${st.spin}|${st.col}|${st.mid}|${st.ph}|${st.red}|${st.fresh}|${sz}|${sb}`;
            let e = headCache.get(key);
            if (!e) {
                if (headCache.size > 300) headCache.clear();
                const R = Math.ceil(sz * 1.9 * sb),
                    c = document.createElement('canvas');
                c.width = c.height = R * 2;
                const cg = c.getContext('2d', { willReadFrequently: true });
                cg.setTransform(sb, 0, 0, sb, R, R);
                drawHeadLive(st, 1, sz, cg);
                // Trimmed to what was drawn.
                const d = cg.getImageData(0, 0, R * 2, R * 2).data;
                let x0 = R * 2,
                    y0 = R * 2,
                    x1 = -1,
                    y1 = -1;
                for (let y = 0; y < R * 2; y++)
                    for (let x = 0; x < R * 2; x++)
                        if (d[(y * R * 2 + x) * 4 + 3]) {
                            if (x < x0) x0 = x;
                            if (x > x1) x1 = x;
                            if (y < y0) y0 = y;
                            if (y > y1) y1 = y;
                        }
                if (x1 < 0) {
                    e = { c: null };
                } else {
                    x0 = Math.max(0, x0 - 1);
                    y0 = Math.max(0, y0 - 1);
                    x1 = Math.min(R * 2 - 1, x1 + 1);
                    y1 = Math.min(R * 2 - 1, y1 + 1);
                    const t2 = document.createElement('canvas');
                    t2.width = x1 - x0 + 1;
                    t2.height = y1 - y0 + 1;
                    t2.getContext('2d').drawImage(c, -x0, -y0);
                    e = { c: t2, ox: (x0 - R) / sb, oy: (y0 - R) / sb, w2: t2.width / sb, h2: t2.height / sb };
                }
                headCache.set(key, e);
            }
            if (e.c) g.drawImage(e.c, e.ox, e.oy, e.w2, e.h2);
        };
        const drawStem = (st, t) => {
            const age = t - st.born;
            if (age <= 0) {
                st.tip = null;
                return;
            }
            const g = fc,
                grow = easeOut(age / 2.6),
                o = smooth((age - 2.3) / 1.8);
            st.open = o;
            const [bx, by] = st.ground ? [st.gx, st.gy] : proj(st.k, st.sx, st.sy, 22);
            const L = st.len * s * grow;
            // A breeze from the left that comes and goes, reaching the stems on the left a moment sooner.
            const bz = breeze(t, bx) * (st.dry ? 0.7 : 1),
                dr = st.droop || 0;
            const ang =
                st.lean +
                dr +
                bz * 0.22 -
                0.08 +
                Math.sin(t * 1.7 + st.ph) * 0.045 * (0.4 + bz) +
                Math.sin(t * 4.3 + st.ph * 3) * 0.018 * bz +
                windUp * (0.3 + 0.08 * Math.sin(t * 7 + st.ph)) +
                (st.ground ? 0 : ringAt(st.sx, st.sy) * 0.25);

            const tx = bx + Math.sin(ang) * L,
                ty = by - Math.cos(ang) * L;
            const cx = bx + Math.sin((ang - dr) * 0.4 + dr * 0.25) * L * 0.5 + st.bend * L * 0.12,
                cy = by - L * 0.52;
            const Q = (u) => [
                (1 - u) * (1 - u) * bx + 2 * u * (1 - u) * cx + u * u * tx,
                (1 - u) * (1 - u) * by + 2 * u * (1 - u) * cy + u * u * ty,
            ];
            st.tip = [tx, ty];
            g.save();
            g.lineCap = 'round';
            g.strokeStyle = st.dry ? '#8b7a44' : '#3d6a25';
            g.lineWidth = st.kind === 'plume' ? 1.4 : st.ground ? 2.8 : 2.4;
            g.beginPath();
            g.moveTo(bx, by);
            g.quadraticCurveTo(cx, cy, tx, ty);
            g.stroke();
            g.strokeStyle = st.dry ? 'rgba(200,180,120,0.6)' : 'rgba(150,200,105,0.7)';
            g.lineWidth = 0.8;
            g.beginPath();
            g.moveTo(bx - 0.6, by);
            g.quadraticCurveTo(cx - 0.6, cy, tx - 0.6, ty);
            g.stroke();
            // Daffodils and crocuses: long strap leaves straight up from the ground beside the stem, not on it.
            if (st.kind === 'daffodil' || st.kind === 'crocus') {
                const LH = st.kind === 'daffodil' ? 0.7 : 1.15,
                    LW = st.kind === 'daffodil' ? 2.6 : 1.6;
                [
                    [-1, 0.9, 0.16],
                    [1, 0.75, 0.24],
                    [-1, 0.6, 0.34],
                ].forEach(([sd, hk, tilt], i) => {
                    const lh = st.len * s * LH * hk * smooth(grow * 1.3 - i * 0.1),
                        la = sd * tilt + bz * 0.18 + Math.sin(t * 1.9 + st.ph + i) * 0.03;
                    if (lh <= 0) return;
                    const lx = bx + Math.sin(la) * lh,
                        ly = by - Math.cos(la) * lh,
                        mx = bx + Math.sin(la * 0.5) * lh * 0.5 + sd * 2,
                        my = by - lh * 0.55;
                    g.fillStyle = i === 1 ? '#5c9a3c' : '#4a8a32';
                    g.beginPath();
                    g.moveTo(bx - LW, by);
                    g.quadraticCurveTo(mx - LW, my, lx + sd * lh * 0.12, ly + lh * 0.02);
                    g.quadraticCurveTo(mx + LW, my, bx + LW, by);
                    g.fill();
                    if (st.kind === 'crocus') {
                        g.strokeStyle = 'rgba(235,245,220,0.7)';
                        g.lineWidth = 0.5;
                        g.beginPath();
                        g.moveTo(bx, by);
                        g.quadraticCurveTo(mx, my, lx + sd * lh * 0.1, ly + lh * 0.04);
                        g.stroke();
                    }
                });
            }
            // Leaves unfurl as the stem passes them.
            [
                [0.22, 1],
                [0.42, -1],
                [0.6, 1],
            ].forEach(([u, side], i) => {
                if (
                    (st.kind === 'cornflower' && i === 2) ||
                    st.kind === 'plume' ||
                    st.kind === 'crocus' ||
                    st.kind === 'daffodil'
                )
                    return;
                const lk = smooth((grow - u) / 0.35);
                if (lk <= 0) return;
                const [lx, ly] = Q(u * 0.98),
                    len = st.len * s * (st.kind === 'daisy' ? 0.2 : 0.26) * lk * (1 - i * 0.12);
                g.save();
                g.translate(lx, ly);
                g.rotate(
                    ang -
                        Math.PI / 2 +
                        side * (1.05 - 0.4 * (1 - lk)) +
                        Math.sin(t * 2.4 + st.ph + i) * (0.05 + 0.1 * st.bz),
                );
                const lg = g.createLinearGradient(0, -len * 0.2, 0, len * 0.2);
                if (st.dry) {
                    lg.addColorStop(0, '#c07a3a');
                    lg.addColorStop(1, '#7e4a22');
                } else {
                    lg.addColorStop(0, '#6aa040');
                    lg.addColorStop(1, '#3e6e26');
                }
                g.fillStyle = lg;
                g.beginPath();
                g.moveTo(0, 0);
                g.quadraticCurveTo(
                    len * 0.45,
                    -len * (st.kind === 'poppy' ? 0.3 : 0.2) * side,
                    len,
                    -len * 0.08 * side,
                );
                g.quadraticCurveTo(len * 0.5, len * 0.16 * side, 0, 0);
                g.fill();
                g.strokeStyle = 'rgba(40,80,25,0.5)';
                g.lineWidth = 0.5;
                g.beginPath();
                g.moveTo(0, 0);
                g.quadraticCurveTo(len * 0.5, -len * 0.04 * side, len * 0.9, -len * 0.07 * side);
                g.stroke();
                g.restore();
            });
            // A bud swells at the tip, then the flower opens out of it.
            g.translate(tx, ty);
            g.rotate(ang * 0.85 + Math.sin(t * 2.9 + st.ph) * 0.04 * bz);
            const sz = st.size * s * 1.6;
            const bud = smooth((grow - 0.55) / 0.45);
            if (bud > 0 && o < 1) {
                g.globalAlpha = 1 - o;
                g.fillStyle = '#4f8530';
                g.beginPath();
                g.ellipse(0, -sz * 0.18 * bud, sz * 0.17 * bud, sz * 0.26 * bud, 0, 0, Math.PI * 2);
                g.fill();
                g.fillStyle = {
                    seedhead: '#6a4a20',
                    wilted: '#cdbb8e',
                    bronze: '#c0662a',
                    aster: '#a990d8',
                    plume: '#d8c49a',
                    poppy: '#c8281e',
                    daisy: '#f4f4ec',
                    cornflower: '#4a74d8',
                    echinacea: '#d47ab4',
                    rudbeckia: '#f2b01c',
                    rose: st.red ? st.red[0] : '#d5486f',
                    thistle: '#9452bc',
                    clock: '#d8d4c0',
                    daffodil: '#f6d64a',
                    crocus: st.col,
                }[st.kind];
                g.beginPath();
                g.ellipse(0, -sz * 0.3 * bud, sz * 0.08 * bud, sz * 0.12 * bud, 0, 0, Math.PI * 2);
                g.fill();
                g.globalAlpha = 1;
            }
            if (o > 0) {
                // Seen a little from below, so the head is a touch squashed.
                g.scale(1, 0.86);
                drawHead(st, o, sz);
            }
            g.restore();
        };
        const drawBee = (b, t) => {
            const g = fc,
                face = b.vx >= 0 ? 1 : -1;
            g.save();
            g.translate(b.x, b.y);
            g.scale(face * 1.2, 1.2);
            g.rotate(Math.max(-0.45, Math.min(0.45, b.vy * 0.005)) * face);
            const bg = g.createLinearGradient(0, -3.8, 0, 3.8);
            bg.addColorStop(0, '#f6c84a');
            bg.addColorStop(1, '#b57a12');
            g.fillStyle = bg;
            g.beginPath();
            g.ellipse(-0.5, 0.4, 5.6, 3.6, 0, 0, Math.PI * 2);
            g.fill();
            g.save();
            g.beginPath();
            g.ellipse(-0.5, 0.4, 5.6, 3.6, 0, 0, Math.PI * 2);
            g.clip();
            g.fillStyle = '#2a1e10';
            g.fillRect(-2.2, -4, 1.6, 9);
            g.fillRect(0.9, -4, 1.4, 9);
            g.fillRect(-7, -4, 1.9, 9);
            g.restore();
            g.fillStyle = '#2a1e10';
            g.beginPath();
            g.arc(5.2, 0.6, 2.3, 0, Math.PI * 2);
            g.fill();
            // Wings: a blur that flickers.
            const sit = b.state === 'sit',
                fl = sit ? 0.42 : 0.55 + 0.45 * Math.abs(Math.sin(t * 70 + b.ph));
            g.fillStyle = 'rgba(232,242,255,0.55)';
            g.strokeStyle = 'rgba(110,130,150,0.45)';
            g.lineWidth = 0.5;
            // Sitting, the wings fold back along the body.
            (sit
                ? [
                      [-2.6, 1.35],
                      [-1.6, 1.15],
                  ]
                : [
                      [-0.5, 0.5],
                      [1.5, 0.15],
                  ]
            ).forEach(([wx, ra]) => {
                g.beginPath();
                g.ellipse(wx, -3.6 * fl, 2.6, 4.6 * fl, ra, 0, Math.PI * 2);
                g.fill();
                g.stroke();
            });
            g.restore();
        };
        const d0 = (a, x, y) => Math.hypot(x - a.x, y - a.y);
        const FLY = [
            ['#ec7a2a', '#9b3c12', '#3a2414'],
            ['#f7f5ea', '#d8d4bd', '#3b3a36'],
            ['#8fb4ee', '#4d73c6', '#2e3550'],
        ];
        const drawFly = (f, t) => {
            const g = fc,
                sc = 1.25;
            const sit = f.state === 'sit',
                rate = f.state === 'land' ? 9 : f.state === 'circle' ? 12 : 15;
            const ang = sit
                ? 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.7 + f.ph))
                : 0.7 + 0.62 * Math.sin(t * rate + f.ph);
            const [c0, c1, edge] = f.col;
            g.save();
            g.translate(f.x, f.y);
            g.rotate(sit ? f.tilt : Math.max(-0.4, Math.min(0.4, f.vx * 0.004)));
            g.scale(sc, sc);
            [-1, 1].forEach((side) => {
                g.save();
                g.scale(side * Math.max(0.06, Math.cos(ang)), 1);
                const gr = g.createRadialGradient(0, 0, 1, 0, 0, 17);
                gr.addColorStop(0, c1);
                gr.addColorStop(0.45, c0);
                gr.addColorStop(0.88, c0);
                gr.addColorStop(1, edge);
                g.fillStyle = gr;
                g.strokeStyle = edge;
                g.lineWidth = 0.7;
                g.beginPath();
                g.moveTo(0, 1);
                g.bezierCurveTo(9, 1, 14, 6, 11, 11);
                g.bezierCurveTo(7, 14, 2, 9, 0, 3);
                g.fill();
                g.stroke();
                g.beginPath();
                g.moveTo(0, -1);
                g.bezierCurveTo(4, -10, 14, -15, 17, -11);
                g.bezierCurveTo(17, -5, 10, 0, 0, 1);
                g.fill();
                g.stroke();
                g.fillStyle = edge;
                g.beginPath();
                g.moveTo(17, -11);
                g.bezierCurveTo(16, -7, 14, -6, 12, -6);
                g.bezierCurveTo(13, -9, 14, -12, 17, -11);
                g.fill();
                g.fillStyle = 'rgba(255,255,255,0.85)';
                [
                    [14.5, -9.5],
                    [12.4, -11.2],
                ].forEach(([x, y]) => {
                    g.beginPath();
                    g.arc(x, y, 0.8, 0, Math.PI * 2);
                    g.fill();
                });
                g.restore();
            });
            g.fillStyle = '#2b2118';
            g.beginPath();
            g.ellipse(0, 1.5, 1.2, 6.5, 0, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#2b2118';
            g.lineWidth = 0.6;
            g.beginPath();
            g.moveTo(-0.4, -4.5);
            g.quadraticCurveTo(-2, -8, -3.4, -10);
            g.moveTo(0.4, -4.5);
            g.quadraticCurveTo(2, -8, 3.4, -10);
            g.stroke();
            g.restore();
        };
        const leafAt = (p) => {
            fc.save();
            fc.translate(p.x, p.y);
            fc.rotate(p.rot);
            fc.scale(Math.cos(p.ph), 1);
            shape(fc, p.col, null, 0, () => {
                fc.moveTo(0, -p.r);
                fc.bezierCurveTo(p.r * 0.7, -p.r * 0.5, p.r * 0.8, p.r * 0.3, 0, p.r);
                fc.bezierCurveTo(-p.r * 0.8, p.r * 0.3, -p.r * 0.7, -p.r * 0.5, 0, -p.r);
            });
            fc.strokeStyle = 'rgba(80,30,10,0.5)';
            fc.lineWidth = 1;
            fc.beginPath();
            fc.moveTo(0, -p.r * 0.8);
            fc.lineTo(0, p.r * 1.25);
            fc.stroke();
            fc.restore();
        };
        // A sleigh and four reindeer, in colour (it flies by day), facing +x, about 200 px long at scale 1.
        const sleigh = (g, x, y, ang, sc, t) => {
            const FUR = '#8a5a34',
                DARK = '#5a3a22',
                ANTLER = '#c9a27a',
                RED = '#c8202c',
                GOLD = '#d6a83a',
                WHITE = '#f6f4ee',
                SKIN = '#f0c6a4';
            g.save();
            g.translate(x, y);
            g.rotate(ang);
            g.scale(sc, sc);
            g.lineCap = 'round';
            g.lineJoin = 'round';
            // The reins.
            g.strokeStyle = DARK;
            g.lineWidth = 1.2;
            g.beginPath();
            g.moveTo(-4, -14);
            g.lineTo(150, -14);
            g.stroke();
            for (let i = 0; i < 4; i++) {
                const rx = 40 + i * 34,
                    ph = t * 13 + i * 0.9,
                    a1 = Math.sin(ph) * 0.7,
                    a2 = Math.sin(ph + Math.PI) * 0.7;
                // Legs first, behind the body.
                g.strokeStyle = DARK;
                g.lineWidth = 2;
                [
                    [rx + 8, a1],
                    [rx + 5, a1 * 0.6],
                    [rx - 8, a2],
                    [rx - 5, a2 * 0.6],
                ].forEach(([lx, a]) => {
                    g.beginPath();
                    g.moveTo(lx, -9);
                    g.lineTo(lx + Math.sin(a) * 10, -9 + Math.cos(a) * 10);
                    g.stroke();
                });
                g.fillStyle = FUR;
                g.beginPath();
                g.ellipse(rx, -12, 12, 5.5, -0.08, 0, Math.PI * 2);
                g.fill();
                // A paler belly.
                g.fillStyle = '#b98a5e';
                g.beginPath();
                g.ellipse(rx, -9.5, 8, 2.4, -0.08, 0, Math.PI * 2);
                g.fill();
                g.strokeStyle = FUR;
                g.lineWidth = 4;
                g.beginPath();
                g.moveTo(rx + 8, -14);
                g.lineTo(rx + 15, -22);
                g.stroke();
                g.fillStyle = FUR;
                g.beginPath();
                g.ellipse(rx + 18, -23, 5.5, 2.8, 0.3, 0, Math.PI * 2);
                g.fill();
                g.strokeStyle = ANTLER;
                g.lineWidth = 1.3;
                g.beginPath();
                g.moveTo(rx + 14, -25);
                g.lineTo(rx + 11, -33);
                g.moveTo(rx + 12.5, -29);
                g.lineTo(rx + 8, -31);
                g.moveTo(rx + 15.5, -25);
                g.lineTo(rx + 16.5, -34);
                g.moveTo(rx + 16, -30);
                g.lineTo(rx + 20, -33);
                g.stroke();
                // A white tail.
                g.strokeStyle = WHITE;
                g.lineWidth = 2;
                g.beginPath();
                g.moveTo(rx - 11, -14);
                g.lineTo(rx - 15, -17);
                g.stroke();
                // A red harness strap.
                g.strokeStyle = RED;
                g.lineWidth = 1.6;
                g.beginPath();
                g.moveTo(rx + 5, -17);
                g.lineTo(rx + 7, -7.5);
                g.stroke();
            }
            // The lead reindeer's red nose, glowing.
            g.save();
            g.fillStyle = '#e0242f';
            g.shadowColor = 'rgba(255,60,60,0.9)';
            g.shadowBlur = 8;
            g.beginPath();
            g.arc(40 + 3 * 34 + 23, -22, 2.4, 0, Math.PI * 2);
            g.fill();
            g.restore();
            // The runners, in gold.
            g.strokeStyle = GOLD;
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(-48, 6);
            g.lineTo(2, 6);
            g.quadraticCurveTo(12, 6, 10, -2);
            g.stroke();
            g.beginPath();
            g.moveTo(-36, 0);
            g.lineTo(-36, 6);
            g.moveTo(-10, 0);
            g.lineTo(-10, 6);
            g.stroke();
            // The sack (behind Santa), Santa's red coat with its white trim, his face, beard and hat.
            // The sack: big and brown, its bottom down in the sleigh (hidden by the body, drawn after), drawn in a little at
            // the top by a rope round its wide neck, with a couple of presents poking out of its mouth.
            const SACK = '#7a4a2a',
                ROPE = '#e2c48a';
            g.fillStyle = SACK;
            g.beginPath();
            g.moveTo(-42, -7);
            g.bezierCurveTo(-60, -20, -61, -40, -50, -46);
            g.quadraticCurveTo(-46, -47.5, -45, -49);
            g.lineTo(-25, -49);
            g.quadraticCurveTo(-24, -47, -21, -45);
            g.bezierCurveTo(-16, -37, -17, -18, -22, -7);
            g.closePath();
            g.fill();
            // The presents, behind the mouth.
            g.save();
            g.translate(-40, -57.5);
            g.rotate(-0.2);
            g.fillStyle = GOLD;
            g.fillRect(-6.5, -5.5, 13, 11);
            g.fillStyle = '#c8202c';
            g.fillRect(-1.1, -5.5, 2.2, 11);
            g.fillRect(-6.5, -1.1, 13, 2.2);
            g.beginPath();
            g.ellipse(-3, -7.2, 3.2, 1.8, -0.5, 0, Math.PI * 2);
            g.ellipse(3, -7.2, 3.2, 1.8, 0.5, 0, Math.PI * 2);
            g.fill();
            g.restore();
            g.save();
            g.translate(-29, -56);
            g.rotate(0.22);
            g.fillStyle = '#2f8a4a';
            g.fillRect(-5, -5, 10, 10);
            g.fillStyle = GOLD;
            g.fillRect(-0.9, -5, 1.8, 10);
            g.fillRect(-5, -0.9, 10, 1.8);
            g.restore();
            // The mouth: the sack's top above the rope, flaring out a little, its edge loosely gathered.
            g.fillStyle = SACK;
            g.beginPath();
            g.moveTo(-45, -48.5);
            g.quadraticCurveTo(-50, -52, -50, -54.5);
            g.quadraticCurveTo(-46, -52.5, -43, -54);
            g.quadraticCurveTo(-39, -52, -35, -53.6);
            g.quadraticCurveTo(-31, -52, -27, -53.8);
            g.quadraticCurveTo(-23.5, -52.5, -20.5, -54.2);
            g.quadraticCurveTo(-21, -51.5, -25, -48.5);
            g.closePath();
            g.fill();
            // The rope round the neck, tied in a knot at the front with its ends hanging down.
            g.strokeStyle = ROPE;
            g.lineWidth = 1.8;
            g.beginPath();
            g.moveTo(-45.5, -49);
            g.quadraticCurveTo(-35, -47.4, -24.5, -49);
            g.stroke();
            g.lineWidth = 1.1;
            g.beginPath();
            g.moveTo(-33.5, -48);
            g.quadraticCurveTo(-35.5, -44.5, -36, -40.5);
            g.moveTo(-32.5, -48);
            g.quadraticCurveTo(-31, -44.5, -30.5, -41);
            g.stroke();
            g.fillStyle = ROPE;
            g.beginPath();
            g.arc(-33, -48, 1.5, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = RED;
            g.beginPath();
            g.ellipse(-19, -17, 8, 9, 0, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = 'rgba(60,0,10,0.35)';
            g.lineWidth = 0.9;
            g.stroke();
            g.fillStyle = SKIN;
            g.beginPath();
            g.arc(-16, -29, 4.5, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = WHITE;
            g.beginPath();
            g.moveTo(-20, -28);
            g.quadraticCurveTo(-18, -20, -13, -22);
            g.quadraticCurveTo(-11.5, -26, -12, -28);
            g.closePath();
            g.fill();
            g.fillStyle = RED;
            g.beginPath();
            g.moveTo(-21.5, -32);
            g.lineTo(-10, -32);
            g.quadraticCurveTo(-10.5, -40, -15, -44);
            g.quadraticCurveTo(-21, -46.5, -26, -42);
            g.quadraticCurveTo(-20.5, -41.5, -18.5, -38.5);
            g.quadraticCurveTo(-20.5, -35, -21.5, -32);
            g.fill();
            g.fillStyle = WHITE;
            g.beginPath();
            g.roundRect(-23, -34.5, 14.5, 4, 2);
            g.fill();
            g.beginPath();
            g.arc(-26.5, -41.5, 2.8, 0, Math.PI * 2);
            g.fill();
            // The arm holding the reins.
            g.strokeStyle = RED;
            g.lineWidth = 2.5;
            g.beginPath();
            g.moveTo(-15, -20);
            g.lineTo(-4, -14);
            g.stroke();
            // The sleigh's body in front, red with a gold rim.
            g.fillStyle = RED;
            g.beginPath();
            g.moveTo(-46, -22);
            g.quadraticCurveTo(-50, -2, -36, 0);
            g.lineTo(-2, 0);
            g.quadraticCurveTo(8, -4, 6, -14);
            g.quadraticCurveTo(2, -10, -6, -9);
            g.lineTo(-38, -9);
            g.lineTo(-40, -22);
            g.closePath();
            g.fill();
            g.strokeStyle = GOLD;
            g.lineWidth = 1.4;
            g.beginPath();
            g.moveTo(-40, -22);
            g.lineTo(-38, -9);
            g.lineTo(-6, -9);
            g.quadraticCurveTo(2, -10, 6, -14);
            g.stroke();
            g.restore();
        };

        // The red dragon, cartoon-style and flying left (about 190 px nose to tail at sc 1): a short deep chest, a long
        // slim neck that dips so the head flies low and forward, and a whip tail about half its length ending in a fan of
        // spikes; flame-shaped spines down the back, a cream banded belly, hind legs stretched back along the tail and
        // the front ones tucked; huge wings whose finger bones run on past the membrane as spikes, the membrane scalloped
        // deep between them and pinned along the back from shoulder to hip. Swept bone horns, an amber eye, open jaws.
        // glide: 0 beating, 1 wings held up in a V. fire: 0 to 1, a puff of flame from the mouth.
        // The flame's puffs as pictures made once (outer flame at six ages, two hot cores), drawn with their strength as
        // alpha: a hundred and fifty gradients a frame was the dragon's main cost on a phone.
        let FLAME = null;
        const flameSprites = () => {
            const mk = (stops) => {
                const c = document.createElement('canvas');
                c.width = c.height = 64;
                const g = c.getContext('2d'),
                    gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
                stops.forEach(([o, col]) => gr.addColorStop(o, col));
                g.fillStyle = gr;
                g.fillRect(0, 0, 64, 64);
                return c;
            };
            const outer = [0, 1, 2, 3, 4, 5].map((i) => {
                const age = i / 5;
                return mk([
                    [0, `rgba(255,${Math.round(150 - 80 * age)},30,0.7)`],
                    [0.6, `rgba(${Math.round(240 - 60 * age)},${Math.round(70 - 40 * age)},15,0.4)`],
                    [1, 'rgba(160,20,10,0)'],
                ]);
            });
            const core = [
                [255, 252, 230],
                [255, 220, 110],
            ].map((c0) =>
                mk([
                    [0, `rgba(${c0.join(',')},0.8)`],
                    [1, 'rgba(255,160,40,0)'],
                ]),
            );
            return { outer, core };
        };
        const dragonFly = (g, x, y, ang, sc, t, fire, glide = 0) => {
            const OUT = '#4a0a10',
                DARK = '#3a0c0e',
                k = 0.46 * sc;
            // A tube along points [x, y, width] (Catmull-Rom between them); returns sampled centre, widths and sides
            // (side -1 is the back, +1 the belly, for a tube running head to tail).
            const tube = (pts) => {
                const cl = [];
                for (let i = 0; i < pts.length - 1; i++) {
                    const p0 = pts[Math.max(0, i - 1)],
                        p1 = pts[i],
                        p2 = pts[i + 1],
                        p3 = pts[Math.min(pts.length - 1, i + 2)];
                    for (let s2 = 0; s2 < 6; s2++) {
                        const u = s2 / 6,
                            u2 = u * u,
                            u3 = u2 * u;
                        cl.push(
                            [0, 1, 2].map(
                                (d) =>
                                    0.5 *
                                    (2 * p1[d] +
                                        (-p0[d] + p2[d]) * u +
                                        (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2 +
                                        (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u3),
                            ),
                        );
                    }
                }
                cl.push(pts[pts.length - 1]);
                const N = cl.length - 1;
                const side = (i, sg, f = 1) => {
                    const a = cl[Math.max(0, i - 1)],
                        b = cl[Math.min(N, i + 1)],
                        dx = b[0] - a[0],
                        dy = b[1] - a[1],
                        l = Math.hypot(dx, dy) || 1,
                        r = (cl[i][2] / 2) * f;
                    return [cl[i][0] - (dy / l) * r * sg, cl[i][1] + (dx / l) * r * sg];
                };
                const path = () => {
                    g.beginPath();
                    for (let i = 0; i <= N; i++) {
                        const q = side(i, 1);
                        if (i) g.lineTo(q[0], q[1]);
                        else g.moveTo(q[0], q[1]);
                    }
                    for (let i = N; i >= 0; i--) {
                        const q = side(i, -1);
                        g.lineTo(q[0], q[1]);
                    }
                    g.closePath();
                };
                return { cl, N, side, path };
            };
            // Red, rounded: lighter along the top, deeper underneath, outlined.
            const red = (path, y0, y1, far) => {
                path();
                const gr = g.createLinearGradient(0, y0, 0, y1);
                if (far) {
                    gr.addColorStop(0, '#9a2a24');
                    gr.addColorStop(1, '#5a1014');
                } else {
                    gr.addColorStop(0, '#e2503c');
                    gr.addColorStop(0.5, '#c62e2e');
                    gr.addColorStop(1, '#861a20');
                }
                g.fillStyle = gr;
                g.fill();
                g.strokeStyle = OUT;
                g.lineWidth = 1.6;
                g.stroke();
            };
            const claws = (fx, fy, a, n, far, len = 12) => {
                for (let c = 0; c < n; c++) {
                    const ca = a + (c - (n - 1) / 2) * 0.4;
                    g.save();
                    g.translate(fx, fy);
                    g.rotate(ca);
                    g.scale(len / 12, len / 12);
                    g.beginPath();
                    g.moveTo(0, -2.6);
                    g.quadraticCurveTo(9, -3, 12, 4);
                    g.quadraticCurveTo(7, 1, 0, 2.6);
                    g.closePath();
                    g.fillStyle = far ? '#2a0a0a' : DARK;
                    g.fill();
                    g.restore();
                }
            };
            const mix = (a, b, f) => a + (b - a) * f,
                flap = 1 - glide;
            // The wingbeat: ph runs round once a beat; dn is 0 with the wings right up and 1 at the bottom of the stroke.
            const ph = t * 5.2,
                dn = (1 - Math.cos(ph)) / 2;
            const beat = mix(-0.3 + 2.35 * dn, 0.3 + 0.05 * Math.sin(t * 4), glide);
            const open = mix(0.5 + 0.5 * Math.sin(ph + 0.3), 1, glide);
            // The body rises on each downstroke; in the glide it hardly moves.
            const bob = -9 * Math.sin(ph - 0.6) * flap;
            // The spine, head end to tail tip: the neck flexes against the body's bob in an S, a wave runs back along the
            // tail a beat behind the body and whips its tip, and in the glide the tail swishes slowly instead.
            const BASE = [
                [-140, 24, 14],
                [-126, 12, 14],
                [-112, 1, 16],
                [-98, -6, 20],
                [-84, -10, 34],
                [-64, -11, 50],
                [-42, -7, 52],
                [-20, -3, 40],
                [2, -3, 27],
                [28, -5, 20],
                [60, -8, 14],
                [96, -10, 10],
                [132, -11, 7],
                [166, -12, 4.5],
                [196, -13, 2.6],
                [218, -14, 1],
            ];
            const SP = BASE.map(([a, b, c]) => {
                let dy = bob;
                if (a < -84) {
                    const u = (-84 - a) / 56;
                    dy = bob * (1 - 0.75 * u) + u * (6 * Math.sin(ph - 1.5) * flap + 4 * Math.sin(t * 1.7));
                }
                if (a > -20) {
                    const u = (a + 20) / 238;
                    dy =
                        bob * (1 - u) +
                        Math.sin(ph * 0.75 - 1.2 - u * 5) * (2 + 20 * u * u) * flap +
                        Math.sin(t * 2.2 - u * 4) * 9 * u * glide;
                }
                return [a, b + dy, c];
            });
            const legSw = 0.12 * Math.sin(ph - 2) * flap + 0.06 * Math.sin(t * 1.3);
            g.save();
            // Nose up a touch as each downstroke lifts it.
            g.translate(x, y);
            g.rotate(ang + 0.05 * Math.sin(ph - 1.2) * flap);
            g.scale(k, k);
            g.lineJoin = 'round';
            g.lineCap = 'round';
            // A wing, rooted along the back from the shoulder S to the hip H (both on the body, so it never comes away), its
            // arm and fingers laid out flat (u out along the span, v back along the body) and turned about the body's long
            // axis by the beat, seen a little from above: tall at the top of the stroke, flat as it sweeps through level,
            // reaching down under the belly at the bottom. The fingers spread on the downstroke and fold on the way up.
            const wing = (S, H, sc2, far) => {
                const uy = -Math.cos(beat) + (far ? -0.24 : 0.24) * Math.sin(beat),
                    ux = -0.32 + 0.12 * dn * flap + 0.2 * (1 - open);
                const P = (u, v) => [S[0] + (v * 1.45 + u * ux) * sc2, S[1] + u * uy * sc2];
                const fold = 1 - open;
                const a1 = 0.3 + 0.5 * fold,
                    a2 = -0.5 + 0.65 * fold;
                const elU = Math.cos(a1) * 44,
                    elV = Math.sin(a1) * 44,
                    wrU = elU + Math.cos(a2) * 62,
                    wrV = elV + Math.sin(a2) * 62;
                // Five fingers: [angle from the forearm, length]; the membrane meets each at 0.72 of its length and the bone
                // runs on beyond as a spike.
                const F = [
                    [0, 134],
                    [0.6, 124],
                    [1.2, 110],
                    [1.8, 94],
                    [2.4, 76],
                ].map(([fa, L]) => {
                    const a = a2 + 0.1 + fa * (0.55 + 0.45 * open) + 0.25 * fold;
                    return {
                        m: P(wrU + Math.cos(a) * L * 0.72, wrV + Math.sin(a) * L * 0.72),
                        tip: P(wrU + Math.cos(a) * L, wrV + Math.sin(a) * L),
                    };
                });
                const el = P(elU, elV),
                    wr = P(wrU, wrV);
                const memPath = () => {
                    g.beginPath();
                    g.moveTo(S[0], S[1]);
                    g.lineTo(el[0], el[1]);
                    g.lineTo(wr[0], wr[1]);
                    g.lineTo(F[0].m[0], F[0].m[1]);
                    let prev = F[0].m;
                    F.slice(1)
                        .map((f) => f.m)
                        .concat([H])
                        .forEach((q, i, arr) => {
                            const mx = (prev[0] + q[0]) / 2,
                                my = (prev[1] + q[1]) / 2,
                                deep = i === arr.length - 1 ? 0.25 : 0.55;
                            g.quadraticCurveTo(mx + (wr[0] - mx) * deep, my + (wr[1] - my) * deep, q[0], q[1]);
                            prev = q;
                        });
                    g.closePath();
                };
                memPath();
                const mem = g.createRadialGradient(wr[0], wr[1], 6, wr[0], wr[1], 150 * sc2);
                if (far) {
                    mem.addColorStop(0, '#8e2a1e');
                    mem.addColorStop(1, '#4a0e10');
                } else {
                    mem.addColorStop(0, '#f0783e');
                    mem.addColorStop(0.5, '#cc3a28');
                    mem.addColorStop(1, '#8a1a1a');
                }
                g.fillStyle = mem;
                g.fill();
                g.save();
                g.clip();
                // Dark blotches on the membrane, fixed to it so they move with it, and a shadow as it turns edge-on to us.
                [
                    [70, 40, 18],
                    [110, 30, 22],
                    [130, 70, 20],
                    [90, 90, 16],
                    [60, 110, 14],
                    [150, 110, 15],
                    [40, 70, 12],
                    [120, 140, 12],
                ].forEach(([u, v, r]) => {
                    const [mx, my] = P(wrU * 0.3 + u * 0.75, v),
                        rr = r * sc2 * 1.2;
                    const sp2 = g.createRadialGradient(mx, my, 0, mx, my, rr);
                    sp2.addColorStop(0, 'rgba(70,10,10,0.38)');
                    sp2.addColorStop(1, 'rgba(70,10,10,0)');
                    g.fillStyle = sp2;
                    g.fillRect(mx - rr, my - rr, rr * 2, rr * 2);
                });
                g.fillStyle = `rgba(60,8,10,${0.35 * (1 - Math.min(1, Math.abs(uy) * 1.6))})`;
                g.fillRect(S[0] - 400, S[1] - 400, 800, 800);
                g.restore();
                memPath();
                g.strokeStyle = OUT;
                g.lineWidth = 1.3;
                g.stroke();
                // Bones: arm and forearm thick, the fingers tapering out past the membrane into spikes, a clawed thumb.
                const bone = far ? '#2a0a0a' : '#4a1210';
                g.strokeStyle = bone;
                g.lineCap = 'round';
                g.lineWidth = 6 * sc2;
                g.beginPath();
                g.moveTo(S[0], S[1]);
                g.lineTo(el[0], el[1]);
                g.lineTo(wr[0], wr[1]);
                g.stroke();
                F.forEach((f) => {
                    const dx = f.tip[0] - wr[0],
                        dy = f.tip[1] - wr[1],
                        l = Math.hypot(dx, dy) || 1,
                        nx = -dy / l,
                        ny = dx / l,
                        w0 = 1.8 * sc2;
                    g.beginPath();
                    g.moveTo(wr[0] + nx * w0, wr[1] + ny * w0);
                    g.lineTo(f.tip[0], f.tip[1]);
                    g.lineTo(wr[0] - nx * w0, wr[1] - ny * w0);
                    g.closePath();
                    g.fillStyle = bone;
                    g.fill();
                });
                claws(wr[0], wr[1], Math.atan2(wr[1] - el[1], wr[0] - el[0]) - Math.PI * 0.55, 2, far, 10);
            };
            const S = [-62, -26 + bob],
                H = [10, -16 + SP[8][1] - BASE[8][1]];
            // Behind: the far wing (rooted a little higher, on the far side of the back) and the far legs.
            wing([S[0] + 8, S[1] - 5], [H[0] + 8, H[1] - 4], 0.85, true);
            const fLeg = (dx, far) => {
                // Front leg tucked under the chest, claws curled forward.
                const sw = 3 * Math.sin(ph - 1.6 + dx) * flap;
                const L = tube([
                    [-60 + dx, 4 + bob, 16],
                    [-50 + dx, 20 + bob, 11],
                    [-64 + dx, 28 + bob + sw, 8],
                ]);
                red(L.path, 0, 30, far);
                claws(-66 + dx, 28 + bob + sw, Math.PI * 0.8, 3, far, 10);
            };
            const hLeg = (dx, far) => {
                // Hind leg stretched back along the tail: thigh, shin and foot, swinging a beat behind the body.
                const hy = SP[7][1] + 10;
                g.save();
                g.translate(-16 + dx, hy);
                g.rotate(legSw + (far ? 0.06 : 0));
                const L = tube([
                    [0, 0, 24],
                    [20, 14, 13],
                    [46, 16, 8],
                    [58, 14, 6],
                ]);
                red(L.path, -8, 20, far);
                claws(60, 14, 0.15, 3, far, 11);
                g.restore();
            };
            fLeg(7, true);
            hLeg(8, true);
            // Body, neck and tail.
            const B = tube(SP);
            red(B.path, -30, 25);
            g.save();
            B.path();
            g.clip();
            [
                [-56, -16, 12],
                [-28, -14, 14],
                [6, -12, 10],
                [44, -12, 8],
                [86, -14, 6],
                [-104, -6, 6],
            ].forEach(([mx, my, r]) => {
                const sp2 = g.createRadialGradient(mx, my + bob, 0, mx, my + bob, r);
                sp2.addColorStop(0, 'rgba(90,10,14,0.4)');
                sp2.addColorStop(1, 'rgba(90,10,14,0)');
                g.fillStyle = sp2;
                g.fillRect(mx - r, my + bob - r, r * 2, r * 2);
            });
            // A sheen along the back.
            g.beginPath();
            for (let i = 8; i < B.N - 14; i++) {
                const q = B.side(i, -1, 0.55);
                if (i > 8) g.lineTo(q[0], q[1]);
                else g.moveTo(q[0], q[1]);
            }
            g.strokeStyle = 'rgba(255,190,150,0.28)';
            g.lineWidth = 4;
            g.stroke();
            // The cream belly, from the throat to the tail, in bands.
            const b0 = 2,
                b1 = B.N - 22;
            g.beginPath();
            for (let i = b0; i <= b1; i++) {
                const q = B.side(i, 1, 1.05);
                if (i > b0) g.lineTo(q[0], q[1]);
                else g.moveTo(q[0], q[1]);
            }
            for (let i = b1; i >= b0; i--) {
                const q = B.side(i, 1, 0.4 + 0.12 * Math.sin((i / B.N) * Math.PI));
                g.lineTo(q[0], q[1]);
            }
            g.closePath();
            const bel = g.createLinearGradient(0, -10, 0, 30);
            bel.addColorStop(0, '#f8e6c0');
            bel.addColorStop(1, '#d6b07c');
            g.fillStyle = bel;
            g.fill();
            g.strokeStyle = 'rgba(120,70,40,0.5)';
            g.lineWidth = 1;
            for (let i = b0 + 2; i < b1; i += 3) {
                const a2 = B.side(i, 1, 0.42),
                    b2 = B.side(i, 1, 1.05);
                g.beginPath();
                g.moveTo(a2[0], a2[1]);
                g.lineTo(b2[0], b2[1]);
                g.stroke();
            }
            g.restore();
            B.path();
            g.strokeStyle = OUT;
            g.lineWidth = 1.6;
            g.stroke();
            // Flame-shaped spines down the back, swept towards the tail, tallest over the shoulders.
            for (let i = 4; i < B.N - 4; i += 3) {
                const [px, py] = B.side(i, -1, 0.9),
                    a = B.cl[Math.max(0, i - 1)],
                    b = B.cl[Math.min(B.N, i + 1)];
                const nrm = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2,
                    hh = 5 + B.cl[i][2] * 0.45;
                g.save();
                g.translate(px, py);
                g.rotate(nrm + 0.6);
                g.beginPath();
                g.moveTo(-3.5, 1);
                g.quadraticCurveTo(-1.5, -hh * 0.6, 2.5, -hh);
                g.quadraticCurveTo(1, -hh * 0.45, 3.5, 1);
                g.closePath();
                g.fillStyle = DARK;
                g.fill();
                g.restore();
            }
            // A fan of spikes at the tip of the tail.
            {
                const e = B.cl[B.N],
                    f = B.cl[B.N - 4],
                    a = Math.atan2(e[1] - f[1], e[0] - f[0]);
                g.save();
                g.translate(e[0], e[1]);
                g.rotate(a);
                [-0.9, -0.45, 0, 0.45, 0.9].forEach((sa, i) => {
                    const L = 14 - Math.abs(sa) * 5;
                    g.save();
                    g.rotate(sa * 0.9 + Math.sin(t * 6 + i) * 0.06);
                    g.beginPath();
                    g.moveTo(-3, -1.6);
                    g.quadraticCurveTo(L * 0.6, -1, L, 0);
                    g.quadraticCurveTo(L * 0.6, 1, -3, 1.6);
                    g.closePath();
                    g.fillStyle = DARK;
                    g.fill();
                    g.restore();
                });
                g.restore();
            }
            // Head, low and forward at the end of the neck, nodding a little against each beat; its own frame faces left
            // from the neck join. Open jaws, teeth, two swept horns, an amber eye under a heavy brow, and the flame.
            {
                const p0 = SP[0],
                    p1 = SP[1],
                    na = Math.atan2(p0[1] - p1[1], p0[0] - p1[0]) - Math.PI;
                g.save();
                g.translate(p0[0], p0[1]);
                g.rotate(na * 0.2 + 0.12 + 0.07 * Math.sin(ph + 1) * flap);
                g.scale(1.3, 1.3);
                const jaw = 0.22 + 0.25 * fire + 0.04 * Math.sin(t * 3);
                // Lower jaw and the dark mouth, behind the upper head.
                g.save();
                g.translate(-4, 6);
                g.rotate(-jaw);
                g.beginPath();
                g.moveTo(0, -2);
                g.lineTo(-36, -2);
                g.lineTo(-36, 6);
                g.lineTo(0, 6);
                g.closePath();
                g.fillStyle = '#5a0e14';
                g.fill();
                const J = tube([
                    [2, 2, 11],
                    [-16, 4, 9],
                    [-34, 4, 5],
                ]);
                red(J.path, -2, 8);
                g.fillStyle = '#fff4e0';
                for (let k2 = 0; k2 < 4; k2++) {
                    const tx = -32 + k2 * 7;
                    g.beginPath();
                    g.moveTo(tx, 0);
                    g.lineTo(tx + 2, -4.5);
                    g.lineTo(tx + 4, 0);
                    g.fill();
                }
                g.restore();
                const Hd = tube([
                    [6, 0, 18],
                    [-8, -3, 23],
                    [-24, -2, 17],
                    [-38, 1, 10],
                    [-46, 3, 6],
                ]);
                red(Hd.path, -14, 10);
                g.fillStyle = '#fff4e0';
                for (let k2 = 0; k2 < 5; k2++) {
                    const tx = -44 + k2 * 6.5;
                    g.beginPath();
                    g.moveTo(tx, 4);
                    g.lineTo(tx + 2, 8.5);
                    g.lineTo(tx + 4, 4);
                    g.fill();
                }
                // Horns, swept back over the neck.
                [
                    [-6, -11, 26, -1.2, 1],
                    [2, -9, 18, -1.0, 0.8],
                ].forEach(([hx, hy, hl, ha, wd]) => {
                    g.save();
                    g.translate(hx, hy);
                    g.rotate(ha);
                    g.beginPath();
                    g.moveTo(-3.5 * wd, 0);
                    g.quadraticCurveTo(-1, -hl * 0.6, 7, -hl);
                    g.quadraticCurveTo(2, -hl * 0.5, 3.5 * wd, 0);
                    g.closePath();
                    const hg = g.createLinearGradient(-3, 0, 4, 0);
                    hg.addColorStop(0, '#f0e2c4');
                    hg.addColorStop(1, '#8a7656');
                    g.fillStyle = hg;
                    g.fill();
                    g.strokeStyle = 'rgba(60,30,20,0.6)';
                    g.lineWidth = 0.8;
                    g.stroke();
                    g.restore();
                });
                // Cheek spikes.
                [
                    [4, 2, 0.7],
                    [6, 6, 1.1],
                ].forEach(([sx2, sy2, a]) => {
                    g.save();
                    g.translate(sx2, sy2);
                    g.rotate(a);
                    g.beginPath();
                    g.moveTo(-2, 0);
                    g.lineTo(8, -2);
                    g.lineTo(-2, 3);
                    g.fillStyle = DARK;
                    g.fill();
                    g.restore();
                });
                // Eye and brow.
                g.fillStyle = '#2a0608';
                g.beginPath();
                g.ellipse(-18, -6, 4.4, 3, -0.15, 0, Math.PI * 2);
                g.fill();
                const eye = g.createRadialGradient(-18, -6, 0.2, -18, -6, 3.2);
                eye.addColorStop(0, '#fff3a0');
                eye.addColorStop(0.6, '#ffa020');
                eye.addColorStop(1, '#c04a0a');
                g.fillStyle = eye;
                g.beginPath();
                g.ellipse(-18, -6, 3.2, 2.1, -0.15, 0, Math.PI * 2);
                g.fill();
                g.fillStyle = '#1a0204';
                g.beginPath();
                g.ellipse(-19.5, -6, 0.9, 1.8, 0, 0, Math.PI * 2);
                g.fill();
                g.strokeStyle = OUT;
                g.lineWidth = 2.2;
                g.beginPath();
                g.moveTo(-26, -9);
                g.quadraticCurveTo(-18, -14, -10, -10);
                g.stroke();
                g.fillStyle = '#2a0608';
                g.beginPath();
                g.ellipse(-42, -1, 1.5, 1, -0.3, 0, Math.PI * 2);
                g.fill();
                // Fire from the mouth, following the head: a jet of flame puffs, each born white-hot at the mouth and turning
                // yellow, orange and deep red as it rushes out, spreads and fades; flickering tongues at the lips, sparks
                // flying on ahead, and a glow on the face. Added light, so it burns bright rather than looking like smoke.
                if (fire > 0.01) {
                    const len = 200 * Math.min(1, fire * 1.4),
                        hsh = (k2, m) => {
                            const v = Math.sin(k2 * 12.9898 + m * 78.233) * 43758.5453;
                            return v - Math.floor(v);
                        };
                    g.save();
                    g.globalCompositeOperation = 'lighter';
                    const glow = g.createRadialGradient(-44, 6, 0, -44, 6, 46);
                    glow.addColorStop(0, `rgba(255,170,60,${0.5 * fire})`);
                    glow.addColorStop(1, 'rgba(255,90,20,0)');
                    g.fillStyle = glow;
                    g.beginPath();
                    g.arc(-44, 6, 46, 0, Math.PI * 2);
                    g.fill();
                    // The jet, widening into a cone as it goes: first the deep orange and red of the outer flames, painted, so
                    // they stay saturated against the pale sky, then the hot yellow-white cores added on top.
                    const puffs = [];
                    for (let k2 = 0; k2 < 90; k2++) {
                        const age = (t * 2.4 + k2 / 90 + hsh(k2, 1) * 0.02) % 1,
                            d = age * len,
                            sp = (hsh(k2, 2) - 0.5) * 2;
                        puffs.push([
                            age,
                            -46 - d,
                            7 + d * 0.16 + sp * age * 62 + Math.sin(t * 19 + k2 * 1.7) * 6 * age,
                            (4 + 34 * age ** 0.75) * (0.55 + 0.45 * fire),
                            fire * (1 - age) ** 1.2,
                        ]);
                    }
                    g.globalCompositeOperation = 'source-over';
                    if (!FLAME) FLAME = flameSprites();
                    puffs
                        .slice()
                        .sort((a, b) => b[0] - a[0])
                        .forEach(([age, fx2, fy2, r, a]) => {
                            if (a <= 0.005) return;
                            g.globalAlpha = Math.min(1, a);
                            g.drawImage(FLAME.outer[Math.min(5, Math.round(age * 5))], fx2 - r, fy2 - r, r * 2, r * 2);
                        });
                    g.globalCompositeOperation = 'lighter';
                    puffs.forEach(([age, fx2, fy2, r, a]) => {
                        if (age > 0.7 || a <= 0.005) return;
                        const rc = r * 0.7;
                        g.globalAlpha = Math.min(1, a);
                        g.drawImage(FLAME.core[age < 0.2 ? 0 : 1], fx2 - rc, fy2 - rc, rc * 2, rc * 2);
                    });
                    g.globalAlpha = 1;
                    // Tongues of flame licking out of the jaws.
                    for (let k2 = 0; k2 < 5; k2++) {
                        const fl2 = 0.6 + 0.4 * Math.sin(t * 31 + k2 * 2.3),
                            L2 = (40 + 30 * hsh(k2, 3)) * fl2 * fire,
                            wd = 6 + 4 * hsh(k2, 4),
                            a2 = (hsh(k2, 5) - 0.5) * 0.7;
                        g.save();
                        g.translate(-44, 6);
                        g.rotate(Math.PI + 0.14 + a2 + 0.12 * Math.sin(t * 17 + k2));
                        const tg = g.createLinearGradient(0, 0, L2, 0);
                        tg.addColorStop(0, `rgba(255,255,235,${0.85 * fire})`);
                        tg.addColorStop(0.4, `rgba(255,200,70,${0.6 * fire})`);
                        tg.addColorStop(1, 'rgba(255,80,10,0)');
                        g.fillStyle = tg;
                        g.beginPath();
                        g.moveTo(0, -wd / 2);
                        g.quadraticCurveTo(
                            L2 * 0.5,
                            -wd * 0.8 + Math.sin(t * 40 + k2) * 2,
                            L2,
                            Math.sin(t * 25 + k2) * 3,
                        );
                        g.quadraticCurveTo(L2 * 0.5, wd * 0.8, 0, wd / 2);
                        g.closePath();
                        g.fill();
                        g.restore();
                    }
                    // Sparks.
                    for (let k2 = 0; k2 < 18; k2++) {
                        const age = (t * 1.5 + k2 / 18) % 1,
                            d = age * len * 1.25,
                            sp = (hsh(k2, 6) - 0.5) * 2;
                        const sx2 = -46 - d,
                            sy2 = 7 + d * 0.16 + sp * age * 50 - Math.sin(age * Math.PI) * 10 * hsh(k2, 7);
                        g.fillStyle = `rgba(255,${Math.round(230 - 120 * age)},120,${fire * (1 - age)})`;
                        g.beginPath();
                        g.arc(sx2, sy2, 1.6 * (1 - age * 0.5), 0, Math.PI * 2);
                        g.fill();
                    }
                    g.restore();
                }
                g.restore();
            }
            // Near legs, then the near wing.
            fLeg(0, false);
            hLeg(0, false);
            wing(S, H, 1, false);
            g.restore();
        };
        // Its flight across, f 0 to 1: a few strong beats as it climbs in from the right, then a glide with the wings held
        // up as it swoops over the top point and, clear of it, breathes fire over the left arm, then beating again as it
        // climbs away to the left.
        const dragonPath = (f, w, H0) => {
            const sm = (a, b, v) => {
                const q = clamp01((v - a) / (b - a));
                return q * q * (3 - 2 * q);
            };
            const X = (v) => w + 280 - (w + 560) * (v - 0.05 * Math.sin(Math.PI * 2 * v));
            const Yf = (v) => H0 * 0.31 - H0 * 0.16 * v + H0 * 0.07 * Math.exp(-(((v - 0.55) / 0.15) ** 2));
            const dx = X(f + 0.005) - X(f - 0.005),
                dy = Yf(f + 0.005) - Yf(f - 0.005);
            return {
                x: X(f),
                y: Yf(f),
                ang: -Math.atan2(dy, -dx) * 0.8,
                glide: sm(0.34, 0.42, f) * (1 - sm(0.76, 0.84, f)),
                fire: f > 0.44 && f < 0.78 ? Math.min(1, 1.8 * Math.sin((Math.PI * (f - 0.44)) / 0.34)) : 0,
            };
        };
        // A leek standing in the grass at (x, y), about 150 px tall at scale 1: roots, a white shaft greening upwards and
        // dark leaves folding out from the top.
        const leek = (g, x, y, k, lean, t, i) => {
            if (k <= 0.01) return;
            g.save();
            g.translate(x, y);
            g.rotate(lean);
            g.scale(k, k);
            g.strokeStyle = '#d9cfb0';
            g.lineWidth = 1;
            for (let r = 0; r < 6; r++) {
                g.beginPath();
                g.moveTo(-3 + r * 1.2, 0);
                g.quadraticCurveTo(-6 + r * 2.4, 6, -9 + r * 3.6, 9);
                g.stroke();
            }
            const sh = g.createLinearGradient(0, 0, 0, -80);
            sh.addColorStop(0, '#f4f1e6');
            sh.addColorStop(0.55, '#e8eed2');
            sh.addColorStop(1, '#8fbf5a');
            g.fillStyle = sh;
            g.beginPath();
            g.moveTo(-7, 0);
            g.quadraticCurveTo(-8, -40, -6, -80);
            g.lineTo(6, -80);
            g.quadraticCurveTo(8, -40, 7, 0);
            g.closePath();
            g.fill();
            g.strokeStyle = 'rgba(120,130,90,0.35)';
            g.lineWidth = 0.8;
            for (let l = 0; l < 3; l++) {
                g.beginPath();
                g.moveTo(-3 + l * 3, -4);
                g.lineTo(-2.5 + l * 2.5, -76);
                g.stroke();
            }
            [
                [-1, -0.55, 70, '#3f7a3a'],
                [1, 0.5, 76, '#4c8a3e'],
                [-1, -0.2, 84, '#5a9a45'],
                [1, 0.15, 64, '#36702f'],
            ].forEach(([side, a, L, col], j) => {
                const sway = Math.sin(t * 1.4 + i + j) * 0.04;
                g.save();
                g.translate(0, -78);
                g.rotate(a + sway);
                g.fillStyle = col;
                g.beginPath();
                g.moveTo(-5, 0);
                g.quadraticCurveTo(-6 + side * 4, -L * 0.6, side * 10, -L);
                g.quadraticCurveTo(4 + side * 6, -L * 0.55, 5, 0);
                g.closePath();
                g.fill();
                g.restore();
            });
            g.restore();
        };
        Object.values(LOOKS).forEach((sc) => sc.init?.(world));

        // ---- Fireworks: rockets with spark trails, then peony, willow, ring or crackle bursts. Drawn additively on the night sky.
        let rockets = [],
            sparks = [],
            flashes = [],
            glyphs = [];
        const burst = (x, y, type, col) => {
            flashes.push({ x, y, age: 0 });
            const n = { peony: 160, willow: 110, ring: 90, crackle: 130 }[type];
            const tilt = rand(0, Math.PI),
                squash = rand(0.35, 0.7);
            for (let i = 0; i < n; i++) {
                let vx, vy;
                if (type === 'ring') {
                    const a = (i / n) * Math.PI * 2,
                        sp = 210;
                    const rx = Math.cos(a) * sp,
                        ry = Math.sin(a) * sp * squash;
                    vx = rx * Math.cos(tilt) - ry * Math.sin(tilt);
                    vy = rx * Math.sin(tilt) + ry * Math.cos(tilt);
                } else {
                    const a = rand(0, Math.PI * 2),
                        sp = (type === 'willow' ? 150 : 235) * (0.35 + 0.65 * Math.cbrt(Math.random()));
                    vx = Math.cos(a) * sp;
                    vy = Math.sin(a) * sp;
                }
                sparks.push({
                    x,
                    y,
                    vx,
                    vy,
                    age: 0,
                    ph: rand(0, 6.3),
                    life: type === 'willow' ? rand(2.4, 3.2) : rand(1.3, 2.0),
                    drag: type === 'willow' ? 2.0 : 1.5,
                    grav: type === 'willow' ? 38 : 65,
                    col: type === 'willow' ? '255,196,92' : col,
                    size: type === 'willow' ? 1.6 : 2.1,
                    crackle: type === 'crackle',
                    trail: type === 'willow' ? 0.09 : 0.045,
                });
            }
        };
        const launch = (palette, x1, y1) => {
            rockets.push({
                x0: x1 + rand(-50, 50),
                x1,
                y1,
                age: 0,
                dur: rand(0.8, 1.15),
                type: pick(['peony', 'peony', 'willow', 'ring', 'crackle']),
                col: pick(palette),
            });
        };
        const stepFireworks = (g, dt) => {
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.lineCap = 'round';
            // Nothing shows in front of the land: rockets rise from behind its far edge, and sparks that fall
            // that low drop out of sight behind it.
            g.beginPath();
            g.rect(0, 0, w, h);
            g.ellipse(gx, gy, grx * 0.97, gry * 0.92, 0, 0, Math.PI * 2);
            g.clip('evenodd');
            rockets.forEach((r) => {
                r.age += dt;
                if (r.age < 0) return;
                if (r.y0 === undefined) {
                    r.x0 = Math.max(gx - grx * 0.85, Math.min(gx + grx * 0.85, r.x0));
                    r.y0 = groundAt(r.x0, -0.85);
                }
                const f = clamp01(r.age / r.dur),
                    x = r.x0 + (r.x1 - r.x0) * f,
                    y = r.y0 + (r.y1 - r.y0) * easeOut(f);
                sparks.push({
                    x,
                    y,
                    vx: rand(-15, 15),
                    vy: rand(20, 50),
                    age: 0,
                    life: rand(0.3, 0.6),
                    drag: 2,
                    grav: 30,
                    col: '255,190,120',
                    size: 1.4,
                    trail: 0.02,
                    ph: 0,
                });
                g.fillStyle = 'rgba(255,230,190,0.9)';
                g.beginPath();
                g.arc(x, y, 1.8, 0, Math.PI * 2);
                g.fill();
                if (f >= 1) {
                    r.done = true;
                    if (r.then) r.then(x, y);
                    else burst(x, y, r.type, r.col);
                }
            });
            rockets = rockets.filter((r) => !r.done);
            flashes.forEach((fl) => {
                fl.age += dt;
                const a = 1 - fl.age / 0.3;
                if (a <= 0) return;
                const gr = g.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, 70);
                gr.addColorStop(0, `rgba(255,250,235,${0.45 * a * a})`);
                gr.addColorStop(1, 'rgba(255,240,200,0)');
                g.fillStyle = gr;
                g.fillRect(fl.x - 70, fl.y - 70, 140, 140);
            });
            flashes = flashes.filter((fl) => fl.age < 0.3);
            // Sparks are drawn in batches, one path per colour, size and step of brightness, not one stroke each.
            const born = [],
                batch = new Map();
            sparks.forEach((p) => {
                p.age += dt;
                const k = Math.exp(-p.drag * dt);
                p.vx *= k;
                p.vy = p.vy * k + p.grav * dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                let a = Math.pow(clamp01(1 - p.age / p.life), 1.2);
                if (p.age > p.life * 0.55) a *= 0.55 + 0.45 * Math.sin(p.age * 38 + p.ph);
                if (p.crackle && !p.popped && p.age > p.life * 0.7) {
                    p.popped = true;
                    for (let i = 0; i < 2; i++)
                        born.push({
                            x: p.x,
                            y: p.y,
                            vx: rand(-40, 40),
                            vy: rand(-40, 40),
                            age: 0,
                            life: 0.18,
                            drag: 3,
                            grav: 0,
                            col: '255,255,255',
                            size: 2.4,
                            trail: 0.01,
                            ph: 0,
                        });
                    p.age = p.life;
                }
                const q = Math.round(a * 10);
                if (q <= 0) return;
                const key = p.col + '|' + p.size + '|' + q;
                let b = batch.get(key);
                if (!b) batch.set(key, (b = []));
                b.push(p.x - p.vx * p.trail, p.y - p.vy * p.trail, p.x, p.y);
            });
            batch.forEach((b, key) => {
                const [col, size, q] = key.split('|');
                g.strokeStyle = `rgba(${col},${q / 10})`;
                g.lineWidth = +size;
                g.beginPath();
                for (let i = 0; i < b.length; i += 4) {
                    g.moveTo(b[i], b[i + 1]);
                    g.lineTo(b[i + 2], b[i + 3]);
                }
                g.stroke();
            });
            sparks = sparks.filter((p) => p.age < p.life).concat(born);
            g.restore();
        };
        // Text spelt in sparks: sample the words, then each spark flies from the burst to its place.
        // One digit of the year, turned to follow the arc, its sparks flying in from where its rocket burst.
        const spellDigit = (ch, size, cx, cy, rot, bx, by, t) => {
            const R = Math.ceil(size * 0.9),
                c = document.createElement('canvas');
            c.width = c.height = R * 2;
            const g = c.getContext('2d', { willReadFrequently: true });
            g.translate(R, R);
            g.rotate(rot);
            g.font = `900 ${size}px Lato, Helvetica, sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillStyle = '#fff';
            g.fillText(ch, 0, size * 0.04);
            const d = g.getImageData(0, 0, R * 2, R * 2).data;
            for (let y = 0; y < R * 2; y += 4)
                for (let x = 0; x < R * 2; x += 4) {
                    if (d[(y * R * 2 + x) * 4 + 3] > 128)
                        glyphs.push({
                            tx: cx - R + x + rand(-0.8, 0.8),
                            ty: cy - R + y + rand(-0.8, 0.8),
                            bx,
                            by,
                            born: t + rand(0, 0.15),
                            ph: rand(0, 6.3),
                            arc: rand(-30, 30),
                            fall: 0,
                            vy: 0,
                        });
                }
        };

        // ---- The ground: an oval patch under the star that fades out at its edges, different for each look.
        const gx = X(397),
            gy = Y(866),
            grx = Math.min(w * 0.47, 310),
            gry = 62;
        const groundAt = (x, depth) => gy + depth * gry * Math.sqrt(Math.max(0, 1 - ((x - gx) / grx) ** 2));
        // One breeze for grass, stems and flowers: it comes and goes, reaching the left a moment sooner.
        const breeze = (t, x) => {
            const u = t - x * 0.005;
            return 0.5 + 0.35 * Math.sin(u * 0.45) + 0.15 * Math.sin(u * 1.3 + 1.7);
        };
        const SPRING_GROUND = {
            base: '#a9d985',
            blobs: ['#93cb6b', '#c2e6a0', '#9ed277'],
            sway: 0.6,
            grass: { n: 280, len: [4, 10], cols: ['#76b84c', '#8fc964', '#a9db80', '#68a843'], wd: 1.1 },
        };
        const SNOW_GROUND = { snow: true, base: '#e6eff8', blobs: ['#ffffff', '#d0deec', '#dde8f3'], sway: 0 };
        const GROUNDS = {
            spring: SPRING_GROUND,
            stdavid: SPRING_GROUND,
            stpatrick: SPRING_GROUND,
            stgeorge: SPRING_GROUND,
            easter: SPRING_GROUND,
            summer: {
                base: '#8ec25e',
                blobs: ['#79b04b', '#a9cf6f', '#c2cf7a'],
                sway: 1,
                grass: {
                    n: 380,
                    len: [12, 30],
                    cols: ['#5a9636', '#73ab45', '#8fc05a', '#b2c766'],
                    wd: 1.2,
                    seeds: 30,
                },
            },
            autumn: {
                base: '#a3a55f',
                blobs: ['#8e9a52', '#b8ad6a', '#9a8a4c', '#aab06a'],
                sway: 0.8,
                grass: { n: 340, len: [5, 13], cols: ['#7f8c44', '#9a9a52', '#b3a45c', '#8a7d42', '#a8ae62'], wd: 1.1 },
            },
            winter: SNOW_GROUND,
            christmas: SNOW_GROUND,
            newyear: SNOW_GROUND,
            midwinter: SNOW_GROUND,
            midsummer: {
                base: '#8aa84e',
                blobs: ['#7a9a44', '#9fb85e', '#b4b460'],
                sway: 1,
                grass: {
                    n: 380,
                    len: [12, 30],
                    cols: ['#5f8a36', '#78a044', '#94b04e', '#c0b45a'],
                    wd: 1.2,
                    seeds: 30,
                },
            },
            standrew: {
                base: '#93a05e',
                blobs: ['#7f8f4e', '#a3a868', '#8a8a50', '#9aa862'],
                sway: 0.8,
                grass: { n: 340, len: [5, 13], cols: ['#6f8440', '#87944c', '#9da458', '#7a7a40', '#98a65e'], wd: 1.1 },
            },
            halloween: {
                base: '#4b4a37',
                blobs: ['#3c3c2c', '#5b5a42', '#44432f'],
                sway: 0.4,
                grass: { n: 170, len: [4, 11], cols: ['#46512f', '#5a623e', '#6a6844'], wd: 1 },
            },
            bonfire: {
                base: '#3e352a',
                blobs: ['#2d271f', '#4b4033', '#352d24'],
                sway: 0.3,
                grass: { n: 110, len: [3, 8], cols: ['#45452d', '#575336'], wd: 1 },
            },
        };
        let groundImg = null,
            blades = [];
        const buildGround = (lk) => {
            const G = GROUNDS[lk];
            blades = [];
            if (!G) {
                groundImg = null;
                return;
            }
            const c = document.createElement('canvas'),
                pw = grx + 12,
                ph = gry + 12;
            c.width = pw * 2 * dpr;
            c.height = ph * 2 * dpr;
            const g = c.getContext('2d');
            g.scale(dpr, dpr);
            g.translate(pw, ph);
            g.fillStyle = G.base;
            g.beginPath();
            g.ellipse(0, 0, grx, gry, 0, 0, Math.PI * 2);
            g.fill();
            // Mottling, squashed flat as if seen at a low angle.
            for (let i = 0; i < 170; i++) {
                const x = rand(-grx, grx),
                    y = rand(-gry, gry),
                    r = rand(8, 36),
                    col = pick(G.blobs);
                g.save();
                g.translate(x, y);
                g.scale(1, 0.42);
                const rg = g.createRadialGradient(0, 0, 0, 0, 0, r);
                rg.addColorStop(0, col);
                rg.addColorStop(1, col + '00');
                g.globalAlpha = 0.5;
                g.fillStyle = rg;
                g.beginPath();
                g.arc(0, 0, r, 0, Math.PI * 2);
                g.fill();
                g.restore();
            }
            const lg = g.createLinearGradient(0, -gry, 0, gry);
            if (G.snow) {
                lg.addColorStop(0, 'rgba(255,255,255,0.35)');
                lg.addColorStop(1, 'rgba(120,150,190,0.16)');
            } else {
                lg.addColorStop(0, 'rgba(255,255,240,0.14)');
                lg.addColorStop(1, 'rgba(30,40,10,0.12)');
            }
            g.fillStyle = lg;
            g.fillRect(-pw, -ph, pw * 2, ph * 2);
            if (G.snow) {
                // A few glints in the snow.
                g.fillStyle = 'rgba(255,255,255,0.95)';
                for (let i = 0; i < 40; i++) {
                    const x = rand(-grx * 0.8, grx * 0.8),
                        y = rand(-gry * 0.7, gry * 0.7);
                    g.fillRect(x, y, 1.2, 1.2);
                }
            }
            // Fade it out towards the edge of the oval.
            g.globalCompositeOperation = 'destination-in';
            g.save();
            g.scale(1, gry / grx);
            const mg = g.createRadialGradient(0, 0, 0, 0, 0, grx);
            mg.addColorStop(0, 'rgba(0,0,0,1)');
            mg.addColorStop(0.5, 'rgba(0,0,0,0.96)');
            mg.addColorStop(0.78, 'rgba(0,0,0,0.55)');
            mg.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = mg;
            g.fillRect(-grx, -grx, grx * 2, grx * 2);
            g.restore();
            groundImg = { c, pw, ph };
            if (!G.grass) return;
            const gr = G.grass;
            for (let tries = 0; blades.length < gr.n && tries < gr.n * 8; tries++) {
                const u = rand(-1, 1),
                    v = rand(-1, 1),
                    r = Math.hypot(u, v);
                if (r > 0.97 || Math.random() > 1 - Math.pow(r, 2.2)) continue;
                blades.push({
                    x: gx + u * grx,
                    y: gy + v * gry,
                    len: rand(gr.len[0], gr.len[1]) * (1 - 0.7 * r * r),
                    lean: rand(-0.28, 0.28),
                    ci: Math.floor(Math.random() * gr.cols.length),
                    ph: rand(0, 6.3),
                    front: v > 0.3,
                    seed: false,
                });
            }
            blades.sort((a, b) => a.y - b.y);
            for (let i = 0; i < (gr.seeds || 0); i++) {
                const b = pick(blades);
                b.seed = true;
                b.len *= 1.25;
            }
        };
        const drawBlades = (g, front, t, extra) => {
            const G = GROUNDS[look];
            if (!G || !G.grass) return;
            const gr = G.grass,
                sway = G.sway + extra;
            g.save();
            g.lineCap = 'round';
            g.lineWidth = gr.wd;
            const seeds = [];
            gr.cols.forEach((col, ci) => {
                g.strokeStyle = col;
                g.beginPath();
                blades.forEach((b) => {
                    if (b.ci !== ci || b.front !== front) return;
                    const bz = breeze(t, b.x),
                        a = b.lean + (bz - 0.35) * 0.4 * sway + Math.sin(t * 2.3 + b.ph + b.x * 0.03) * 0.07 * sway;
                    const tx = b.x + Math.sin(a) * b.len,
                        ty = b.y - Math.cos(a) * b.len;
                    g.moveTo(b.x, b.y);
                    g.quadraticCurveTo(b.x + Math.sin(a * 0.3) * b.len * 0.4, b.y - b.len * 0.6, tx, ty);
                    if (b.seed) seeds.push([tx, ty, a]);
                });
                g.stroke();
            });
            g.fillStyle = '#d6c48a';
            seeds.forEach(([x, y, a]) => {
                g.save();
                g.translate(x, y);
                g.rotate(a);
                for (let j = 0; j < 4; j++) {
                    g.beginPath();
                    g.ellipse(j % 2 ? 1.3 : -1.3, -j * 2.2, 1, 2, j % 2 ? 0.4 : -0.4, 0, Math.PI * 2);
                    g.fill();
                }
                g.restore();
            });
            g.restore();
        };
        const drawGround = (g) => {
            if (!groundImg) return;
            // Snow at night goes blue-grey: a darkened copy, remade only when the darkness changes (a filter on every frame
            // is slow in some browsers).
            let img = groundImg.c;
            if (GROUNDS[look].snow && night > 0.01) {
                const dk = Math.round(0.4 * night * (look === 'midwinter' ? 0.3 : 1) * 60) / 60;
                if (dk > 0) {
                    const gd = groundImg.dark || (groundImg.dark = { c: document.createElement('canvas'), k: -1 });
                    if (gd.k !== dk) {
                        gd.c.width = img.width;
                        gd.c.height = img.height;
                        const dg = gd.c.getContext('2d');
                        dg.drawImage(img, 0, 0);
                        dg.globalCompositeOperation = 'source-atop';
                        dg.fillStyle = `rgba(0,0,0,${dk})`;
                        dg.fillRect(0, 0, img.width, img.height);
                        gd.k = dk;
                    }
                    img = gd.c;
                }
            }
            g.drawImage(img, gx - groundImg.pw, gy - groundImg.ph, groundImg.pw * 2, groundImg.ph * 2);
        };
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
        // The bonfire: logs in a cone ringed with stones, flames that lick and flicker, smoke behind the star.
        let smoke = [];
        const fireX = X(15),
            fireY = groundAt(X(15), 0.2);
        let flames = [];
        // Sticks leaning in to a point, some crossing past it, rebuilt once.
        const STICKS = Array.from({ length: 26 }, (_, i) => {
            const a = (i / 26) * Math.PI * 2 + rand(-0.12, 0.12),
                r = rand(40, 52);
            return {
                bx: Math.cos(a) * r,
                by: Math.sin(a) * r * 0.26 + 3,
                tx: rand(-8, 8) - Math.cos(a) * rand(-4, 10),
                ty: -rand(100, 130),
                w: rand(1.2, 2.4),
                front: Math.sin(a) > 0,
            };
        });
        const drawSticks = (g, front, glow) => {
            g.lineCap = 'round';
            STICKS.forEach((k) => {
                if (k.front !== front) return;
                g.strokeStyle = front ? 'rgba(40,18,6,0.8)' : '#1b0f07';
                g.lineWidth = k.w;
                g.beginPath();
                g.moveTo(fireX + k.bx, fireY + k.by);
                g.lineTo(fireX + k.tx, fireY + k.ty);
                g.stroke();
                // The side facing the fire glows.
                g.strokeStyle = `rgba(255,${(150 + 60 * glow) | 0},70,${0.35 + 0.3 * glow})`;
                g.lineWidth = Math.max(0.7, k.w * 0.4);
                const f = 0.55;
                g.beginPath();
                g.moveTo(fireX + k.bx * 0.96, fireY + k.by);
                g.lineTo(fireX + k.bx + (k.tx - k.bx) * f, fireY + k.by + (k.ty - k.by) * f);
                g.stroke();
            });
        };
        const drawFire = (g, t, dt) => {
            const glow = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3);
            // Light pooled on the ground round it.
            g.save();
            g.translate(fireX, fireY);
            g.scale(1, 0.3);
            const pg = g.createRadialGradient(0, 0, 4, 0, 0, 120);
            pg.addColorStop(0, `rgba(255,150,60,${0.55 * glow})`);
            pg.addColorStop(1, 'rgba(255,120,40,0)');
            g.fillStyle = pg;
            g.beginPath();
            g.arc(0, 0, 120, 0, Math.PI * 2);
            g.fill();
            g.restore();
            drawSticks(g, false, glow);
            drawSticks(g, true, glow);
            g.save();
            g.globalCompositeOperation = 'lighter';
            // The body of the fire: tongues that lick up through the sticks.
            for (let i = 0; i < 11; i++) {
                const off = i / 10 - 0.5,
                    nz = 0.5 + 0.5 * Math.sin(t * 6.3 + i * 1.9) * Math.sin(t * 3.7 + i * 0.7);
                const H = (55 + 110 * (1 - Math.abs(off) * 1.7)) * (0.65 + 0.4 * nz),
                    wd = 10 + 8 * (1 - Math.abs(off) * 1.5),
                    bx = fireX + off * 74,
                    base = fireY;
                const sw = Math.sin(t * 4.2 + i * 2.1) * 8 + Math.sin(t * 9.5 + i) * 3;
                const fg = g.createLinearGradient(0, base, 0, base - H);
                fg.addColorStop(0, 'rgba(255,250,215,0.85)');
                fg.addColorStop(0.3, 'rgba(255,196,80,0.6)');
                fg.addColorStop(0.7, 'rgba(240,110,25,0.32)');
                fg.addColorStop(1, 'rgba(180,50,10,0)');
                g.fillStyle = fg;
                g.beginPath();
                g.moveTo(bx - wd, base);
                g.bezierCurveTo(
                    bx - wd * 1.1,
                    base - H * 0.35,
                    bx + sw * 0.4 - wd * 0.4,
                    base - H * 0.7,
                    bx + sw,
                    base - H,
                );
                g.bezierCurveTo(
                    bx + sw * 0.4 + wd * 0.4,
                    base - H * 0.7,
                    bx + wd * 1.1,
                    base - H * 0.35,
                    bx + wd,
                    base,
                );
                g.closePath();
                g.fill();
            }
            // Loose flames that break off the top and burn out as they rise.
            for (let i = 0; i < 70 * dt; i++)
                flames.push({
                    x: fireX + rand(-24, 24),
                    y: fireY - rand(30, 110),
                    vx: rand(-12, 12),
                    vy: -rand(70, 130),
                    r: rand(7, 13),
                    age: 0,
                    life: rand(0.45, 0.9),
                });
            flames.forEach((f) => {
                f.age += dt;
                f.x += (f.vx + Math.sin(t * 6 + f.r) * 15) * dt;
                f.y += f.vy * dt;
                const k = f.age / f.life,
                    r = f.r * (1 - 0.6 * k);
                const fg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
                fg.addColorStop(0, `rgba(255,${(200 - 120 * k) | 0},${(90 - 70 * k) | 0},${0.5 * (1 - k)})`);
                fg.addColorStop(1, 'rgba(220,70,20,0)');
                g.fillStyle = fg;
                g.beginPath();
                g.ellipse(f.x, f.y, r * 0.7, r * 1.3, 0, 0, Math.PI * 2);
                g.fill();
            });
            flames = flames.filter((f) => f.age < f.life);
            const cg = g.createRadialGradient(fireX, fireY - 30, 2, fireX, fireY - 30, 60);
            cg.addColorStop(0, `rgba(255,235,170,${0.45 * glow})`);
            cg.addColorStop(1, 'rgba(255,140,40,0)');
            g.fillStyle = cg;
            g.beginPath();
            g.arc(fireX, fireY - 30, 60, 0, Math.PI * 2);
            g.fill();
            g.restore();
            // Logs lying across the front and a heap of glowing embers, over the foot of the flames.
            g.save();
            const heap = g.createLinearGradient(0, fireY - 10, 0, fireY + 8);
            heap.addColorStop(0, '#5a1e08');
            heap.addColorStop(1, '#170a04');
            g.fillStyle = heap;
            g.beginPath();
            g.moveTo(fireX - 62, fireY + 6);
            for (let i = 0; i <= 14; i++) {
                const x = fireX - 62 + i * (124 / 14);
                g.lineTo(x, fireY - 3 - Math.sin(i * 1.7) * 3 - (1 - Math.abs(i - 7) / 7) * 7);
            }
            g.lineTo(fireX + 62, fireY + 6);
            g.quadraticCurveTo(fireX, fireY + 13, fireX - 62, fireY + 6);
            g.fill();
            [
                [-58, 6, -4, -10],
                [56, 8, 6, -6],
                [-26, 10, 34, 8],
                [-8, 4, 40, -9],
            ].forEach(([x1, y1, x2, y2]) => {
                const lg = g.createLinearGradient(0, fireY + Math.min(y1, y2) - 4, 0, fireY + Math.max(y1, y2) + 4);
                lg.addColorStop(0, '#6a3214');
                lg.addColorStop(1, '#1e0f07');
                g.strokeStyle = lg;
                g.lineWidth = 7;
                g.lineCap = 'round';
                g.beginPath();
                g.moveTo(fireX + x1, fireY + y1);
                g.lineTo(fireX + x2, fireY + y2);
                g.stroke();
                g.strokeStyle = `rgba(255,140,50,${0.5 + 0.3 * glow})`;
                g.lineWidth = 1.6;
                g.beginPath();
                g.moveTo(fireX + x1, fireY + y1 - 3);
                g.lineTo(fireX + x2, fireY + y2 - 3);
                g.stroke();
            });
            g.restore();
            // Embers glowing in the bed.
            g.save();
            g.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 14; i++) {
                const a = i * 2.4,
                    r = 6 + (i % 5) * 5,
                    fl = 0.5 + 0.5 * Math.sin(t * 7 + i * 1.3);
                g.fillStyle = `rgba(255,${(110 + 60 * fl) | 0},40,${0.5 * fl})`;
                g.beginPath();
                g.ellipse(fireX + Math.cos(a) * r, fireY + 2 + Math.sin(a) * r * 0.22, 3.5, 1.6, 0, 0, Math.PI * 2);
                g.fill();
            }
            g.restore();
        };
        const groundStems = (lk) => {
            if (lk === 'summer') {
                const kinds = [
                    'poppy',
                    'daisy',
                    'echinacea',
                    'rudbeckia',
                    'cornflower',
                    'daisy',
                    'poppy',
                    'echinacea',
                    'rudbeckia',
                ];
                const xs = [];
                for (let tries = 0; xs.length < kinds.length && tries < 200; tries++) {
                    const x = gx + grx * rand(-0.82, 0.82);
                    if (!xs.some((o) => Math.abs(o - x) < 34)) xs.push(x);
                }
                xs.map((x, i) => ({ x, y: groundAt(x, rand(-0.5, 0.75)), kind: kinds[i] }))
                    .sort((p, q) => p.y - q.y)
                    .forEach(({ x, y, kind }, i) => {
                        const [a, b] = SIZE[kind],
                            back = (gy - y) / gry;
                        stems.push({
                            ground: true,
                            gx: x,
                            gy: y,
                            kind,
                            born: 1 + i * 0.45 + rand(0, 0.3),
                            len: rand(85, 185) * (1 + 0.15 * back),
                            lean: rand(-0.12, 0.12),
                            bend: rand(-1, 1),
                            size: rand(a, b) * (1.05 - 0.12 * back),
                            ph: rand(0, 6.3),
                            spin: rand(0, 6.3),
                            tip: null,
                            open: 0,
                        });
                    });
            }
            if (lk === 'spring' || lk === 'stdavid') {
                // A patch of daffodils on the left of the ground, where the presents and the snowman stand in other seasons
                // (on St David's Day a bigger clump, and no crocuses).
                const nd = lk === 'stdavid' ? 12 : 8;
                for (let i = 0; i < nd; i++) {
                    const x = gx + grx * (-0.74 + i * (lk === 'stdavid' ? 0.04 : 0.045) + rand(-0.015, 0.015)),
                        [a, b] = SIZE.daffodil,
                        white = Math.random() < 0.25;
                    stems.push({
                        ground: true,
                        gx: x,
                        gy: groundAt(x, rand(-0.35, 0.25)),
                        kind: 'daffodil',
                        col: white ? '#fff6d8' : '#fbe46a',
                        mid: white ? '#f6b21e' : pick(['#f39a1c', '#f7c43a']),
                        born: 1 + i * 0.3 + rand(0, 0.3),
                        len: rand(80, 125),
                        lean: rand(-0.1, 0.1),
                        bend: rand(-1, 1),
                        size: rand(a, b),
                        ph: rand(0, 6.3),
                        spin: rand(0, 6.3),
                        tip: null,
                        open: 0,
                    });
                }
                // Crocuses tucked in among them, some between the daffodils and a couple at the front edge of the clump.
                if (lk === 'spring')
                    [
                        [-0.75, 0.3],
                        [-0.68, 0.05],
                        [-0.61, 0.45],
                        [-0.535, -0.1],
                        [-0.47, 0.35],
                        [-0.4, 0.1],
                        [-0.36, 0.5],
                    ].forEach(([u, dep], i) => {
                        const x = gx + grx * (u + rand(-0.01, 0.01)),
                            [a, b] = SIZE.crocus;
                        stems.push({
                            ground: true,
                            gx: x,
                            gy: groundAt(x, dep + rand(-0.05, 0.05)),
                            kind: 'crocus',
                            col: pick(['#8a5cc8', '#b490e6', '#f3eefa', '#8a5cc8']),
                            born: 2 + i * 0.25,
                            len: rand(30, 40),
                            lean: rand(-0.08, 0.08),
                            bend: 0,
                            size: rand(a, b),
                            ph: rand(0, 6.3),
                            spin: rand(0, 6.3),
                            tip: null,
                            open: 0,
                        });
                    });
                stems.sort((p, q) => p.gy - q.gy);
            }
            if (lk === 'midsummer') {
                // Ox-eye daisies and dandelion clocks scattered through the long grass.
                const kinds = ['clock', 'daisy', 'clock', 'daisy', 'clock', 'daisy', 'clock', 'daisy', 'clock'];
                const xs = [];
                for (let tries = 0; xs.length < kinds.length && tries < 200; tries++) {
                    const x = gx + grx * rand(-0.82, 0.82);
                    if (!xs.some((o) => Math.abs(o - x) < 34)) xs.push(x);
                }
                xs.map((x, i) => ({ x, y: groundAt(x, rand(-0.5, 0.75)), kind: kinds[i] }))
                    .sort((p, q) => p.y - q.y)
                    .forEach(({ x, y, kind }, i) => {
                        const [a, b] = SIZE[kind];
                        stems.push({
                            ground: true,
                            gx: x,
                            gy: y,
                            kind,
                            born: 1 + i * 0.4 + rand(0, 0.3),
                            len: rand(70, 140),
                            lean: rand(-0.12, 0.12),
                            bend: rand(-1, 1),
                            size: rand(a, b),
                            ph: rand(0, 6.3),
                            spin: rand(0, 6.3),
                            tip: null,
                            open: 0,
                            left: 1,
                        });
                    });
            }
            if (lk === 'standrew') {
                // A clump of tall thistles on the left of the ground, where the other scenes' clumps stand.
                [
                    [-0.76, 0.15, 115],
                    [-0.68, -0.3, 150],
                    [-0.6, 0.35, 100],
                    [-0.53, -0.05, 135],
                    [-0.46, 0.25, 110],
                ].forEach(([u, dep, len], i) => {
                    const x = gx + grx * (u + rand(-0.01, 0.01)),
                        [a, b] = SIZE.thistle,
                        c = pick(THISTLES);
                    stems.push({
                        ground: true,
                        gx: x,
                        gy: groundAt(x, dep),
                        kind: 'thistle',
                        col: c[1],
                        mid: c[2],
                        born: 1.2 + i * 0.4,
                        len: len * rand(0.92, 1.08),
                        lean: rand(-0.08, 0.08),
                        bend: rand(-0.6, 0.6),
                        size: rand(a, b),
                        ph: rand(0, 6.3),
                        spin: rand(0, 6.3),
                        tip: null,
                        open: 0,
                    });
                });
                stems.sort((p, q) => p.gy - q.gy);
            }
            if (lk === 'stgeorge') {
                // A rose bush on the left of the ground: red roses on stems of different heights, close together.
                [
                    [-0.76, 0.1, 70],
                    [-0.7, -0.25, 105],
                    [-0.66, 0.35, 60],
                    [-0.61, -0.05, 120],
                    [-0.56, 0.25, 85],
                    [-0.51, -0.3, 100],
                    [-0.47, 0.15, 65],
                ].forEach(([u, dep, len], i) => {
                    const x = gx + grx * (u + rand(-0.01, 0.01)),
                        [a, b] = SIZE.rose;
                    stems.push({
                        ground: true,
                        gx: x,
                        gy: groundAt(x, dep),
                        kind: 'rose',
                        red: pick(ROSES).slice(1),
                        born: 1 + i * 0.35 + rand(0, 0.3),
                        len: len * rand(0.9, 1.1),
                        lean: rand(-0.12, 0.12),
                        bend: rand(-1, 1),
                        size: rand(a, b) * 0.85,
                        ph: rand(0, 6.3),
                        spin: rand(0, 6.3),
                        tip: null,
                        open: 0,
                    });
                });
                stems.sort((p, q) => p.gy - q.gy);
            }
            if (lk === 'autumn') {
                const kinds = [
                    'bronze',
                    'seedhead',
                    'aster',
                    'plume',
                    'bronze',
                    'aster',
                    'plume',
                    'seedhead',
                    'aster',
                    'plume',
                ];
                const xs = [];
                for (let tries = 0; xs.length < kinds.length && tries < 200; tries++) {
                    const x = gx + grx * rand(-0.82, 0.82);
                    if (!xs.some((o) => Math.abs(o - x) < 30)) xs.push(x);
                }
                xs.map((x, i) => ({ x, y: groundAt(x, rand(-0.5, 0.7)), kind: kinds[i] }))
                    .sort((p, q) => p.y - q.y)
                    .forEach(({ x, y, kind }) => {
                        const [a, b] = SIZE[kind];
                        stems.push({
                            ground: true,
                            gx: x,
                            gy: y,
                            kind,
                            dry: true,
                            droop: (Math.random() < 0.5 ? -1 : 1) * rand(0.06, 0.26),
                            born: -10,
                            len: kind === 'plume' ? rand(130, 180) : rand(75, 150),
                            lean: rand(-0.1, 0.1),
                            bend: rand(-1, 1),
                            size: rand(a, b),
                            ph: rand(0, 6.3),
                            spin: rand(0, 6.3),
                            tip: null,
                            open: 0,
                        });
                    });
                // Two clumps still in flower.
                [
                    [-0.5, 0.3],
                    [0.48, 0.15],
                ].forEach(([u, dep]) => {
                    for (let j = 0; j < 3; j++) {
                        const x = gx + grx * u + (j - 1) * 13,
                            kind = j === 1 ? 'bronze' : 'aster',
                            [a, b] = SIZE[kind];
                        stems.push({
                            ground: true,
                            gx: x,
                            gy: groundAt(x, dep + j * 0.12),
                            kind,
                            dry: true,
                            fresh: true,
                            droop: rand(-0.12, 0.12),
                            born: -10,
                            len: rand(85, 125),
                            lean: (j - 1) * 0.12,
                            bend: rand(-1, 1),
                            size: rand(a, b) * 1.1,
                            ph: rand(0, 6.3),
                            spin: rand(0, 6.3),
                            tip: null,
                            open: 0,
                        });
                    }
                });
            }
        };

        // ---- State for the current look.
        let look = null,
            since = 0,
            last = performance.now(),
            ev = null,
            nextEv = 0,
            evCount = 0,
            relStart = null,
            shed = false;
        let coins = [],
            flakes = [],
            chunks = [],
            drops = [],
            beads = [],
            wake = [],
            leaves = [],
            embers = [],
            trail = [],
            flowers = [],
            nextBloom = 0,
            petals = [],
            pen = null,
            seeds = [],
            fireflies = [],
            gold = 0;
        let stems = [],
            bees = [],
            flies = [],
            splashes = [],
            day = 0,
            paleSky = 0,
            shove = 0,
            shoveV = 0;
        let shakeAt = -99,
            shakeShed = true;
        // The star's own moves, now and then (the relief's rise among them).
        let tiltV = 0,
            tiltE = 0;
        const breathAxis = new T.Vector3(),
            breathQ = new T.Quaternion(),
            keyLow = new T.Vector3(),
            breathH = new T.Vector3();
        const spinC = new T.Vector3(),
            spinD = new T.Vector3(),
            spinQ = new T.Quaternion(),
            spinZ = new T.Vector3(0, 0, 1);
        let flipOrder = null,
            runAt = 0,
            runNext = 0;
        let move = null,
            nextMove = 20,
            windUp = 0,
            ringAt = () => 0;
        const ripV = new T.Vector3();
        let acc = 0,
            drift = 0,
            nextRocket = 0,
            night = 0;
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
        const flake = (anywhere, fromLeft) => ({
            x: fromLeft ? rand(-30, -5) : rand(-40, w + 40),
            y: anywhere || fromLeft ? rand(-10, h) : rand(-60, -5),
            r: rand(1.3, 3.4),
            vy: rand(22, 45),
            vx: rand(-5, 5),
            ph: rand(0, 6.3),
        });
        const leaf = (anywhere, fromLeft) => ({
            x: fromLeft ? rand(-40, -10) : rand(-20, w),
            y: fromLeft ? rand(0, h * 0.8) : anywhere ? rand(-10, h) : rand(-40, -10),
            vx: rand(-6, 15),
            vy: rand(22, 38),
            r: rand(7, 11),
            rot: rand(0, 6.3),
            spin: rand(-2, 2),
            ph: rand(0, 6.3),
            col: pick(LEAF),
            sticky: Math.random() < 0.85,
            rest: 0,
        });
        // Summer: stems grow up from the level top edges of the pieces, each with a flower at its tip.
        const KINDS = ['poppy', 'daisy', 'echinacea', 'rudbeckia', 'cornflower', 'rose', 'rose'];
        const SIZE = {
            poppy: [21, 26],
            daisy: [19, 23],
            cornflower: [16, 19],
            echinacea: [22, 26],
            rudbeckia: [20, 24],
            rose: [27, 31],
            thistle: [26, 30],
            clock: [24, 28],
            bronze: [19, 22],
            seedhead: [17, 20],
            aster: [13, 16],
            plume: [20, 24],
            daffodil: [34, 40],
            crocus: [26, 30],
        };
        const plantStems = () => {
            const spots = [];
            // Level edges first, then gentler slopes if there is room for more.
            const runs = [...ledges]
                .sort(() => Math.random() - 0.5)
                .concat(caps.filter((c) => c.flat <= 0.6 && c.flat > 0.4));
            for (const c of runs) {
                if (spots.length >= 10) break;
                for (let tries = 0; tries < 5; tries++) {
                    const f = rand(0.2, 0.8),
                        sx = c.a[0] + (c.b[0] - c.a[0]) * f,
                        sy = c.a[1] + (c.b[1] - c.a[1]) * f;
                    if (!painted(sx, sy + 6) || spots.some((o) => Math.hypot(o.sx - sx, o.sy - sy) < 56)) continue;
                    spots.push({ sx, sy: sy + 2, k: c.k });
                    break;
                }
            }
            // Then a few growing straight out of the paint.
            for (let i = 0; i < 30 && spots.length < 14; i++) {
                const sp = randomPaint(56, spots);
                if (sp) spots.push(sp);
            }
            const kinds = [...KINDS].sort(() => Math.random() - 0.5);
            while (kinds.length < spots.length) kinds.push(pick(KINDS));
            spots.forEach((p, i) => {
                const kind = kinds[i],
                    [a, b] = SIZE[kind];
                stems.push({
                    ...p,
                    kind,
                    born: 0.4 + i * 0.4 + rand(0, 0.3),
                    len: rand(30, 56),
                    lean: rand(-0.2, 0.2),
                    bend: rand(-1, 1),
                    size: rand(a, b),
                    ph: rand(0, 6.3),
                    spin: rand(0, 6.3),
                    tip: null,
                    open: 0,
                });
            });
            for (let i = 0; i < 4; i++)
                bees.push({
                    kind: 'bee',
                    x: i % 2 ? w + 20 : -20,
                    y: rand(h * 0.2, h * 0.6),
                    vx: 0,
                    vy: 0,
                    enter: 5 + i * 3,
                    state: 'wander',
                    target: null,
                    next: 0,
                    ph: rand(0, 6.3),
                });
        };
        const bloom = (born) => {
            // Of a dozen places on the paint, the one furthest from the flowers already out, so they spread over the star
            // rather than bunching.
            const others = flowers.filter((f) => born < f.dies);
            let spot = null,
                best = -1;
            for (let c = 0; c < 12; c++) {
                const sp = randomPaint(95, others);
                if (!sp) continue;
                const d = others.length
                    ? Math.min(...others.map((o) => Math.hypot(o.sx - sp.sx, o.sy - sp.sy)))
                    : rand(0, 1);
                if (d > best) {
                    best = d;
                    spot = sp;
                }
            }
            if (spot)
                flowers.push({
                    ...spot,
                    born,
                    dies: born + rand(24, 32),
                    size: rand(0.8, 1.2),
                    fl: pick(LOOKS[look].blooms ?? SPRING_FLOWERS),
                    spin: rand(0, 6),
                });
        };
        const bloomAt = (sx, sy, t) => {
            if (!painted(sx, sy) || (sy < topY + 120 && Math.abs(sx - 400) < 110)) return false;
            if (flowers.some((f) => t < f.dies && Math.hypot(f.sx - sx, f.sy - sy) < 100)) return false;
            flowers.push({
                sx,
                sy,
                k: pieceAt(sx, sy),
                born: t + 0.15,
                dies: t + rand(24, 32),
                size: rand(0.8, 1.2),
                fl: pick(LOOKS[look].blooms ?? SPRING_FLOWERS),
                spin: rand(0, 6),
            });
            return true;
        };
        // A cumulus built from cPuffs: a flat-ish base row, a mound and a tower, with small cPuffs round the
        // upper rim. They melt into one another (a smooth union of spheres), are lit from the upper left with
        // self-shadowing, and go grey underneath. It forms base first, then billows up.
        const CW = 360,
            CH = 180;
        const hash = (x, y) => {
            let k = Math.imul(x, 374761393) + Math.imul(y, 668265263);
            k = Math.imul(k ^ (k >>> 13), 1274126177);
            return ((k ^ (k >>> 16)) >>> 0) / 4294967295;
        };
        const vnoise = (x, y) => {
            const xi = Math.floor(x),
                yi = Math.floor(y),
                xf = x - xi,
                yf = y - yi;
            const u = xf * xf * (3 - 2 * xf),
                v = yf * yf * (3 - 2 * yf);
            const a = hash(xi, yi),
                b = hash(xi + 1, yi),
                c = hash(xi, yi + 1),
                d = hash(xi + 1, yi + 1);
            return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
        };
        const fbm = (x, y) => {
            let s = 0,
                a = 0.5,
                f = 1;
            for (let o = 0; o < 4; o++) {
                s += a * vnoise(x * f + o * 31, y * f - o * 17);
                a *= 0.5;
                f *= 2.03;
            }
            return s;
        };
        // Puffs: [x, y, r, z, delay]. A flat-ish base row, a mound over it, a tower on top, then
        // little sub-cPuffs round the upper rim of each so the top goes cauliflower.
        const C_BASE = 142;
        const cPuffs = [];
        const addPuff = (x, y, r, z, dl) => cPuffs.push([x, y, r, z, dl]);
        for (let i = 0; i < 8; i++) {
            const x = 62 + i * 34 + rand(-5, 5);
            addPuff(x, C_BASE - 22 + rand(-3, 3), rand(25, 31), rand(0, 8), 0.05 + Math.abs(i - 3.5) * 0.04);
        }
        [
            [120, 104, 38],
            [176, 96, 44],
            [236, 104, 40],
            [286, 116, 30],
            [84, 118, 28],
        ].forEach(([x, y, r], i) => addPuff(x + rand(-4, 4), y + rand(-4, 4), r, 14 + rand(0, 8), 0.2 + i * 0.03));
        [
            [152, 66, 32],
            [196, 58, 36],
            [232, 74, 28],
            [176, 38, 24],
        ].forEach(([x, y, r], i) => addPuff(x + rand(-3, 3), y + rand(-3, 3), r, 26 + rand(0, 6), 0.38 + i * 0.05));
        const cCore = cPuffs.length;
        for (let i = 0; i < cCore; i++) {
            const [x, y, r, z, dl] = cPuffs[i];
            if (y > 118) continue;
            const n = 3;
            for (let j = 0; j < n; j++) {
                const a = -Math.PI / 2 + (j - (n - 1) / 2) * 0.85 + rand(-0.2, 0.2);
                const rr = r * rand(0.36, 0.48);
                addPuff(
                    x + Math.cos(a) * (r - rr * 0.55),
                    y + Math.sin(a) * (r - rr * 0.55),
                    rr,
                    z + r * 0.35,
                    dl + 0.12 + j * 0.03,
                );
            }
        }
        const cHeight = new Float32Array(CW * CH),
            cCov = new Float32Array(CW * CH);
        const cloudCanvas = document.createElement('canvas');
        cloudCanvas.width = CW;
        cloudCanvas.height = CH;
        const ccx = cloudCanvas.getContext('2d');
        const cloudImg = ccx.createImageData(CW, CH);
        const seedX = rand(0, 500),
            seedY = rand(0, 500);
        const cAcc = new Float32Array(CW * CH);
        // The cloud's noise doesn't change as it grows: worked out once, the first time, not on every re-shape.
        let cN1 = null,
            cN2 = null,
            cN3 = null;
        const shapeCloud = (grow) => {
            if (!cN1) {
                cN1 = new Float32Array(CW * CH);
                cN2 = new Float32Array(CW * CH);
                cN3 = new Float32Array(CW);
                for (let y = 0; y < CH; y++)
                    for (let x = 0; x < CW; x++) {
                        cN1[y * CW + x] = fbm(x / 10 + seedX, y / 10 + seedY);
                        cN2[y * CW + x] = vnoise(x / 11 + seedY, y / 11 + seedX);
                    }
                for (let x = 0; x < CW; x++) cN3[x] = vnoise(x / 26 + seedX, 3.1);
            }
            cAcc.fill(0);
            cCov.fill(0);
            const K = 0.3;
            for (const [px, py, pr, pz, dl] of cPuffs) {
                const k = smooth((grow - dl) / 0.45);
                if (k <= 0) continue;
                const r = pr * (0.62 + 0.38 * k),
                    r0 = r * 1.14;
                const x0 = Math.max(0, Math.floor(px - r0)),
                    x1 = Math.min(CW - 1, Math.ceil(px + r0));
                const y0 = Math.max(0, Math.floor(py - r0)),
                    y1 = Math.min(CH - 1, Math.ceil(py + r0));
                for (let y = y0; y <= y1; y++)
                    for (let x = x0; x <= x1; x++) {
                        const i = y * CW + x,
                            dx = x - px,
                            dy = y - py;
                        const rr = r * (0.92 + 0.2 * cN1[i]);
                        const d2 = dx * dx + dy * dy;
                        if (d2 >= rr * rr) continue;
                        // Smooth union of the cPuffs, so lobes melt into each other rather than meeting at a seam.
                        const hz = d2 < r * r ? Math.sqrt(r * r - d2) : 0;
                        cAcc[i] += Math.exp(K * (pz + hz));
                        cCov[i] = Math.max(
                            cCov[i],
                            smooth(((1 - Math.sqrt(d2) / rr) * rr) / (4 + 14 * (1 - k))) * k * k,
                        );
                    }
            }
            for (let y = 0; y < CH; y++)
                for (let x = 0; x < CW; x++) {
                    const i = y * CW + x;
                    cHeight[i] = cAcc[i] > 0 ? Math.log(cAcc[i]) / K + 2.2 * cN2[i] : -50;
                }
            const d = cloudImg.data;
            const LIT = [-0.42, -0.7, 0.58];
            for (let y = 0; y < CH; y++)
                for (let x = 0; x < CW; x++) {
                    const i = y * CW + x;
                    if (cCov[i] <= 0) {
                        d[i * 4 + 3] = 0;
                        continue;
                    }
                    const hl = cHeight[y * CW + Math.max(0, x - 1)],
                        hr = cHeight[y * CW + Math.min(CW - 1, x + 1)];
                    const hu = cHeight[Math.max(0, y - 1) * CW + x],
                        hd = cHeight[Math.min(CH - 1, y + 1) * CW + x];
                    let gx = Math.max(-6, Math.min(6, (hr - hl) / 2)),
                        gy = Math.max(-6, Math.min(6, (hd - hu) / 2));
                    const ml = Math.hypot(gx, gy, 1);
                    let lam = (-gx * LIT[0] - gy * LIT[1] + LIT[2]) / ml;
                    lam = clamp01((lam + 0.3) / 1.3);
                    let sh = 0;
                    for (let s = 1; s <= 16; s++) {
                        const qx = Math.round(x + s * 1.5 * LIT[0]),
                            qy = Math.round(y + s * 1.5 * LIT[1]);
                        if (qx < 0 || qy < 0 || qx >= CW) break;
                        const hq = cHeight[qy * CW + qx],
                            rise = cHeight[i] + s * 1.5 * LIT[2] * 1.4;
                        if (hq > rise) sh = Math.max(sh, clamp01((hq - rise) / 14));
                    }
                    let l = lam * (1 - 0.5 * sh);
                    const under = smooth((y - (C_BASE - 60)) / 70);
                    l = clamp01(l * (1 - 0.5 * under) + 0.1);
                    const baseCut = smooth((C_BASE + 8 * (cN3[x] - 0.5) - y) / 6);
                    // Tops stay a touch off-white and the rim goes grey, so the cloud still reads on a white page.
                    const rim = smooth((Math.hypot(gx, gy) - 1.2) / 3);
                    l = l * (1 - 0.22 * rim);
                    d[i * 4] = 88 + 150 * l;
                    d[i * 4 + 1] = 96 + 146 * l;
                    d[i * 4 + 2] = 118 + 131 * l;
                    d[i * 4 + 3] = 255 * cCov[i] * baseCut * Math.min(1, grow * 2);
                }
            ccx.putImageData(cloudImg, 0, 0);
        };
        let cloudGrow = -1;
        const rainCloud = (g, x, y, grow, t) => {
            if (grow <= 0.01) return;
            if (Math.abs(grow - cloudGrow) > 0.025 || (grow >= 1 && cloudGrow < 1)) {
                shapeCloud(grow);
                cloudGrow = grow;
            }
            const sc = 0.86 + Math.sin(t * 0.6) * 0.008;
            g.drawImage(cloudCanvas, x - (CW / 2) * sc, y - 120 * sc, CW * sc, CH * sc);
        };
        const reset = (now) => {
            look = this.state.look;
            since = now;
            tintPieces(
                LOOKS[look].tint ? [LOOKS[look].tint[0], LOOKS[look].tint[1] * pres] : null,
                LOOKS[look].night ? pres : 0,
            );
            paintStarArt();
            ev = null;
            nextEv = 3;
            evCount = 0;
            relStart = null;
            shed = false;
            shakeAt = -99;
            shakeShed = true;
            move = null;
            nextMove = 18;
            chunks = [];
            drops = [];
            beads = [];
            wake = [];
            trail = [];
            rockets = [];
            sparks = [];
            flashes = [];
            glyphs = [];
            embers = [];
            flowers = [];
            nextBloom = 0;
            flakes = [];
            leaves = [];
            stems = [];
            bees = [];
            flies = [];
            splashes = [];
            coins = [];
            petals = [];
            pen = null;
            seeds = [];
            fireflies = [];
            buildGround(look);
            buildProps(look);
            smoke = [];
            flames = [];
            if (look === 'summer') plantStems();
            if (
                look === 'summer' ||
                look === 'autumn' ||
                look === 'spring' ||
                look === 'stdavid' ||
                look === 'stgeorge' ||
                look === 'standrew' ||
                look === 'midsummer'
            )
                groundStems(look);
            acc = look === 'newyear' ? 0.3 : 0.35;
            drift = 0;
            nextRocket = 0.4;
            if (look === 'winter' || look === 'christmas' || look === 'newyear' || look === 'midwinter')
                for (let i = 0; i < (look === 'midwinter' ? 45 : 130); i++) flakes.push(flake(true));
            if (look === 'autumn') for (let i = 0; i < 12; i++) leaves.push(leaf(true));
            LOOKS[look].reset?.(world);
            if (
                look === 'spring' ||
                look === 'stdavid' ||
                look === 'stpatrick' ||
                look === 'stgeorge' ||
                look === 'standrew' ||
                look === 'midsummer'
            )
                for (let i = 0; i < 7; i++) bloom(0.4 + i * 0.4);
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
            if (name === 'message') {
                const d = new Date(),
                    year = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear();
                // The digits sit on an arc round the star's centre, from over the left arm, over the top point, to over the right arm.
                // (A flat arch in star pixels: there is little sky above the top point.)
                const digits = String(year).split(''),
                    size = Math.round(200 * s);
                digits.forEach((ch, i) => {
                    const th = Math.PI * (0.8 - 0.6 * (i / (digits.length - 1))),
                        dx = X(397 + Math.cos(th) * 460),
                        dy = Y(262 - Math.sin(th) * 275);
                    const rot = 0.55 * Math.atan2(275 * Math.cos(th), 460 * Math.sin(th));
                    const delay = i * 0.5,
                        dur = rand(0.95, 1.1);
                    rockets.push({
                        x0: dx + rand(-25, 25),
                        x1: dx,
                        y1: dy,
                        age: -delay,
                        dur,
                        then: (x, y) => {
                            flashes.push({ x, y, age: 0 });
                            for (let k = 0; k < 26; k++) {
                                const a = (k / 26) * Math.PI * 2,
                                    v = rand(90, 150);
                                sparks.push({
                                    x,
                                    y,
                                    vx: Math.cos(a) * v,
                                    vy: Math.sin(a) * v,
                                    age: 0,
                                    life: rand(0.5, 0.8),
                                    drag: 2.4,
                                    grav: 50,
                                    col: '255,214,120',
                                    size: 1.6,
                                    trail: 0.04,
                                    ph: rand(0, 6.3),
                                });
                            }
                            spellDigit(ch, size, dx, dy, rot, x, y, t + delay + dur);
                        },
                    });
                });
            }
            if (name === 'butterfly') {
                const n = Math.random() < 0.6 ? 2 : 1,
                    cols = [...FLY].sort(() => Math.random() - 0.5);
                for (let i = 0; i < n; i++) {
                    const left = Math.random() < 0.5;
                    flies.push({
                        kind: 'fly',
                        x: left ? -30 : w + 30,
                        y: rand(h * 0.15, h * 0.55),
                        vx: 0,
                        vy: 0,
                        state: 'wander',
                        delay: t + i * 1.6,
                        rest: rand(3.5, 5.5),
                        col: cols[i],
                        ph: rand(0, 6.3),
                        target: null,
                        tilt: rand(-0.25, 0.25),
                        out: left ? 1 : -1,
                        since: t + i * 1.6,
                    });
                }
            }
        };
        const endEvent = (t) => {
            // After a blizzard the star shudders, its pieces pull apart a little, and the snow falls off.
            if (ev.name === 'blizzard') {
                shakeAt = t + 0.8;
                shakeShed = false;
            }
            if (ev.name === 'shower' && (ev.blooms || 0) < 2) for (let i = 0; i < 2; i++) bloom(t + 0.3 + i * 0.5);
            ev = null;
            nextEv = t + rand(13, 20);
        };

        // What the mode asks for: which scene, and whether it comes and goes or stays.
        const want = () => {
            const m = this.state.mode || 'auto';
            if (m === 'auto') return { look: lookFor(new Date()), cycle: true };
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
                if (W.look && (now >= phaseEnd || !W.cycle) && (!W.cycle || (aloneMoved && still))) {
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
                tintPieces(tn ? [tn[0], tn[1] * pres] : null, LOOKS[look].night ? pres : 0);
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
                if (relStart === null) {
                    relStart = now;
                    shed = false;
                }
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
                        shed = false;
                        runNext = t + LOOP / 1000 + 2;
                    } else {
                        move = { name: step, start: t, dur: MOVE_DUR[step] };
                        runNext = t + MOVE_DUR[step] + 4;
                    }
                }
            }
            if (!RUN && !ev && !move && relStart === null && t >= nextEv && phase === 'hold') startEvent(t);
            if (this.cmd.move && !move) {
                move = { name: this.cmd.move, start: t, dur: MOVE_DUR[this.cmd.move] || 2 };
                this.cmd.move = null;
            }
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
                // The tidal fill, the constellation and the splatter only with the star alone (the empty glass and the night sky ignore the
                // scene's light). The dolly round and the
                // exploded view too, unless what sits on the star is drawn on the glass (this.stick, the default): drawn upright
                // it would show flat as the star turns.
                const MOVES = {
                    flip: 3,
                    ripple: 3,
                    breathe: 2.8,
                    tilt: 5,
                    spin: 4.8,
                    tap: 2.4,
                    glint: 3.3,
                    dolly: 5,
                    explode: 6,
                    tide: 10,
                    constellation: 8,
                    splat: 6.8,
                    relief: LOOP / 1000,
                };
                const ALONE_ONLY =
                    this.stick !== false
                        ? ['tide', 'constellation', 'splat']
                        : ['dolly', 'explode', 'tide', 'constellation', 'splat'];
                const names = Object.keys(MOVES).filter(
                    (m) => m !== this.lastMove && (pres === 0 || !ALONE_ONLY.includes(m)),
                );
                const name = names[Math.floor(Math.random() * names.length)];
                this.lastMove = name;
                // The relief rises on its own clock (as from the menu), not as a move.
                if (name === 'relief') {
                    relStart = now;
                    shed = false;
                } else move = { name, start: t, dur: MOVES[name] };
            }
            if (move && t > move.start + move.dur + 2.5) {
                move = null;
                nextMove = t + rand(22, 34);
                nextEv = Math.max(nextEv, t + 3);
            }
            // The star alone and still: the scene's layers are hidden and the star doesn't move, so draw nothing.
            // (The splatter's data, fetched once the page has settled, before the still star stops drawing.)
            if (!splats && t > 3 && !move) loadSplats();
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

            // The relief: 0 = the flat logo, 1 = full relief, as on the Relief board.
            let raised = 0,
                swell = 0,
                k = 0;
            if (relStart !== null) {
                const r = (now - relStart) / LOOP;
                if (r >= 1) {
                    relStart = null;
                    nextMove = t + rand(22, 34);
                    nextEv = Math.max(nextEv, t + 3);
                } else {
                    if (r >= 0.08 && r < 0.2) raised = easeInOut((r - 0.08) / 0.12);
                    else if (r >= 0.2 && r < 0.8) raised = 1;
                    else if (r >= 0.8 && r < 0.93) raised = 1 - easeInOut((r - 0.8) / 0.13);
                    swell = r > 0.22 && r < 0.38 ? Math.sin(easeInOut((r - 0.22) / 0.16) * Math.PI) : 0;
                    // With a scene round it the star does not fly apart here: it rises, swells and leans.
                }
            }
            const ms = now - since;
            // Breathe: the relief rises, the star comes towards us and cups, its pieces hinged at the middle like petals, then
            // settles back. The ripple: a wave, and a smaller one behind it, running out through the paint from the middle.
            const breath =
                move && move.name === 'breathe'
                    ? Math.pow(Math.sin(Math.PI * clamp01((t - move.start) / move.dur)), 2)
                    : 0;
            const ripU = move && move.name === 'ripple' ? clamp01((t - move.start) / move.dur) : null;
            const ripEnv = ripU === null ? 0 : smooth(ripU / 0.1) * (1 - smooth((ripU - 0.75) / 0.25));
            raised = Math.max(raised, 0.8 * breath);
            // For both, the paint's own glow goes down and a low light from the side comes up, so each slope and face shades.
            // The flip: the arm pieces turn right over about their own length, one after another round the star.
            const flipU = move && move.name === 'flip' ? (t - move.start) / move.dur : null;
            const flipEnv = flipU === null ? 0 : envelope(flipU, 0.12, 0.2);
            // (The flip keeps the paint's own brightness: dimmed for it, the star just looked dark.)
            // The spin: the arms slide out from the middle, then step round clockwise one place at a time, each landing on
            // the next arm's place with a little click (the middle stays still), until after five
            // steps each is home again, and they slide back in. (The star is five-fold symmetric about its middle, so each
            // arm turned a fifth of the way round lies exactly on the next.)
            let spinOut = 0,
                spinAng = 0;
            // The tap: one arm tips its end towards us and back, and the tap runs on round the star clockwise, arm to arm,
            // quicker each time round, then stops and the star gives a small wobble.
            let tapP = null,
                tapEnv = 0,
                tapWob = 0;
            if (move && move.name === 'tap') {
                const s = t - move.start;
                tapP = 2.2 * s + 1.6 * s * s;
                tapEnv = smooth(s / 0.15) * (1 - smooth((s - 1.6) / 0.3));
                if (s > 1.75) {
                    const a = s - 1.75;
                    tapWob = 0.03 * Math.sin(a * 14) * Math.exp(-a * 4);
                }
            }
            if (move && move.name === 'spin') {
                const s = Math.min(t - move.start, move.dur),
                    D = move.dur,
                    S0 = 0.5,
                    SL = 0.62,
                    END = S0 + 5 * SL;
                spinOut = smooth(s / 0.6) * (1 - smooth((s - (D - 0.95)) / 0.6));
                // Back in, a small bump as they seat.
                const seat = s - (D - 0.35);
                if (seat > 0) spinOut -= 0.12 * Math.sin(seat * 18) * Math.exp(-seat * 9);
                if (s > S0) {
                    if (s >= END + 0.6) spinAng = -2 * Math.PI;
                    else {
                        const k = Math.min(4, Math.floor((s - S0) / SL)),
                            v = (s - S0 - k * SL) / SL,
                            A = 0.66;
                        let f = easeInOut(Math.min(1, v / A));
                        if (v > A) {
                            const a = (v - A) * SL;
                            f += 0.05 * Math.sin(a * 26) * Math.exp(-a * 11);
                        }
                        if (s >= END) {
                            const a = s - END + (1 - A) * SL;
                            f = 1 + 0.05 * Math.sin(a * 26) * Math.exp(-a * 11);
                        }
                        spinAng = ((-2 * Math.PI) / 5) * (k + f);
                    }
                }
            }
            const mv = Math.max(breath, ripEnv);
            // The dolly round: the relief rises and the star swings round to a
            // three-quarter view, coming a little closer, and back. The exploded view: it rises and turns, and its pieces part
            // in depth as solid blocks of relief, then close up with a click and settle. (Spreading the paint layers apart
            // too was tried: each layer holds all the paint at least as dark as its tone, so the dark splats repeat in every
            // one and it read as smeared copies.)
            const mU = (name) => (move && move.name === name ? clamp01((t - move.start) / move.dur) : null);
            const dU = mU('dolly'),
                dollyE = dU === null ? 0 : envelope(dU, 0.28, 0.28);
            const xU = mU('explode'),
                xs = xU === null ? 0 : xU * move.dur;
            let exSep = xU === null ? 0 : smooth((xs - 0.5) / 1.3) * (1 - smooth((xs - 3.9) / 1.2));
            if (xU !== null && xs > 5.1) exSep -= 0.04 * Math.sin((xs - 5.1) * 22) * Math.exp(-(xs - 5.1) * 8);
            const exE = xU === null ? 0 : envelope(xU, 0.12, 0.12);
            raised = Math.max(raised, 0.85 * dollyE, exE);
            // The constellation: conE is how far the star has turned to its starry body (frost is off meanwhile).
            const cU = mU('constellation'),
                cs = cU === null ? 0 : cU * move.dur;
            const conE = cU === null ? 0 : smooth(cs / 1.2) * (1 - smooth((cs - 6.5) / 1.3));
            hemi.intensity = 0.35 * raised + 0.3 * ripEnv;
            key.intensity = 1.9 * raised + 3 * ripEnv;
            rim.intensity = 0.7 * raised;
            scene.environmentIntensity = 0.35 * raised + 0.1 * ripEnv;
            const shake = envelope((t - shakeAt) / 1.8, 0.2, 0.45);
            meshes.forEach((p, i) => {
                p.mats.forEach((m) => {
                    m.emissiveIntensity = 1 - Math.max(0.55 * raised, 0.6 * mv);
                });
                p.walls.forEach((m) => {
                    m.visible = raised > 0.01;
                    m.opacity = smooth(raised * 4);
                });
                p.mesh.scale.z = Math.max(0.03, raised * (1 + swell * 2.5)) * (1 + 1.6 * Math.max(exSep, dollyE));
                const jx = Math.sin(t * 47 + i * 1.7) * 5 * shake,
                    jy = Math.cos(t * 53 + i * 2.3) * 4 * shake,
                    apart = k + 0.09 * shake;
                p.mesh.position.set(p.home.x + p.out.x * apart + jx, p.home.y + p.out.y * apart + jy, p.out.z * k);
                p.mesh.rotation.set(
                    p.tumble.x * k,
                    p.tumble.y * k,
                    p.tumble.z * k + Math.sin(t * 41 + i) * 0.035 * shake,
                );
                if (exSep !== 0) {
                    p.mesh.position.x += p.out.x * 0.45 * exSep;
                    p.mesh.position.y += p.out.y * 0.45 * exSep;
                    p.mesh.position.z += p.out.z * 0.9 * exSep;
                }
                if (breath > 0 && i > 0) {
                    // Each arm piece is hinged at the middle of the star like a petal: its outer end swings towards us, so the
                    // star cups, and each arm, facing a different way, takes the light differently.
                    breathAxis.set(-p.out.y, p.out.x, 0).normalize();
                    breathQ.setFromAxisAngle(breathAxis, -0.3 * breath);
                    p.mesh.quaternion.premultiply(breathQ);
                    breathH.set(meshes[0].home.x - p.home.x, meshes[0].home.y - p.home.y, 0);
                    p.mesh.position.add(breathH).sub(breathH.applyQuaternion(breathQ));
                } else if (breath > 0) p.mesh.position.z += 30 * breath;
                if (i > 0 && (spinOut !== 0 || spinAng !== 0)) {
                    {
                        // Out along the line from the middle through the arm, then round the middle.
                        spinC.set(-0.21, -22.17, 0);
                        spinD.set(p.home.x - spinC.x, p.home.y - spinC.y, 0).normalize();
                        p.mesh.position.addScaledVector(spinD, 46 * spinOut);
                        p.mesh.position.z += 18 * spinOut;
                        spinQ.setFromAxisAngle(spinZ, spinAng);
                        p.mesh.quaternion.premultiply(spinQ);
                        p.mesh.position.sub(spinC).applyQuaternion(spinQ).add(spinC);
                    }
                }
                if (tapP !== null && i > 0 && tapEnv > 0) {
                    if (!flipOrder)
                        flipOrder = meshes
                            .map((m, j) => j)
                            .filter((j) => j > 0)
                            .sort(
                                (a, b) =>
                                    Math.atan2(meshes[b].out.y, meshes[b].out.x) -
                                    Math.atan2(meshes[a].out.y, meshes[a].out.x),
                            );
                    const d = (((tapP - flipOrder.indexOf(i)) % 5) + 5) % 5,
                        dd = Math.min(d, 5 - d),
                        b = tapEnv * Math.exp(-((dd / 0.45) ** 2));
                    if (b > 0.001) {
                        breathAxis.set(-p.out.y, p.out.x, 0).normalize();
                        breathQ.setFromAxisAngle(breathAxis, -0.55 * b);
                        p.mesh.quaternion.premultiply(breathQ);
                        breathH.set(meshes[0].home.x - p.home.x, meshes[0].home.y - p.home.y, 0);
                        p.mesh.position.add(breathH).sub(breathH.applyQuaternion(breathQ));
                        spinD.set(p.out.x, p.out.y, 0).normalize();
                        p.mesh.position.addScaledVector(spinD, 32 * b);
                        p.mesh.position.z += 40 * b;
                        p.mats.forEach((m) => {
                            m.emissiveIntensity += 0.3 * b;
                        });
                    }
                }
                if (flipU !== null && i > 0) {
                    if (!flipOrder)
                        flipOrder = meshes
                            .map((m, j) => j)
                            .filter((j) => j > 0)
                            .sort(
                                (a, b) =>
                                    Math.atan2(meshes[b].out.y, meshes[b].out.x) -
                                    Math.atan2(meshes[a].out.y, meshes[a].out.x),
                            );
                    const u = clamp01((flipU * move.dur - 0.25 - flipOrder.indexOf(i) * 0.3) / 1.0);
                    if (u > 0 && u < 1) {
                        breathAxis.set(p.out.x, p.out.y, 0).normalize();
                        breathQ.setFromAxisAngle(breathAxis, 2 * Math.PI * easeInOut(u));
                        p.mesh.quaternion.premultiply(breathQ);
                        p.mesh.position.z += 60 * Math.sin(Math.PI * u);
                    }
                }
            });
            root.rotation.y = raised * Math.sin(ms * 0.00045) * 0.38;
            root.rotation.x = raised * (Math.sin(ms * 0.0003) * 0.18 - 0.08);
            // Tilt: the relief's slow turn and lean, on its own: the star turns one way, through to the other, and settles.
            tiltV = 0;
            tiltE = 0;
            if (move && move.name === 'tilt') {
                const u = clamp01((t - move.start) / move.dur),
                    env = envelope(u, 0.25, 0.3);
                tiltE = env;
                const ry = env * Math.sin(2 * Math.PI * u) * 0.34;
                tiltV = (ry - (this.lastRy || 0)) / Math.max(dt, 0.001);
                this.lastRy = ry;
                root.rotation.y += ry;
                root.rotation.x += env * (Math.sin(Math.PI * u) * 0.12 - 0.05);
            } else this.lastRy = 0;
            if (dollyE > 0) {
                // Round to a three-quarter view, drifting a little further while there, and back; seen from a touch above.
                root.rotation.y += -0.75 * dollyE - 0.12 * Math.sin(Math.PI * dU) * dollyE;
                root.rotation.x += -0.14 * dollyE;
            }
            if (exE > 0) {
                const turnE = envelope(xU, 0.22, 0.25);
                root.rotation.y += 0.6 * turnE * (0.8 + 0.2 * Math.sin(Math.PI * xU));
                root.rotation.x += -0.22 * turnE;
            }
            {
                // The edge glint: round the middle star first, then round the five arms together (the arms' outlines start at
                // matching corners, so it runs round them in step), with a slight turn as if the star catches the light.
                const gU = mU('glint'),
                    gs = gU === null ? 0 : gU * move.dur;
                glintAmp.value = gU === null ? 0 : smooth(gs / 0.15) * (1 - smooth((gs - (move.dur - 0.25)) / 0.25));
                glints.forEach((g, i) => {
                    const hd =
                        gU === null
                            ? -1
                            : i === 0
                              ? gs < 1.6
                                  ? 1.3 * easeInOut(gs / 1.6)
                                  : -1
                              : gs > 1.1 && gs < 3.1
                                ? 1.3 * easeInOut((gs - 1.1) / 2)
                                : -1;
                    glintU[i].value = hd;
                    g.visible = hd > -0.5 || glintWarm;
                });
                glintWarm = false;
                if (gU !== null) root.rotation.y += 0.05 * Math.sin(Math.PI * gU);
            }
            {
                // Set each frame. The constellation: the body, then the bright stars one by one, then the lines.
                conG.visible = cU !== null || conWarm;
                conPane.forEach((o) => {
                    o.visible = cU !== null || conWarm;
                });
                conWarm = false;
                if (cU !== null) {
                    CU.uBody.value = conE;
                    CU.uDots.value = 3 * clamp01((cs - 0.9) / 1.5) + 0.001;
                    CU.uDraw.value = 2 * easeInOut(clamp01((cs - 1.5) / 2.0));
                    CU.uAmp.value = smooth((cs - 0.8) / 0.3) * (1 - smooth((cs - 6.2) / 1.2));
                }
                // The splatter: the paint is wiped off, the star stands bare a moment, then each colour is flicked
                // back on in turn; the star gives a little at the bigger hits.
                {
                    const pU = mU('splat'),
                        ps = pU === null ? 0 : pU * move.dur;
                    if (pU === null) {
                        U.uSpHide.value = 2;
                        U.uWipe.value = 2;
                        blobPool.forEach((o) => {
                            o.m.visible = blobWarm;
                            o.u.uA.value = 0;
                        });
                        blobWarm = false;
                    } else {
                        // (Not loaded yet: it waits for it.)
                        if (!splats) {
                            loadSplats();
                            move.start = t;
                            U.uSpHide.value = 2;
                            U.uWipe.value = 2;
                        } else {
                            // The wipe, then a moment's bare glass, then the flicks.
                            U.uWipe.value = ps < SPL_WIPE ? ps / SPL_WIPE : 2;
                            U.uSpHide.value = ps < SPL_WIPE ? -1 : (ps - SPL_T0) / SPL_LEN;
                        }
                        const tn = (ps - SPL_T0) / SPL_LEN,
                            list = splats || [];
                        let kx = 0,
                            ky = 0;
                        list.forEach((b) => {
                            const d = (tn - b.t0) * SPL_LEN;
                            if (d > 0 && d < 0.4) {
                                const f = Math.exp(-d / 0.07) * Math.min(1, b.R / 60) * 0.25;
                                kx += (f * (b.y - 400)) / 400;
                                ky += (f * (b.x - 397)) / 397;
                            }
                        });
                        root.rotation.x += 0.02 * kx;
                        root.rotation.y += 0.02 * ky;
                        let j = 0;
                        const fly = SPL_FLY / SPL_LEN;
                        list.forEach((b) => {
                            const u = (tn - (b.t0 - fly)) / fly;
                            if (u < 0 || u >= 1 || j >= blobPool.length) return;
                            const { m, u: bu } = blobPool[j++],
                                e = 1 - u;
                            m.position.set(b.x - 397 + b.ox * 700 * e, 378 - b.y + b.oy * 700 * e, 40 + 500 * e);
                            m.scale.setScalar(Math.max(4, b.R * 0.45));
                            bu.uCol.value.set(b.col).convertLinearToSRGB();
                            bu.uA.value = smooth(u / 0.2) * 0.95;
                            m.visible = true;
                        });
                        for (; j < blobPool.length; j++) blobPool[j].m.visible = false;
                        if (ps > move.dur - 0.05) {
                            U.uSpHide.value = 2;
                            U.uWipe.value = 2;
                            blobPool.forEach((o) => {
                                o.m.visible = false;
                            });
                        }
                    }
                }
                // The tidal fill: the paint drains slowly out from the top, the star stands empty a moment, then it fills back up
                // from the bottom in surges, the surface tipping from side to side and settling as it rises. The star rocks a
                // little too, and the surface (level in the world) lags it, so the paint seems to slosh about inside the glass.
                const tU = mU('tide'),
                    ts = tU === null ? 0 : tU * move.dur,
                    TOP = 300,
                    BOT = -330;
                if (tU === null) {
                    U.uTide.value = 1e4;
                    U.uSlosh.value = 0;
                    U.uTilt.value = 0;
                } else {
                    const SW2 = (2 * Math.PI) / 1.7; // the slosh's period: 1.7 s
                    if (ts < 4.4) {
                        const d = clamp01((ts - 0.4) / 4.0);
                        U.uTide.value = TOP - (TOP - BOT) * (0.75 * d + 0.25 * easeInOut(d));
                    } else if (ts < 5.3) U.uTide.value = BOT - 20;
                    else {
                        const f = clamp01((ts - 5.3) / 3.9),
                            g = f + 0.035 * Math.sin(f * Math.PI * 4);
                        U.uTide.value = BOT + (TOP + 40 - BOT) * (0.75 * g + 0.25 * easeInOut(clamp01(g)));
                    }
                    // The tip: a gentle slosh as it starts to drain, a bigger one as it pours back in, dying away as it fills.
                    const amp =
                        ts < 5.3
                            ? 0.13 * smooth((ts - 0.3) / 1.0) * (1 - 0.4 * smooth((ts - 3.5) / 1.5))
                            : 0.32 * smooth((ts - 5.3) / 0.5) * Math.exp(-Math.max(0, ts - 6.4) * 0.55);
                    U.uTilt.value = amp * Math.sin(SW2 * ts);
                    U.uSlosh.value =
                        ts < 5.3 ? 0.5 * smooth((ts - 0.3) / 1.0) : 0.5 + 0.7 * Math.exp(-Math.max(0, ts - 5.6) * 0.6);
                    root.rotation.z += 0.035 * Math.sin(SW2 * (ts + 0.35)) * envelope(tU, 0.08, 0.15);
                    if (ts > move.dur - 0.05) U.uTide.value = 1e4;
                }
            }
            key.position.set(Math.sin(ms * 0.0005) * 1000, 420 + Math.cos(ms * 0.00035) * 160, 380);
            if (mv > 0) key.position.lerp(keyLow.set(-1000, 520, 300), smooth(mv * 1.5));
            // (The wave's slopes self-shadow in streaks at that low angle without a little more bias.)
            key.shadow.bias = -0.0004 - 0.0016 * ripEnv;
            key.shadow.normalBias = 1.5 + 2.5 * ripEnv;
            const gust = on('gust');
            U.uTime.value = t;
            U.uWind.value = 0;
            {
                const push =
                    70 * gust * (1 + 0.18 * Math.sin(t * 6.1) * Math.sin(t * 2.3)) -
                    8 * gust * Math.max(0, Math.sin(t * 3.7));
                shoveV += ((push - shove) * 26 - shoveV * 5.5) * Math.min(dt, 0.05);
                shove += shoveV * Math.min(dt, 0.05);
            }
            root.rotation.z = -0.012 * gust - 0.00025 * shoveV + tapWob;
            root.position.x = shove;
            // (Breathing in, the whole star also comes a little towards us.)
            root.position.z = 90 * breath + 60 * dollyE;
            root.updateMatrixWorld(true);
            U.uHaze.value = 0;
            // The ripple: a ring running out from the middle of the star to its tips, pushing the paint outward as it passes.
            // ringAt(x, y) is how much of it is on a point of the star (in star pixels) now.
            const ripR = ripU === null ? null : -40 + 720 * ripU;
            const ripA = ripEnv;
            ringAt = (x, y) =>
                ripR === null ? 0 : ripA * Math.exp(-(((Math.hypot(x - 397, y - 400) - ripR) / 70) ** 2));
            {
                const m0 = meshes[0];
                ripV.set(397 - m0.cx, m0.cy - 400, 0).applyMatrix4(m0.mesh.matrixWorld);
                U.uRipC.value.set(ripV.x, ripV.y);
                U.uRip.value = ripR === null ? -999 : ripR;
                U.uRipA.value = ripA;
                U.uScaleZ.value = meshes[1].mesh.scale.z;
            }

            // ---- Behind the star.
            bc.setTransform(dpr, 0, 0, dpr, 0, 0);
            bc.clearRect(0, 0, w, h);
            night += ((LOOKS[look].night ? 1 : 0) - night) * Math.min(1, dt * 3);
            if (night > 0.01) {
                bc.save();
                bc.globalAlpha = night;
                const gr = bc.createLinearGradient(0, 0, 0, h);
                const stops = LOOKS[look].nightSky ?? [
                    [0, '#081028'],
                    [1, '#1c2b57'],
                ];
                stops.forEach(([at, col]) => gr.addColorStop(at, col));
                bc.fillStyle = gr;
                bc.fillRect(0, 0, w, h);
                bc.fillStyle = '#fff';
                // (At Midwinter's dusk only the first few stars are out, high up, until the shooting stars bring out more.)
                const mw = look === 'midwinter',
                    sv = mw ? 0.3 + 0.7 * on('shooting') : 1;
                sky.forEach((p) => {
                    const k2 = mw
                        ? clamp01(1 - p.y / (h * 0.5)) * sv * (p.ph > 4.5 || on('shooting') > 0.2 ? 1 : 0)
                        : 1;
                    if (k2 <= 0) return;
                    bc.globalAlpha = night * k2 * (0.45 + 0.4 * Math.sin(t * 1.5 + p.ph));
                    bc.beginPath();
                    bc.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                    bc.fill();
                });
                bc.restore();
            }
            LOOKS[look].sky?.(world);
            if (look === 'midwinter') {
                // The sun low on the left, half down behind the far edge of the snow, in a wide orange haze; a soft warm light
                // behind the star, so it glows.
                const mx = X(70),
                    my = gy - gry - 6 * s,
                    R = 40 * s;
                const haze = bc.createRadialGradient(mx, my, R * 0.4, mx, my, R * 5);
                haze.addColorStop(0, 'rgba(255,214,190,0.6)');
                haze.addColorStop(0.3, 'rgba(240,180,170,0.2)');
                haze.addColorStop(1, 'rgba(230,170,170,0)');
                bc.fillStyle = haze;
                bc.fillRect(0, 0, w, h);
                const disc = bc.createRadialGradient(mx, my, 0, mx, my, R);
                disc.addColorStop(0, '#fff8ec');
                disc.addColorStop(0.75, '#ffd8b8');
                disc.addColorStop(1, 'rgba(255,190,160,0)');
                bc.fillStyle = disc;
                bc.beginPath();
                bc.arc(mx, my, R, 0, Math.PI * 2);
                bc.fill();
                const [scx, scy] = proj(0, 397, 400, 0),
                    SR = 340 * s;
                const halo = bc.createRadialGradient(scx, scy, SR * 0.2, scx, scy, SR);
                halo.addColorStop(0, 'rgba(220,235,255,0.26)');
                halo.addColorStop(1, 'rgba(210,225,255,0)');
                bc.fillStyle = halo;
                bc.fillRect(0, 0, w, h);
                const au = on('aurora');
                if (au > 0.01) {
                    // An aurora after the user's reference photo: broad, soft, blurred columns of light hanging in the sky, mostly
                    // green and teal, bluer lower down, with now and then a purple-pink one hanging lower; dark gaps between them
                    // where the stars show. The sky darkens a little behind them. The columns drift, widen and narrow, and their
                    // brightness wanders; they brighten and quicken mid-event.
                    // Cheap: about a dozen soft column pictures (made once) drawn into a canvas a tenth of the page's size, then
                    // laid onto the sky in one go, stretched; the stretching is the blur.
                    if (!this.auCol) {
                        const PAL = [
                            [
                                [0, 'rgba(120,220,90,0)'],
                                [0.28, 'rgba(120,225,100,0.95)'],
                                [0.5, 'rgba(75,205,140,0.8)'],
                                [0.78, 'rgba(60,140,195,0.28)'],
                                [1, 'rgba(60,100,190,0)'],
                            ],
                            [
                                [0, 'rgba(85,210,195,0)'],
                                [0.28, 'rgba(85,215,200,0.9)'],
                                [0.52, 'rgba(70,170,215,0.72)'],
                                [0.8, 'rgba(80,115,215,0.26)'],
                                [1, 'rgba(80,90,200,0)'],
                            ],
                            [
                                [0, 'rgba(180,110,230,0)'],
                                [0.3, 'rgba(190,95,220,0.95)'],
                                [0.58, 'rgba(215,90,195,0.8)'],
                                [0.84, 'rgba(150,80,200,0.3)'],
                                [1, 'rgba(120,70,180,0)'],
                            ],
                        ];
                        // Soft across, with a few faint streaks inside, as in the photo.
                        const prof = [];
                        for (let x = 0; x < 32; x++)
                            prof.push(Math.exp(-(((x - 15.5) / 10.5) ** 2)) * (0.72 + 0.28 * vnoise(x * 0.45, 5.3)));
                        this.auCol = PAL.map((stops) => {
                            const c = document.createElement('canvas');
                            c.width = 32;
                            c.height = 96;
                            const g = c.getContext('2d'),
                                gr = g.createLinearGradient(0, 0, 0, 96);
                            stops.forEach(([o2, c2]) => gr.addColorStop(o2, c2));
                            g.fillStyle = gr;
                            g.fillRect(0, 0, 32, 96);
                            const im = g.getImageData(0, 0, 32, 96);
                            for (let i = 0; i < 32 * 96; i++) im.data[i * 4 + 3] *= prof[i % 32];
                            g.putImageData(im, 0, 0);
                            return c;
                        });
                        this.auCv = document.createElement('canvas');
                        this.auPh = 0;
                    }
                    const fA = ev && ev.name === 'aurora' ? (t - ev.start) / ev.dur : 0.5,
                        surge = Math.exp(-(((fA - 0.55) / 0.14) ** 2));
                    this.auPh += dt * (0.16 + 0.3 * surge);
                    const AQ = 10,
                        cv = this.auCv,
                        cw2 = Math.ceil(w / AQ),
                        ch2 = Math.ceil(h / AQ);
                    const resized = cv.width !== cw2 || cv.height !== ch2;
                    if (resized) {
                        cv.width = cw2;
                        cv.height = ch2;
                    }
                    // Redrawn every frame (it is cheap), every other frame at the lowest quality.
                    if (resized || Q > 0 || frame % 2 === 0) {
                        const ph2 = this.auPh,
                            ag = cv.getContext('2d');
                        ag.setTransform(1, 0, 0, 1, 0, 0);
                        ag.clearRect(0, 0, cw2, ch2);
                        ag.setTransform(1 / AQ, 0, 0, 1 / AQ, 0, 0);
                        ag.globalCompositeOperation = 'lighter';
                        // A faint green-teal haze along the top, which the columns hang from.
                        const hz = ag.createLinearGradient(0, 0, 0, H0 * 0.4);
                        hz.addColorStop(0, `rgba(70,170,130,${0.1 * au})`);
                        hz.addColorStop(1, 'rgba(70,170,130,0)');
                        ag.globalAlpha = 1;
                        ag.fillStyle = hz;
                        ag.fillRect(0, 0, w, H0 * 0.4);
                        // Ribbons, as in the photo: soft columns side by side along a few curtains whose tops wave across the sky, so
                        // they join into bands, brighter and dimmer in stretches (which still read as columns). The main curtain right
                        // across, high; a fainter one behind it, higher; and a lower one to the right, running to purple and pink. Each
                        // hangs to above the far edge of the snow. [start, span, top, wave, length, brightness, colour bias]
                        const HZ = gy - gry,
                            sp = Math.max(14, w / 28);
                        [
                            [-0.1, 1.2, 0.12, 0.14, 0.42, 1, 0],
                            [-0.05, 1.1, -0.04, 0.08, 0.34, 0.45, 0.4],
                            [0.5, 0.65, 0.42, 0.06, 0.32, 0.7, 0.8],
                        ].forEach(([u0, span, ty, wav, ln, kb, cb], ri) => {
                            const n = Math.ceil((w * span) / sp);
                            for (let i = 0; i <= n; i++) {
                                const u = i / n,
                                    ends = smooth(u / 0.15) * smooth((1 - u) / 0.15);
                                const br =
                                    au *
                                    kb *
                                    ends *
                                    (0.15 + 0.85 * smooth((vnoise(u * 7 - ph2 * 0.35, 4.6 + ri * 7) - 0.15) / 0.5)) *
                                    (0.85 + 0.3 * surge);
                                if (br < 0.03) continue;
                                const x = w * (u0 + span * u) + sp * 0.4 * Math.sin(ph2 * 0.6 + i * 2.3);
                                const top =
                                    HZ *
                                    (ty +
                                        wav * Math.sin(u * 5.5 * span + 0.8 + ri * 2 + ph2 * 0.12) +
                                        0.4 * wav * Math.sin(u * 13 * span - ph2 * 0.2 + ri));
                                const len = Math.min(
                                    HZ * (ln + 0.18 * vnoise(u * 4 + ph2 * 0.1, 2.3 + ri)),
                                    HZ * 0.98 - top,
                                );
                                // 0 green, 1 teal, 2 purple-pink, wandering along the curtain.
                                const m = Math.min(1.999, cb + 1.3 * vnoise(u * 2.4 * span + ph2 * 0.05, 12.5 + ri));
                                const wd = sp * (2.2 + 0.8 * vnoise(u * 9 + ph2 * 0.25, 9.1 + ri));
                                if (x + wd / 2 < 0 || x - wd / 2 > w) continue;
                                const i0 = Math.floor(m),
                                    f = m - i0;
                                if (f < 0.97) {
                                    ag.globalAlpha = br * (1 - f) * 0.65;
                                    ag.drawImage(this.auCol[i0], x - wd / 2, top, wd, len);
                                }
                                if (f > 0.03) {
                                    ag.globalAlpha = br * f * 0.65;
                                    ag.drawImage(this.auCol[i0 + 1], x - wd / 2, top, wd, len);
                                }
                            }
                        });
                    }
                    bc.save();
                    // The sky darkens behind it, to the deep blue of a night sky.
                    const dk = bc.createLinearGradient(0, 0, 0, H0 * 0.8);
                    dk.addColorStop(0, `rgba(12,18,42,${0.42 * au})`);
                    dk.addColorStop(0.6, `rgba(14,20,46,${0.22 * au})`);
                    dk.addColorStop(1, 'rgba(14,20,46,0)');
                    bc.fillStyle = dk;
                    bc.fillRect(0, 0, w, H0 * 0.8);
                    bc.globalCompositeOperation = 'lighter';
                    bc.drawImage(this.auCv, 0, 0, w, h);
                    bc.restore();
                }
                if (ev && ev.name === 'shooting') {
                    // Shooting stars: a few, one after another, streaking down and to the left across the high sky.
                    if (!ev.shoots)
                        ev.shoots = [0.18, 0.42, 0.66].map((f0) => ({
                            f0,
                            x: rand(w * 0.45, w * 0.95),
                            y: rand(H0 * 0.02, H0 * 0.22),
                            a: rand(0.3, 0.5),
                            len: rand(0.9, 1.2),
                        }));
                    const f = (t - ev.start) / ev.dur;
                    bc.save();
                    bc.globalCompositeOperation = 'lighter';
                    bc.lineCap = 'round';
                    ev.shoots.forEach((sh) => {
                        const u = ((f - sh.f0) * ev.dur) / 1.1;
                        if (u <= 0 || u >= 1) return;
                        const d = 520 * s * sh.len * u,
                            hx = sh.x - Math.cos(sh.a) * d,
                            hy = sh.y + Math.sin(sh.a) * d,
                            tl = 130 * s * Math.min(1, u * 3),
                            a = Math.sin(Math.PI * u);
                        const tg = bc.createLinearGradient(hx, hy, hx + Math.cos(sh.a) * tl, hy - Math.sin(sh.a) * tl);
                        tg.addColorStop(0, `rgba(255,250,235,${a})`);
                        tg.addColorStop(1, 'rgba(180,200,255,0)');
                        bc.strokeStyle = tg;
                        bc.lineWidth = 2.2 * s;
                        bc.beginPath();
                        bc.moveTo(hx, hy);
                        bc.lineTo(hx + Math.cos(sh.a) * tl, hy - Math.sin(sh.a) * tl);
                        bc.stroke();
                        bc.fillStyle = `rgba(255,255,245,${a})`;
                        bc.beginPath();
                        bc.arc(hx, hy, 2 * s, 0, Math.PI * 2);
                        bc.fill();
                    });
                    bc.restore();
                }
            }
            // Daytime skies: spring a paler, softer blue than summer's; autumn a muted grey-blue, warming a little towards the
            // ground; winter (and Christmas) a cold, overcast blue-grey, lightening towards the snow. Each fades with its scene.
            const PALE = {
                spring: ['#9fc6e6', '#c4def0', '#e6eff0', '#eef0e2'],
                stdavid: ['#9fc6e6', '#c4def0', '#e6eff0', '#eef0e2'],
                stpatrick: ['#9fc6e6', '#c4def0', '#e6eff0', '#eef0e2'],
                stgeorge: ['#9fc6e6', '#c4def0', '#e6eff0', '#eef0e2'],
                standrew: ['#2f6fbd', '#6c9fd6', '#c2d6e8', '#e6e8e0'],
                easter: ['#9fc6e6', '#c4def0', '#e6eff0', '#eef0e2'],
                autumn: ['#aebccb', '#cbd4dc', '#e3e2dc', '#ece4d4'],
                winter: ['#bccad8', '#d5dee7', '#e9eef3', '#f2f5f8'],
                christmas: ['#bccad8', '#d5dee7', '#e9eef3', '#f2f5f8'],
            };
            if (PALE[look]) this.paleStops = PALE[look];
            paleSky += ((PALE[look] ? 1 : 0) - paleSky) * Math.min(1, dt * 3);
            if (paleSky > 0.01 && this.paleStops) {
                bc.save();
                bc.globalAlpha = paleSky;
                const gr = bc.createLinearGradient(0, 0, 0, h),
                    [c0, c1, c2, c3] = this.paleStops;
                gr.addColorStop(0, c0);
                gr.addColorStop(0.5, c1);
                gr.addColorStop(0.82, c2);
                gr.addColorStop(1, c3);
                bc.fillStyle = gr;
                bc.fillRect(0, 0, w, h);
                bc.restore();
            }
            day += ((look === 'summer' ? 1 : 0) - day) * Math.min(1, dt * 3);
            if (day > 0.01) {
                // A clear summer sky, deeper overhead and paling towards the ground.
                bc.save();
                bc.globalAlpha = day;
                const gr = bc.createLinearGradient(0, 0, 0, h);
                gr.addColorStop(0, '#6fa9d8');
                gr.addColorStop(0.5, '#a9d0ec');
                gr.addColorStop(0.82, '#e4eef0');
                gr.addColorStop(1, '#f3ead2');
                bc.fillStyle = gr;
                bc.fillRect(0, 0, w, h);
                // The sun, top right and partly behind the star like the moon: no rays or face, just a white-hot disc, a soft bloom
                // and a wide warm haze around it, breathing very slightly.
                const mx = X(585),
                    my = Y(128),
                    R = 88 * s,
                    br = 1 + 0.025 * Math.sin(t * 0.7);
                const haze = bc.createRadialGradient(mx, my, R * 0.6, mx, my, R * 7.5 * br);
                haze.addColorStop(0, 'rgba(255,248,225,0.62)');
                haze.addColorStop(0.18, 'rgba(255,236,190,0.3)');
                haze.addColorStop(0.5, 'rgba(255,226,170,0.09)');
                haze.addColorStop(1, 'rgba(255,226,170,0)');
                bc.fillStyle = haze;
                bc.fillRect(0, 0, w, h);
                const bloomG = bc.createRadialGradient(mx, my, R * 0.9, mx, my, R * 2.1 * br);
                bloomG.addColorStop(0, 'rgba(255,255,248,0.95)');
                bloomG.addColorStop(1, 'rgba(255,252,240,0)');
                bc.fillStyle = bloomG;
                bc.beginPath();
                bc.arc(mx, my, R * 2.2 * br, 0, Math.PI * 2);
                bc.fill();
                const disc = bc.createRadialGradient(mx, my, 0, mx, my, R);
                disc.addColorStop(0, '#ffffff');
                disc.addColorStop(0.8, '#fffdf4');
                disc.addColorStop(0.96, 'rgba(255,248,226,0.95)');
                disc.addColorStop(1, 'rgba(255,248,226,0)');
                bc.fillStyle = disc;
                bc.beginPath();
                bc.arc(mx, my, R, 0, Math.PI * 2);
                bc.fill();
                bc.restore();
            }
            gold += ((look === 'midsummer' ? 1 : 0) - gold) * Math.min(1, dt * 3);
            if (gold > 0.01) {
                // A midsummer evening: the sky deepening overhead to a dusky blue and glowing gold and peach low down, with the
                // sun big and low on the right, just above the far edge of the grass, in a wide warm haze.
                bc.save();
                bc.globalAlpha = gold;
                const gr = bc.createLinearGradient(0, 0, 0, h);
                gr.addColorStop(0, '#4a6aa4');
                gr.addColorStop(0.38, '#9a8fae');
                gr.addColorStop(0.62, '#e6a87e');
                gr.addColorStop(0.8, '#f6c88a');
                gr.addColorStop(1, '#efd6a6');
                bc.fillStyle = gr;
                bc.fillRect(0, 0, w, h);
                const mx = X(700),
                    my = Y(735),
                    R = 50 * s,
                    br = 1 + 0.02 * Math.sin(t * 0.6);
                const haze = bc.createRadialGradient(mx, my, R * 0.5, mx, my, R * 9 * br);
                haze.addColorStop(0, 'rgba(255,230,160,0.7)');
                haze.addColorStop(0.2, 'rgba(255,200,120,0.32)');
                haze.addColorStop(0.55, 'rgba(255,170,100,0.1)');
                haze.addColorStop(1, 'rgba(255,170,100,0)');
                bc.fillStyle = haze;
                bc.fillRect(0, 0, w, h);
                const disc = bc.createRadialGradient(mx, my, 0, mx, my, R);
                disc.addColorStop(0, '#fffbe8');
                disc.addColorStop(0.7, '#ffe9a8');
                disc.addColorStop(0.95, 'rgba(255,214,130,0.95)');
                disc.addColorStop(1, 'rgba(255,214,130,0)');
                bc.fillStyle = disc;
                bc.beginPath();
                bc.arc(mx, my, R, 0, Math.PI * 2);
                bc.fill();
                bc.restore();
            }
            if (ev && ev.name === 'saltire') {
                // Two jets cross high over the star, one after the other, on shallow diagonals that meet just above the top
                // point, so their contrails draw a white saltire on the blue: thin behind each plane, spreading and softening
                // as they age, drifting a little, then fading away.
                const f = (t - ev.start) / ev.dur,
                    cx = X(397),
                    cy = Y(-30),
                    sl = 0.56,
                    fade = 1 - smooth((f - 0.82) / 0.18),
                    ext = w * 0.8;
                [
                    [-1, 0, 0.32],
                    [1, 0.1, 0.42],
                ].forEach(([dir, f0, f1]) => {
                    const x0 = cx + dir * ext,
                        y0 = cy - ext * sl,
                        x1 = cx - dir * ext,
                        y1 = cy + ext * sl;
                    const p = clamp01((f - f0) / (f1 - f0)),
                        L = Math.hypot(x1 - x0, y1 - y0),
                        T = (f1 - f0) * ev.dur,
                        nx = -(y1 - y0) / L,
                        ny = (x1 - x0) / L;
                    if (p <= 0) return;
                    const at = (u, age) => {
                        const wob = Math.sin(u * 14 + t * 0.4) * Math.min(1, age / 8) * 4 * s;
                        return [x0 + (x1 - x0) * u + nx * wob, y0 + (y1 - y0) * u + ny * wob];
                    };
                    bc.save();
                    bc.lineCap = 'butt';
                    const N = 80;
                    for (let pass = 0; pass < 2; pass++)
                        for (let k2 = 0; k2 < N; k2++) {
                            const u0 = (k2 / N) * p,
                                u1 = ((k2 + 1) / N) * p,
                                um = (u0 + u1) / 2;
                            const age = (p - um) * T + Math.max(0, f - f1) * ev.dur,
                                near = smooth(((p - um) * L) / (22 * s));
                            // As they age they spread, thin and break up into patches, the oldest end going first.
                            const dis = smooth((age - 4) / 8),
                                patch =
                                    1 -
                                    dis *
                                        (0.55 +
                                            0.45 * Math.sin(um * 47 + k2 * 0.3 + dir) * Math.sin(um * 19 + t * 0.2));
                            const a =
                                    0.9 *
                                    near *
                                    fade *
                                    (1 - 0.35 * Math.min(1, age / 6)) *
                                    (1 - dis) *
                                    Math.max(0, patch),
                                wd = (2.5 + 19 * Math.min(1, age / 9) ** 0.8 + 8 * dis) * s;
                            const [ax2, ay2] = at(u0, age),
                                [bx3, by3] = at(u1, age);
                            bc.strokeStyle = pass ? `rgba(255,255,255,${a})` : `rgba(255,255,255,${a * 0.22})`;
                            bc.lineWidth = pass ? wd : wd * 2.8;
                            bc.beginPath();
                            bc.moveTo(ax2, ay2);
                            bc.lineTo(bx3, by3);
                            bc.stroke();
                        }
                    if (p < 1) {
                        // The jet itself, small and high, catching the sun.
                        const [px2, py2] = at(p, 0);
                        bc.translate(px2, py2);
                        bc.rotate(Math.atan2(y1 - y0, x1 - x0));
                        bc.scale(s * 1.5, s * 1.5);
                        bc.fillStyle = '#f4f7fa';
                        bc.strokeStyle = 'rgba(90,110,130,0.7)';
                        bc.lineWidth = 0.6;
                        bc.beginPath();
                        bc.ellipse(0, 0, 9, 1.6, 0, 0, Math.PI * 2);
                        bc.fill();
                        bc.stroke();
                        bc.beginPath();
                        bc.moveTo(1, 0);
                        bc.lineTo(-4, -8);
                        bc.lineTo(-6, -8);
                        bc.lineTo(-3, 0);
                        bc.lineTo(-6, 8);
                        bc.lineTo(-4, 8);
                        bc.closePath();
                        bc.fill();
                        bc.stroke();
                        bc.beginPath();
                        bc.moveTo(-7, 0);
                        bc.lineTo(-9.5, -3.5);
                        bc.lineTo(-10.5, -3.5);
                        bc.lineTo(-9.5, 0);
                        bc.lineTo(-10.5, 3.5);
                        bc.lineTo(-9.5, 3.5);
                        bc.closePath();
                        bc.fill();
                        bc.stroke();
                    }
                    bc.restore();
                });
            }
            if (look === 'bonfire') {
                const fl = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3);
                const gr = bc.createRadialGradient(fireX, fireY - 20, 10, fireX, fireY - 20, w * 0.62);
                gr.addColorStop(0, `rgba(255,140,40,${0.75 * fl})`);
                gr.addColorStop(0.5, `rgba(220,80,20,${0.3 * fl})`);
                gr.addColorStop(1, 'rgba(200,60,20,0)');
                bc.fillStyle = gr;
                bc.fillRect(0, 0, w, h);
            }
            // The ground, and the grass at the back of it.
            drawGround(bc);
            props.forEach((p) => {
                if (p.shadow) footShadow(bc, p.sx + p.shadow * 0.15, p.sy + 1, p.shadow, 0.26);
            });
            if (look === 'midwinter') {
                // The last of the light on the snow: a faint pink towards the sun, cold blue away from it.
                bc.save();
                bc.translate(gx, gy);
                bc.scale(1, gry / grx);
                [
                    [-0.45, 'rgba(250,200,190,0.28)', 'rgba(250,200,190,0)'],
                    [0.45, 'rgba(190,200,240,0.3)', 'rgba(190,200,240,0)'],
                ].forEach(([u, c0, c1]) => {
                    const rg = bc.createRadialGradient(grx * u, 0, 0, grx * u, 0, grx * 0.75);
                    rg.addColorStop(0, c0);
                    rg.addColorStop(1, c1);
                    bc.fillStyle = rg;
                    bc.fillRect(-grx, -grx, grx * 2, grx * 2);
                });
                bc.restore();
            }
            drawBlades(bc, false, t, look === 'autumn' ? gust * 1.2 : 0);
            if (look === 'bonfire') {
                // A faint smoke going up behind the star.
                if (Math.random() < dt * 5)
                    smoke.push({
                        x: fireX + rand(-8, 8),
                        y: fireY - 120,
                        r: rand(8, 12),
                        age: 0,
                        life: rand(5, 8),
                        vx: rand(4, 12),
                    });
                bc.save();
                smoke.forEach((p) => {
                    p.age += dt;
                    p.x += (p.vx + Math.sin(t * 0.7 + p.r) * 6) * dt;
                    p.y -= 26 * dt;
                    p.r += 7 * dt;
                    const a = 0.16 * Math.sin(Math.PI * clamp01(p.age / p.life));
                    const rg = bc.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
                    rg.addColorStop(0, `rgba(150,140,140,${a})`);
                    rg.addColorStop(1, 'rgba(150,140,140,0)');
                    bc.fillStyle = rg;
                    bc.beginPath();
                    bc.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                    bc.fill();
                });
                bc.restore();
                smoke = smoke.filter((p) => p.age < p.life);
            }
            if (LOOKS[look].fireworks) {
                if (t >= nextRocket) {
                    launch(LOOKS[look].fireworks, rand(w * 0.08, w * 0.92), rand(H0 * 0.08, H0 * 0.45));
                    const fin = on('finale') > 0.2;
                    nextRocket = t + (fin ? rand(0.08, 0.16) : look === 'bonfire' ? rand(0.3, 0.7) : rand(0.45, 0.9));
                }
                stepFireworks(bc, dt);
            }
            if (ev && ev.name === 'sleigh') {
                // An arc across the sky that dips behind the top point and the hat.
                const f = (t - ev.start) / ev.dur,
                    sc = 0.9;
                const x = -220 + (w + 440) * f,
                    y = H0 * 0.8 - H0 * 0.5 * Math.sin(Math.PI * f);
                const ang = Math.atan2(-H0 * 0.5 * Math.PI * Math.cos(Math.PI * f), w + 440) * 0.85;
                trail.push({
                    x: x - Math.cos(ang) * 46 * sc,
                    y: y - Math.sin(ang) * 46 * sc,
                    vx: rand(-12, 12),
                    vy: rand(6, 24),
                    age: 0,
                    life: rand(0.8, 1.5),
                    r: rand(1, 2.4),
                });
                sleigh(bc, x, y, ang, sc, t);
            }
            LOOKS[look].behindEvents?.(world);
            if (ev && ev.name === 'rainbow') {
                // A rainbow sweeps in from the left behind the star, its right foot on the grass where the gold comes down; it
                // holds, then fades.
                const f = (t - ev.start) / ev.dur,
                    sweep = smooth(f / 0.25),
                    fade = 1 - smooth((f - 0.82) / 0.18);
                const R = grx * 0.86,
                    cx = gx,
                    cy = gy + 6;
                const BANDS = ['#e8413c', '#f39a2b', '#f6d43a', '#4fbf4f', '#3d8fe0', '#5b4fc8', '#9a5cc8'],
                    bw = 9 * s * 1.6;
                // Drawn apart, whole, then faded out towards its feet so they melt into the grass, into a picture just its size,
                // once; as it sweeps in, a wedge from its centre shows the part that is in (redrawing it every frame on a
                // screen-sized layer made it step on a phone).
                const ro = R + bw,
                    key = `${cx}|${cy}|${R}|${dpr}|${gry}`;
                if (!this.rainPic || this.rainPic.key !== key) {
                    const c = document.createElement('canvas');
                    c.width = Math.ceil(2 * ro * dpr);
                    c.height = Math.ceil(ro * dpr);
                    const rg = c.getContext('2d');
                    rg.setTransform(dpr, 0, 0, dpr, (ro - cx) * dpr, (ro - cy) * dpr);
                    rg.lineWidth = bw + 1;
                    BANDS.forEach((col, i) => {
                        rg.strokeStyle = col;
                        rg.beginPath();
                        rg.arc(cx, cy, R - i * bw, Math.PI, Math.PI * 2);
                        rg.stroke();
                    });
                    rg.globalCompositeOperation = 'destination-out';
                    const fm = rg.createLinearGradient(0, cy - R * 0.4, 0, cy - gry * 0.4);
                    fm.addColorStop(0, 'rgba(0,0,0,0)');
                    fm.addColorStop(1, 'rgba(0,0,0,1)');
                    rg.fillStyle = fm;
                    rg.fillRect(cx - ro, cy - R * 0.4, 2 * ro, ro);
                    this.rainPic = { c, key };
                }
                bc.save();
                bc.globalAlpha = 0.55 * fade;
                if (sweep < 1) {
                    bc.beginPath();
                    bc.moveTo(cx, cy);
                    bc.arc(cx, cy, ro + 2, Math.PI, Math.PI + Math.PI * sweep);
                    bc.closePath();
                    bc.clip();
                }
                bc.drawImage(this.rainPic.c, cx - ro, cy - ro, 2 * ro, ro);
                bc.restore();
                // Coins tumble from the foot of the rainbow into the pot and over the grass.
                this.rainArc = { cx, cy, r: R - 3 * bw };
                if (sweep > 0.98 && f < 0.72 && Math.random() < dt * 30) {
                    coins.push({
                        slide: true,
                        th: Math.PI * rand(1.7, 1.76),
                        om: 0.25,
                        x: 0,
                        y: 0,
                        vx: 0,
                        vy: 0,
                        spin: rand(0, 6),
                        vs: rand(8, 16),
                        rest: false,
                        age: 0,
                        gy: Y(rand(862, 892)),
                    });
                }
            }
            if (ev && ev.name === 'dragon') {
                // The red dragon of Wales flies past behind the star, beating, gliding and swooping, with a puff of flame.
                // (Right to left, facing the way it faces on the flag.)
                const P = dragonPath((t - ev.start) / ev.dur, w, H0);
                dragonFly(bc, P.x, P.y, P.ang, 1, t, P.fire, P.glide);
            }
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

            if (breath > 0.01) {
                // A soft light behind the star, showing through the gaps as the pieces part.
                const [cx, cy] = proj(0, 397, 400, 0),
                    R = 330 * s;
                const lg = bc.createRadialGradient(cx, cy, 0, cx, cy, R);
                lg.addColorStop(0, `rgba(255,250,235,${0.75 * breath})`);
                lg.addColorStop(0.6, `rgba(255,245,225,${0.35 * breath})`);
                lg.addColorStop(1, 'rgba(255,245,225,0)');
                bc.fillStyle = lg;
                bc.fillRect(cx - R, cy - R, R * 2, R * 2);
            }
            // ---- Frosted glass: blur what is behind the star, inside its pieces (fades out as the pieces lift away).
            // (Also out while the star turns: its flat outline can't follow the turn's perspective.)
            const frost =
                (1 - raised) *
                (1 - Math.min(1, k * 4)) *
                (1 - smooth(tiltE * 3)) *
                (1 - smooth(Math.max(mv, flipEnv, spinOut, conE) * 3));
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
            stepProps(t, on);
            renderer.render(propScene, camera);

            // ---- In front of the star.
            fc.setTransform(dpr, 0, 0, dpr, 0, 0);
            fc.clearRect(0, 0, w, h);
            if (this.stick !== false) {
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
            } else paneL = null;
            const snowy = look === 'winter' || look === 'christmas' || look === 'newyear' || look === 'midwinter';
            const blizzard = on('blizzard');

            if (snowy) {
                // Snow builds up, faster in a blizzard, which also drives it onto the slopes that face the wind.
                acc = Math.min(1, acc + dt * (0.018 + 0.11 * blizzard));
                drift = Math.min(1, drift + dt * 0.16 * blizzard);
                if ((k > 0.05 && !shed) || (shake > 0.6 && !shakeShed)) {
                    // The star throws its snow off as it flies apart, or shakes it off after a blizzard.
                    if (k > 0.05) shed = true;
                    else shakeShed = true;
                    caps.forEach((c) =>
                        c.pts.forEach((p, i) => {
                            if (i % 2 || p.w < 0.2) return;
                            const [x, y] = proj(c.k, p.x, p.y, 22);
                            chunks.push({
                                x,
                                y,
                                vx: rand(-40, 40),
                                vy: rand(-80, 10),
                                r: rand(1.5, 3.5) * (0.6 + acc),
                            });
                        }),
                    );
                    acc *= 0.25;
                    drift *= 0.2;
                }
                fc.save();
                fc.lineJoin = 'round';
                caps.forEach((c) => {
                    const tops = [],
                        base = [];
                    let any = false;
                    c.pts.forEach((p) => {
                        const th = (26 * acc * Math.pow(c.flat, 1.1) + 22 * drift * Math.max(0, -c.nx)) * p.w;
                        if (th > 0.8) any = true;
                        // Snow lies over the top of the paint, so it shows against the paint and not white on white.
                        base.push(proj(c.k, p.x - c.nx * th * 0.6, p.y - c.ny * th * 0.6 + 0.5, 22));
                        tops.push([...proj(c.k, p.x, p.y - th * 0.4, 22), th]);
                    });
                    if (!any) return;
                    fc.beginPath();
                    base.forEach(([x, y], i) => (i ? fc.lineTo(x, y) : fc.moveTo(x, y)));
                    for (let i = tops.length - 1; i >= 0; i--) fc.lineTo(tops[i][0], tops[i][1]);
                    fc.closePath();
                    // A soft blue edge under the snow: the snow's own shape a little lower, faint, twice (cheaper than a blurred
                    // shadow, and like it, nothing shows where there is no snow).
                    fc.fillStyle = 'rgba(60,100,140,0.14)';
                    fc.save();
                    fc.translate(0, 1);
                    fc.fill();
                    fc.translate(0, 1);
                    fc.fill();
                    fc.restore();
                    fc.fillStyle = '#fff';
                    fc.fill();
                    // Only the snow's top edge gets a line, and only where there is snow.
                    fc.strokeStyle = 'rgba(130,160,195,0.7)';
                    fc.lineWidth = 1;
                    fc.beginPath();
                    let pen = false;
                    tops.forEach(([x, y, th]) => {
                        if (th > 1.2) {
                            if (pen) fc.lineTo(x, y);
                            else {
                                fc.moveTo(x, y);
                                pen = true;
                            }
                        } else pen = false;
                    });
                    fc.stroke();
                });
                fc.restore();
            }

            if (look === 'christmas') {
                if (!this.lights) {
                    const COLS = ['255,70,60', '70,215,120', '255,200,70', '80,150,255', '255,140,60', '250,245,255'];
                    const pts = [],
                        wires = [];
                    let n = 0;
                    // Each arm of the star (as seen: from its tip to the line across its base) gets its own string, wrapped round
                    // it. Near the tip a band, across the solid middle a full turn, and at the base, where the inner star's tip
                    // splits the arm into a V, a turn round each leg. Every turn crosses the face and goes round an edge at each
                    // end, the outer edges or the inner star's edge at the V's apex (a curl showing just past it), and never
                    // round the pieces' cut lines, which run through the arms. Laid out on the top arm (d is depth below its tip;
                    // L and R its outer edges, IL and IR the inner star's edges below the apex) and turned by 72° for the others.
                    const CX = 396.8,
                        CY = 400.2,
                        BULB_GAP = 50,
                        CURL = 15;
                    const unit = (x, y) => {
                        const l = Math.hypot(x, y) || 1;
                        return [x / l, y / l];
                    };
                    const L = (d) => [344.7 - 0.3249 * d, d],
                        R = (d) => [448.9 + 0.3247 * d, d];
                    const IL = (d) => [396.8 - 0.3203 * (d - 183.2), d],
                        IR = (d) => [396.8 + 0.3176 * (d - 183.2), d];
                    // The turns: a band near the tip, and one turn round each leg of the V: across the long leg (which runs down
                    // past the shoulder beside the inner star), from its outer edge to the inner star's edge, and across the short
                    // one, from beside the inner star's point up to the right outer edge. [start, end, sag].
                    // Each end names the edge it goes round, and which way along that edge its curl turns: +1 towards the base, -1
                    // towards the tip. The band's two curls turn the same way (both towards the base). On each leg's wire they
                    // mirror each other: the upper end turns towards the tip and the lower end towards the base, following its
                    // slant. [edge, depth, way] for each end, then sag.
                    const EDGES = {
                        L: [L, [-0.3249, 1]],
                        R: [R, [0.3247, 1]],
                        IL: [IL, [-0.3203, 1]],
                        IR: [IR, [0.3176, 1]],
                    };
                    const TURNS = [
                        [['L', 64, 1], ['R', 50, 1], 6],
                        [['L', 206, -1], ['IL', 268, 1], 6],
                        [['IR', 206, 1], ['R', 150, -1], 6],
                    ];
                    for (let j = 0; j < 5; j++) {
                        const ca = Math.cos((j * 2 * Math.PI) / 5),
                            sa = Math.sin((j * 2 * Math.PI) / 5);
                        const rot = ([x, y]) => [
                            CX + (x - CX) * ca - (y - CY) * sa,
                            CY + (x - CX) * sa + (y - CY) * ca,
                        ];
                        const k = pieceAt(...rot([397, 60]));
                        // Every point of the string is lifted with this arm's piece, so it sits on the arm wherever it is.
                        const wp = (p) => {
                            const [x, y] = rot(p);
                            return { x, y, k };
                        };
                        const addBulb = (p, th, u) => {
                            const [x, y] = rot(p);
                            if (pts.some((o) => Math.hypot(o.x - x, o.y - y) < 30)) return;
                            const a = th + (n % 2 ? Math.PI : 0) + rand(-0.45, 0.45);
                            pts.push({
                                x,
                                y,
                                k,
                                bulb: true,
                                a,
                                col: COLS[n % COLS.length],
                                ph: rand(0, 6.3),
                                f1: rand(-0.3, 0.3),
                                n: n++,
                                u,
                            });
                        };
                        const bez = (p0, c, p1, v) =>
                            [0, 1].map((q) => (1 - v) * (1 - v) * p0[q] + 2 * v * (1 - v) * c[q] + v * v * p1[q]);
                        const off = (p, d, f) => [p[0] + d[0] * f, p[1] + d[1] * f];
                        TURNS.forEach(([[ea, da, wa], [eb, db, wb], sag], r) => {
                            const A = EDGES[ea][0](da),
                                B = EDGES[eb][0](db),
                                wire = [],
                                u = unit(B[0] - A[0], B[1] - A[1]);
                            // A curl: out across the edge (away from the run) and back to the edge a little along it, the given way.
                            const curl = (E, edge, way, away) => {
                                const tg = unit(...EDGES[edge][1]);
                                let o = [-tg[1], tg[0]];
                                if (o[0] * away[0] + o[1] * away[1] < 0) o = [-o[0], -o[1]];
                                return [off(E, tg, way * 9), off(off(E, tg, way * 4), o, CURL)];
                            };
                            let t = [-u[1], u[0]];
                            if (t[1] < 0) t = [-t[0], -t[1]];
                            // Round the first edge, coming from behind.
                            const [a0, ac] = curl(A, ea, wa, [-u[0], -u[1]]);
                            for (let q = 0; q <= 5; q++) wire.push(wp(bez(a0, ac, A, q / 5)));
                            // Across the face.
                            const at = (v) => [
                                A[0] + (B[0] - A[0]) * v + t[0] * sag * 4 * v * (1 - v),
                                A[1] + (B[1] - A[1]) * v + t[1] * sag * 4 * v * (1 - v),
                            ];
                            for (let q = 1; q < 24; q++) wire.push(wp(at(q / 24)));
                            // Round the second edge, to behind.
                            const [b1, bc] = curl(B, eb, wb, u);
                            for (let q = 0; q <= 5; q++) wire.push(wp(bez(B, bc, b1, q / 5)));
                            wires.push(wire);
                            const len = Math.hypot(B[0] - A[0], B[1] - A[1]),
                                nb = Math.max(1, Math.round(len / BULB_GAP));
                            for (let q = 0; q < nb; q++) {
                                const v = (q + 0.5) / nb,
                                    p0 = rot(at(v - 0.02)),
                                    p1 = rot(at(v + 0.02));
                                addBulb(
                                    at(v),
                                    Math.atan2(p1[1] - p0[1], p1[0] - p0[0]),
                                    (j + 1 - r / TURNS.length) / 5,
                                );
                            }
                        });
                    }
                    this.lights = { pts, wires };
                    // Sprites, drawn once: each colour's glow, and its lit bulb. Drawn at 8 sprite pixels a unit.
                    const PX = 8;
                    this.bulbArt = COLS.map((col) => {
                        const glow = document.createElement('canvas');
                        glow.width = glow.height = 18 * PX;
                        const g1 = glow.getContext('2d'),
                            gg = g1.createRadialGradient(9 * PX, 9 * PX, 0, 9 * PX, 9 * PX, 9 * PX);
                        gg.addColorStop(0, `rgba(${col},0.75)`);
                        gg.addColorStop(1, `rgba(${col},0)`);
                        g1.fillStyle = gg;
                        g1.fillRect(0, 0, 18 * PX, 18 * PX);
                        const bulb = document.createElement('canvas');
                        bulb.width = 8 * PX;
                        bulb.height = 14 * PX;
                        const g2 = bulb.getContext('2d');
                        g2.scale(PX, PX);
                        g2.translate(4, 0);
                        g2.fillStyle = '#2b3a30';
                        g2.fillRect(-2, 0, 4, 3.4);
                        const bg = g2.createRadialGradient(-0.9, 6.4, 0.4, 0, 7.6, 5.4);
                        bg.addColorStop(0, 'rgba(255,255,245,1)');
                        bg.addColorStop(0.35, `rgba(${col},1)`);
                        bg.addColorStop(1, `rgba(${col},0.85)`);
                        g2.fillStyle = bg;
                        g2.beginPath();
                        g2.ellipse(0, 8, 3.3, 5, 0, 0, Math.PI * 2);
                        g2.fill();
                        return { glow, bulb };
                    });
                }
                // Patterns, in turn: a slow twinkle, a wave running round the star, then a chase stepping along the string in
                // threes. Each blends into the next over a second.
                const PATS = [
                        [0, 11],
                        [1, 8],
                        [2, 7],
                    ],
                    CYCLE = PATS.reduce((sum, [, d]) => sum + d, 0);
                const pat = (i, p) => {
                    if (i === 0) {
                        const u = ((((t + p.n * 0.09 + p.f1) / 3 - (p.n % 3)) % 3) + 3) % 3;
                        return 1 - 0.55 * (u < 1 ? smooth(u / 0.3) * smooth((1 - u) / 0.3) : 0);
                    }
                    if (i === 1) return 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (p.u * 3 - t * 0.3)));
                    const f = t * 2.2,
                        on = (((p.n - Math.floor(f)) % 3) + 3) % 3 === 0,
                        e = f % 1;
                    return on
                        ? 1 - 0.6 * smooth((e - 0.75) / 0.25)
                        : 0.4 + 0.6 * ((((p.n - Math.floor(f) - 1) % 3) + 3) % 3 === 0 ? smooth((e - 0.75) / 0.25) : 0);
                };
                let tc = t % CYCLE,
                    cur = 0;
                while (tc >= PATS[cur][1]) {
                    tc -= PATS[cur][1];
                    cur++;
                }
                const nxt = (cur + 1) % PATS.length,
                    mix = smooth((tc - (PATS[cur][1] - 1)) / 1);
                const at = (p) => (p.k >= 0 ? proj(p.k, p.x, p.y, 30) : [X(p.x), Y(p.y)]);
                const { pts, wires } = this.lights,
                    sp = pts.map(at);
                fc.save();
                fc.lineCap = fc.lineJoin = 'round';
                fc.strokeStyle = 'rgba(28,48,34,0.85)';
                fc.lineWidth = 1.5;
                fc.beginPath();
                wires.forEach((wire) => {
                    const ws = wire.map(at);
                    ws.forEach(([x, y], i) => {
                        if (i) fc.lineTo(x, y);
                        else fc.moveTo(x, y);
                    });
                });
                fc.stroke();
                pts.forEach((p, i) => {
                    if (!p.bulb) return;
                    const [x, y] = sp[i];
                    const b = Math.min(
                        1.35,
                        (mix > 0 ? pat(cur, p) * (1 - mix) + pat(nxt, p) * mix : pat(cur, p)) + 0.7 * ringAt(p.x, p.y),
                    );
                    const art = this.bulbArt[p.n % this.bulbArt.length];
                    fc.save();
                    fc.translate(x, y);
                    fc.rotate(
                        p.a +
                            Math.sin(t * 1.3 + p.ph) * 0.08 +
                            ringAt(p.x, p.y) * 0.5 * Math.sin(t * 10 + p.ph) -
                            tiltV * 0.5,
                    );
                    fc.scale(1.15, 1.15);
                    fc.globalCompositeOperation = 'lighter';
                    fc.globalAlpha = Math.min(1, 1.15 * b * b);
                    {
                        const gs = 1 + 0.8 * Math.max(0, b - 1);
                        fc.drawImage(art.glow, -20 * gs, -11 * gs, 40 * gs, 40 * gs);
                    }
                    fc.globalCompositeOperation = 'source-over';
                    fc.globalAlpha = 1;
                    fc.drawImage(art.bulb, -4, 0, 8, 14);
                    // Dimmed: the glass goes dark, still showing its colour.
                    if (b < 0.98) {
                        fc.fillStyle = `rgba(20,26,40,${0.55 * (1 - b)})`;
                        fc.beginPath();
                        fc.ellipse(0, 8, 3.3, 5, 0, 0, Math.PI * 2);
                        fc.fill();
                    }
                    fc.restore();
                });
                fc.restore();
            }

            if (look === 'stdavid') {
                // A row of leeks standing in the grass on the right.
                [
                    [600, 868, 1.0, -0.06],
                    [640, 880, 1.15, 0.05],
                    [682, 864, 0.95, -0.02],
                    [722, 878, 1.1, 0.08],
                ].forEach(([x, y, size, lean], i) =>
                    leek(
                        fc,
                        X(x),
                        Y(y),
                        s * size * easeOutBack(clamp01((t - 0.8 - i * 0.25) / 0.7)),
                        lean + Math.sin(t * 1.3 + i) * 0.02 * (0.5 + breeze(t, X(x))),
                        t,
                        i,
                    ),
                );
            }
            windUp = look === 'stgeorge' ? on('petals') : 0;
            if (look === 'stgeorge') {
                // The rose bush's leaves: a loose mound of dark leaves round the stems' feet, growing in as they come up and
                // stirring in the breeze.
                const rs = stems.filter((st) => st.kind === 'rose');
                if (rs.length && !stems.bush) {
                    const x0 = Math.min(...rs.map((st) => st.gx)) - 14 * s,
                        x1 = Math.max(...rs.map((st) => st.gx)) + 14 * s,
                        yb = Math.max(...rs.map((st) => st.gy));
                    stems.bush = Array.from({ length: 120 }, () => {
                        const u = rand(0, 1),
                            hh = Math.sqrt(Math.sin(Math.PI * u)) * rand(0.15, 1);
                        return {
                            x: x0 + (x1 - x0) * u,
                            y: yb - hh * 100 * s - rand(0, 6) * s,
                            a: rand(-1.4, 1.4) - Math.PI / 2,
                            r: rand(10, 16) * s,
                            c: pick(['#2f6a2a', '#3d7a32', '#285a24', '#4a8a3a']),
                            ph: rand(0, 6.3),
                            born: 0.8 + u * 2,
                        };
                    }).sort((a, b) => a.y - b.y);
                }
                (stems.bush || []).forEach((l) => {
                    const k = smooth((t - l.born) / 1.5);
                    if (k <= 0) return;
                    fc.save();
                    fc.translate(l.x + Math.sin(t * 1.6 + l.ph) * (1 + 3 * windUp) * s, l.y);
                    fc.rotate(l.a + breeze(t, l.x) * 0.15 + windUp * 0.3 * Math.sin(t * 8 + l.ph));
                    fc.scale(k, k);
                    fc.fillStyle = l.c;
                    fc.beginPath();
                    fc.ellipse(0, -l.r * 0.5, l.r * 0.45, l.r * 0.75, 0, 0, Math.PI * 2);
                    fc.fill();
                    fc.strokeStyle = 'rgba(20,50,15,0.5)';
                    fc.lineWidth = 0.6;
                    fc.beginPath();
                    fc.moveTo(0, 0);
                    fc.lineTo(0, -l.r * 1.1);
                    fc.stroke();
                    fc.restore();
                });
            }
            if (
                look === 'spring' ||
                look === 'stdavid' ||
                look === 'stpatrick' ||
                look === 'stgeorge' ||
                look === 'standrew' ||
                look === 'midsummer'
            ) {
                stems.forEach((st) => drawStem(st, t));
                const rain = on('shower');
                flowers.forEach((f) => drawFlower(f, t, rain));
                flowers = flowers.filter((f) => t < f.dies + 1.4);
                // Keep about seven open: as each one closes, another opens somewhere else on the paint, a beat apart.
                if (!ev && t > nextBloom && flowers.filter((f) => t < f.dies).length < 7) {
                    bloom(t + 0.3);
                    nextBloom = t + rand(0.7, 1.4);
                }
                if (ev && ev.name === 'shower') {
                    // A cloud gathers over the star, rains gently for a while, then thins away.
                    const f = (t - ev.start) / ev.dur;
                    const grow = f < 0.25 ? smooth(f / 0.25) : f > 0.78 ? smooth((1 - f) / 0.22) : 1;
                    const cx = X(397) + Math.sin(t * 0.4) * 8,
                        cy = Y(-48);
                    if (f > 0.27 && f < 0.76 && Math.random() < 14 * dt) {
                        // Each drop lands on a random bit of paint below it, if there is any.
                        const x = cx + rand(-120, 120),
                            sx = (x - w / 2) / s + 397,
                            rows = [];
                        for (let sy = 0; sy < SH; sy += 3) if (painted(sx, sy)) rows.push(sy);
                        const sy = rows.length && Math.random() < 0.9 ? pick(rows) : null;
                        drops.push({ x, y: cy + 10, ty: sy === null ? groundAt(x, rand(-0.4, 0.6)) : Y(sy), sx, sy });
                    }
                    fc.strokeStyle = 'rgba(110,155,215,0.7)';
                    fc.lineWidth = 1.3;
                    fc.lineCap = 'round';
                    fc.beginPath();
                    drops.forEach((d) => {
                        d.y += 380 * dt;
                        if (d.y >= d.ty) {
                            d.dead = true;
                            if (d.sy === null) {
                                splashes.push({ x: d.x, y: d.ty, age: 0 });
                                return;
                            }
                            beads.push({
                                x: d.x,
                                y: d.ty,
                                sx: d.sx,
                                r: rand(3.5, 6.5),
                                age: 0,
                                ph: rand(0, 6.3),
                                dist: 0,
                                next: rand(6, 14),
                                trail: [],
                            });
                            ev.hits = (ev.hits || 0) + 1;
                            if (
                                ev.hits % 4 === 0 &&
                                (ev.blooms || 0) < 5 &&
                                bloomAt(d.sx, (d.ty - H0 / 2 - drop) / s + 378, t)
                            )
                                ev.blooms = (ev.blooms || 0) + 1;
                            return;
                        }
                        fc.moveTo(d.x, d.y - 9);
                        fc.lineTo(d.x, d.y);
                    });
                    fc.stroke();
                    drops = drops.filter((d) => !d.dead);
                    rainCloud(fc, cx, cy, grow, t);
                } else drops = [];
                if (splashes.length) {
                    // A drop hitting the grass: a quick ring and a couple of flicked droplets.
                    fc.save();
                    splashes.forEach((p) => {
                        p.age += dt;
                        const k = p.age / 0.45,
                            r = (p.big ? 3 : 2) + (p.big ? 11 : 7) * easeOut(k);
                        fc.strokeStyle = `rgba(190,220,250,${0.85 * (1 - k)})`;
                        fc.lineWidth = 1;
                        fc.beginPath();
                        fc.ellipse(p.x, p.y, r, r * 0.3, 0, 0, Math.PI * 2);
                        fc.stroke();
                        fc.fillStyle = `rgba(210,232,255,${0.9 * (1 - k)})`;
                        [-1, 1].forEach((sd) => {
                            fc.beginPath();
                            fc.arc(
                                p.x + sd * r * 0.7,
                                p.y - Math.sin(Math.PI * Math.min(1, k * 1.3)) * (p.big ? 8 : 5),
                                1.1,
                                0,
                                Math.PI * 2,
                            );
                            fc.fill();
                        });
                    });
                    fc.restore();
                    splashes = splashes.filter((p) => p.age < 0.45);
                }
                if (beads.length || wake.length) {
                    // Raindrops on the paint: they run down in fits and starts, shed little droplets behind them,
                    // now and then split, shrink as they go, and drip off the bottom of the paint.
                    const lens = (x, y, r, a) => {
                        const ry = r * 1.15,
                            sy = (y - H0 / 2 - drop) / s + 378,
                            sx = (x - w / 2) / s + 397;
                        fc.fillStyle = `rgba(0,30,70,${0.2 * a})`;
                        fc.beginPath();
                        fc.ellipse(x + 0.6, y + r * 0.35, r, ry, 0, 0, Math.PI * 2);
                        fc.fill();
                        fc.save();
                        fc.globalAlpha = a;
                        fc.beginPath();
                        fc.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
                        fc.clip();
                        fc.fillStyle = '#eaf4ff';
                        fc.fill();
                        const sr = (r * 2.4) / s;
                        fc.translate(x, y);
                        fc.scale(-1, -1);
                        fc.drawImage(starArt, sx - sr, sy - sr, sr * 2, sr * 2, -r, -ry, r * 2, ry * 2);
                        fc.setTransform(dpr, 0, 0, dpr, 0, 0);
                        const rim = fc.createRadialGradient(x, y, r * 0.35, x, y, ry);
                        rim.addColorStop(0, 'rgba(255,255,255,0.1)');
                        rim.addColorStop(0.7, 'rgba(0,25,60,0.05)');
                        rim.addColorStop(1, 'rgba(0,25,60,0.45)');
                        fc.fillStyle = rim;
                        fc.fillRect(x - r, y - ry, r * 2, ry * 2);
                        fc.fillStyle = 'rgba(255,255,255,0.95)';
                        fc.beginPath();
                        fc.ellipse(
                            x - r * 0.38,
                            y - ry * 0.42,
                            Math.max(0.6, r * 0.28),
                            Math.max(0.4, r * 0.2),
                            -0.6,
                            0,
                            Math.PI * 2,
                        );
                        fc.fill();
                        if (r > 3) {
                            fc.fillStyle = 'rgba(255,255,255,0.45)';
                            fc.beginPath();
                            fc.arc(x + r * 0.35, y + ry * 0.5, r * 0.12, 0, Math.PI * 2);
                            fc.fill();
                        }
                        fc.restore();
                    };
                    const born = [];
                    beads.forEach((b) => {
                        b.age += dt;
                        const sy = (b.y - H0 / 2 - drop) / s + 378;
                        if (b.falling) {
                            b.vy += 700 * dt;
                            b.y += b.vy * dt;
                            // Drips land in the grass below.
                            if (b.land === undefined) b.land = rand(-0.3, 0.6);
                            const gyy = groundAt(b.x, b.land);
                            if (b.y >= gyy && Math.abs(b.x - gx) < grx * 0.95) {
                                b.dead = true;
                                splashes.push({ x: b.x, y: gyy, age: 0, big: true });
                                return;
                            }
                            if (b.y > h + 10) b.dead = true;
                            fc.fillStyle = 'rgba(200,225,255,0.8)';
                            fc.beginPath();
                            fc.ellipse(b.x, b.y, b.r * 0.7, b.r * 1.3, 0, 0, Math.PI * 2);
                            fc.fill();
                            return;
                        }
                        if (!painted(b.sx, sy + b.r / s + 1)) {
                            // Off the bottom of the paint: it drips off.
                            if (b.r > 2.5) {
                                b.falling = true;
                                b.vy = 40;
                            } else b.dead = true;
                            return;
                        }
                        const v = (8 + b.r * 7) * (0.2 + 0.8 * Math.max(0, Math.sin(b.age * 2.8 + b.ph)));
                        b.y += v * dt;
                        b.x += Math.sin(b.age * 1.7 + b.ph) * 4 * dt;
                        b.dist += v * dt;
                        b.trail.push([b.x, b.y]);
                        if (b.trail.length > 70) b.trail.shift();
                        if (b.dist > b.next) {
                            wake.push({
                                x: b.x + rand(-1, 1),
                                y: b.y - b.r * 0.9,
                                r: b.r * rand(0.25, 0.45),
                                age: 0,
                                life: rand(2.5, 4.5),
                            });
                            b.r *= 0.965;
                            b.dist = 0;
                            b.next = rand(6, 14);
                        }
                        if (b.r > 4.2 && Math.random() < 0.35 * dt) {
                            born.push({
                                x: b.x + rand(-3, 3),
                                y: b.y + 2,
                                sx: b.sx,
                                r: b.r * 0.6,
                                age: 0,
                                ph: rand(0, 6.3),
                                dist: 0,
                                next: rand(6, 14),
                                trail: [],
                            });
                            b.r *= 0.85;
                        }
                        if (b.r < 1.8) {
                            wake.push({ x: b.x, y: b.y, r: b.r, age: 0, life: rand(2, 3.5) });
                            b.dead = true;
                        }
                    });
                    beads = beads.filter((b) => !b.dead).concat(born);
                    fc.lineCap = 'round';
                    beads.forEach((b) => {
                        if (b.trail.length > 2) {
                            fc.strokeStyle = 'rgba(0,35,80,0.12)';
                            fc.lineWidth = b.r * 0.8;
                            fc.beginPath();
                            b.trail.forEach(([x, y], i) => (i ? fc.lineTo(x, y) : fc.moveTo(x, y)));
                            fc.stroke();
                            fc.strokeStyle = 'rgba(255,255,255,0.28)';
                            fc.lineWidth = 0.8;
                            fc.beginPath();
                            b.trail.forEach(([x, y], i) =>
                                i ? fc.lineTo(x - b.r * 0.25, y) : fc.moveTo(x - b.r * 0.25, y),
                            );
                            fc.stroke();
                        }
                    });
                    wake.forEach((d) => {
                        d.age += dt;
                        const a = clamp01(d.age / 0.1) * clamp01((d.life - d.age) / 0.8);
                        if (a <= 0) {
                            d.dead = true;
                            return;
                        }
                        lens(d.x, d.y, d.r, a);
                    });
                    wake = wake.filter((d) => !d.dead);
                    if (wake.length > 260) wake.splice(0, wake.length - 260);
                    beads.forEach((b) => {
                        if (!b.falling) lens(b.x, b.y, b.r * clamp01(b.age / 0.12 + 0.4), clamp01(b.age / 0.1));
                    });
                }
            }

            if (look === 'summer') {
                stems.forEach((st) => drawStem(st, t));
                const open = stems.filter((st) => st.tip && st.open > 0.85);
                const all = bees.concat(flies);
                // Each flower takes one visitor at a time: whoever has it, from choosing it until they leave it.
                const claim = (a) => {
                    const free = open.filter((st) => st !== a.last && !all.some((o) => o !== a && o.target === st));
                    if (!free.length) return false;
                    free.sort(
                        (p, q) =>
                            Math.hypot(p.tip[0] - a.x, p.tip[1] - a.y) - Math.hypot(q.tip[0] - a.x, q.tip[1] - a.y),
                    );
                    a.target = free[Math.random() < 0.6 ? 0 : Math.min(free.length - 1, 1)];
                    return true;
                };
                // Steer towards a point; the closer it is, the slower, so nothing snaps into place.
                const steer = (a, tx, ty, maxSp, gain, resp, wob) => {
                    const dx = tx - a.x,
                        dy = ty - a.y,
                        d = Math.hypot(dx, dy) || 1,
                        sp = Math.min(maxSp, d * gain);
                    a.vx += ((dx / d) * sp + wob[0] - a.vx) * Math.min(1, dt * resp);
                    a.vy += ((dy / d) * sp + wob[1] - a.vy) * Math.min(1, dt * resp);
                    a.x += a.vx * dt;
                    a.y += a.vy * dt;
                    return d;
                };
                const headOf = (st) => [st.tip[0], st.tip[1] - 2];
                const settle = (a, px, py, k) => {
                    // Riding a swaying flower: follow it smoothly rather than being pinned to it.
                    const nx = a.x + (px - a.x) * Math.min(1, dt * k),
                        ny = a.y + (py - a.y) * Math.min(1, dt * k);
                    a.vx = ((nx - a.x) / Math.max(dt, 1e-3)) * 0.2 + (a.face || 1) * 2;
                    a.vy = 0;
                    a.x = nx;
                    a.y = ny;
                };

                // Butterflies: flutter in, circle the flower, drift down onto it, rest with the wings opening and closing, then go.
                flies.forEach((f) => {
                    if (t < f.delay) return;
                    if (f.target && !open.includes(f.target)) {
                        f.target = null;
                        f.state = 'wander';
                    }
                    const calm = (d) => Math.min(1, d / 40);
                    if (f.state === 'wander') {
                        steer(f, w / 2 + Math.sin(t * 0.5 + f.ph) * w * 0.25, h * 0.3, 70, 1.2, 2.5, [
                            Math.sin(t * 2.1 + f.ph) * 30,
                            Math.sin(t * 7.5 + f.ph) * 55,
                        ]);
                        if (claim(f)) {
                            f.state = 'approach';
                            f.ox = (f.x < f.target.tip[0] ? -1 : 1) * rand(24, 38);
                            f.oy = -rand(24, 34);
                        } else if (t - f.since > 9) f.state = 'leave';
                    } else if (f.state === 'approach') {
                        const [hx, hy] = headOf(f.target),
                            tx = hx + f.ox,
                            ty = hy + f.oy;
                        const d = Math.hypot(tx - f.x, ty - f.y);
                        steer(f, tx, ty, 80, 1.5, 2.5, [
                            Math.sin(t * 2.1 + f.ph) * 30 * calm(d),
                            Math.sin(t * 7.5 + f.ph) * 55 * calm(d),
                        ]);
                        if (d < 8) {
                            f.state = 'circle';
                            f.timer = rand(1.4, 2.4);
                        }
                    } else if (f.state === 'circle') {
                        const [hx, hy] = headOf(f.target);
                        steer(
                            f,
                            hx + Math.cos(t * 1.8 + f.ph) * 20,
                            hy - 24 + Math.sin(t * 3.6 + f.ph) * 6,
                            60,
                            2.2,
                            3,
                            [0, Math.sin(t * 9 + f.ph) * 18],
                        );
                        if ((f.timer -= dt) <= 0) f.state = 'land';
                    } else if (f.state === 'land') {
                        const [hx, hy] = headOf(f.target);
                        const d = steer(f, hx, hy - 6, 22, 1.6, 3, [
                            0,
                            Math.sin(t * 9 + f.ph) * 10 * calm(d0(f, hx, hy - 6)),
                        ]);
                        if (d < 1.5) {
                            f.state = 'sit';
                            f.timer = f.rest;
                        }
                    } else if (f.state === 'sit') {
                        const [hx, hy] = headOf(f.target);
                        settle(f, hx, hy - 6, 10);
                        f.vx = 0;
                        if ((f.timer -= dt) <= 0) {
                            f.last = f.target;
                            f.target = null;
                            f.state = 'leave';
                            f.vy = -40;
                        }
                    } else {
                        steer(f, f.out > 0 ? w + 70 : -70, h * 0.05, 85, 1.5, 2, [
                            Math.sin(t * 2.1 + f.ph) * 25,
                            Math.sin(t * 7.5 + f.ph) * 50,
                        ]);
                        if (f.x < -50 || f.x > w + 50 || f.y < -50) f.dead = true;
                    }
                    drawFly(f, t);
                });
                flies = flies.filter((f) => !f.dead);

                // Bees: zigzag over, hang in the air near the flower making a few tries at it, touch down,
                // crawl about on it a little, then lift off and go looking for the next.
                bees.forEach((b) => {
                    if (t < b.enter) return;
                    if (b.target && !open.includes(b.target)) {
                        b.target = null;
                        b.state = 'wander';
                    }
                    const zig = (k) => [Math.sin(t * 5.3 + b.ph) * 40 * k, Math.cos(t * 6.1 + b.ph) * 35 * k];
                    if (b.state === 'away') {
                        steer(b, b.ax, b.ay, 95, 2, 3.5, zig(1));
                        if (t > b.back) b.state = 'wander';
                    } else if (b.state === 'wander') {
                        steer(
                            b,
                            w / 2 + Math.sin(t * 0.3 + b.ph) * w * 0.3,
                            h * 0.35 + Math.cos(t * 0.4 + b.ph) * h * 0.12,
                            90,
                            2,
                            3.5,
                            zig(1),
                        );
                        if (t >= b.next && claim(b)) {
                            b.state = 'approach';
                            b.ox = (b.x < b.target.tip[0] ? -1 : 1) * rand(12, 20);
                            b.oy = -rand(10, 16);
                        }
                    } else if (b.state === 'approach') {
                        const [hx, hy] = headOf(b.target),
                            tx = hx + b.ox,
                            ty = hy + b.oy,
                            d = Math.hypot(tx - b.x, ty - b.y);
                        steer(b, tx, ty, 95, 2.2, 3.5, zig(Math.min(1, d / 50)));
                        if (d < 5) {
                            b.state = 'hover';
                            b.timer = rand(1.2, 2.6);
                        }
                    } else if (b.state === 'hover') {
                        // Hanging in the air beside it, edging in and backing off.
                        const [hx, hy] = headOf(b.target),
                            dip = 0.7 * smooth(Math.sin(t * 2.3 + b.ph) * 1.4);
                        const tx = hx + b.ox * (1 - dip) + Math.sin(t * 3.1 + b.ph) * 3,
                            ty = hy + b.oy * (1 - dip) + Math.cos(t * 2.7 + b.ph) * 2.5;
                        steer(b, tx, ty, 50, 4, 5, [0, 0]);
                        b.vx = b.vx * 0.9 + (hx - b.x) * 0.1;
                        if ((b.timer -= dt) <= 0) b.state = 'land';
                    } else if (b.state === 'land') {
                        const [hx, hy] = headOf(b.target),
                            d = steer(b, hx, hy - 1, 18, 2.5, 5, [0, 0]);
                        if (d < 1.2) {
                            b.state = 'sit';
                            b.timer = rand(2, 4.5);
                            b.face = b.vx >= 0 ? 1 : -1;
                        }
                    } else if (b.state === 'sit') {
                        const [hx, hy] = headOf(b.target);
                        settle(b, hx + Math.sin(t * 0.9 + b.ph) * 2.4, hy - 1 + Math.cos(t * 1.3 + b.ph) * 1.4, 8);
                        b.vx = b.face * 4;
                        if ((b.timer -= dt) <= 0) {
                            b.state = 'lift';
                            b.lx = b.x + rand(-20, 20);
                            b.ly = b.y - rand(24, 34);
                        }
                    } else if (b.state === 'lift') {
                        const d = steer(b, b.lx, b.ly, 60, 3, 4, [0, 0]);
                        if (d < 5) {
                            b.last = b.target;
                            b.target = null;
                            b.next = t + rand(0.4, 1.4);
                            if (Math.random() < 0.25) {
                                b.state = 'away';
                                b.back = t + rand(3, 5);
                                b.ax = Math.random() < 0.5 ? -40 : w + 40;
                                b.ay = rand(h * 0.1, h * 0.5);
                            } else b.state = 'wander';
                        }
                    }
                    drawBee(b, t);
                });
            }

            if (look === 'bonfire') drawFire(fc, t, dt);
            if (look === 'autumn') stems.forEach((st) => drawStem(st, t));
            LOOKS[look].ground?.(world);
            if (look === 'stpatrick') {
                // Shamrocks dotted through the grass, swaying with the breeze.
                if (!this.groundClover)
                    this.groundClover = Array.from({ length: 16 }, () => [
                        rand(-0.85, 0.85),
                        rand(-0.4, 0.8),
                        rand(0.55, 0.85),
                        rand(0, 6),
                        pick(SHAMROCKS),
                    ]);
                this.groundClover.forEach(([u, dep, size, spin, fl], i) => {
                    const x = gx + grx * u,
                        y = groundAt(x, dep),
                        [px, py] = [x, y];
                    // (None where the pot of gold stands.)
                    if (Math.abs(u - (0.86 - (3 * 9 * s * 1.6) / grx)) < 0.2) return;
                    const fake = { born: 0.5 + i * 0.12, dies: 1e9, size, fl, spin, k: 0, sx: 0, sy: 0 };
                    fc.save();
                    fc.translate(px, py);
                    fc.rotate(Math.sin(t * 1.2 + spin) * 0.08 * breeze(t, x));
                    fc.translate(-px, -py);
                    drawClover(fake, t, px, py - 10 * s * size);
                    fc.restore();
                });
                // Where the pot of gold (a prop, popping up for the rainbow) has its mouth.
                const px = gx + grx * 0.86 - 3 * 9 * s * 1.6,
                    py = Y(884);
                // The coins: falling and spinning, bouncing once, then lying in the grass and glinting until they fade.
                coins.forEach((c) => {
                    c.age += dt;
                    if (c.slide) {
                        // Down the rainbow, faster and faster, then off its foot.
                        const A = this.rainArc;
                        c.om += dt * 1.1;
                        c.th += c.om * dt;
                        c.spin += c.vs * dt * 0.5;
                        c.x = A.cx + Math.cos(c.th) * A.r;
                        c.y = A.cy + Math.sin(c.th) * A.r;
                        if (c.th > Math.PI * 1.9) {
                            // Off the foot, aimed so that it drops onto the heap.
                            c.slide = false;
                            c.vy = Math.cos(c.th) * c.om * A.r * 0.6;
                            c.x += rand(-4, 4) * s;
                            const g2 = 520 * s,
                                dy = Math.max(4 * s, py - 90 * s - c.y),
                                tf = (-c.vy + Math.sqrt(c.vy * c.vy + 2 * g2 * dy)) / g2;
                            c.vx = (px + rand(-25, 25) * s - c.x) / Math.max(0.15, tf);
                        }
                    } else if (!c.rest) {
                        c.vy += 520 * s * dt;
                        c.x += c.vx * dt;
                        c.y += c.vy * dt;
                        c.spin += c.vs * dt;
                        // Onto the heap, and off it again: the pot is overflowing, so they tumble on over the rim onto the grass.
                        if (
                            !c.hit &&
                            Math.abs(c.x - px) < 50 * s &&
                            c.y > py - 100 * s &&
                            c.y < py - 80 * s &&
                            c.vy > 0
                        ) {
                            c.hit = true;
                            c.vy = -rand(80, 170) * s;
                            c.vx = Math.random() < 0.7 ? -rand(50, 140) * s : rand(15, 45) * s;
                            c.gy = Y(rand(872, 900));
                        } else if (c.y > c.gy) {
                            if (c.vy > 140 * s) {
                                c.vy *= -0.35;
                                c.vx *= 0.6;
                                c.y = c.gy;
                            } else {
                                c.rest = true;
                                c.y = c.gy;
                            }
                        }
                    }
                    const fadeC = ev && ev.name === 'rainbow' ? 1 : clamp01(1 - (c.age - 2) / 2);
                    c.alpha = fadeC;
                });
                coins = coins.filter((c) => c.alpha > 0.01);
                if (coins.length > 260) coins.splice(0, coins.length - 260);
                // One coin, face on, drawn once at the size it shows; each coin is that picture turned and squashed by its spin
                // (a couple of hundred coins, each three paths, every frame, was the main cost of the rainbow on a phone).
                const r = 6.5 * s;
                if (coins.length) {
                    const m = fc.getTransform(),
                        sb = Math.max(0.5, Math.round(Math.hypot(m.a, m.b) * r * 4) / 4);
                    if (!this.coinPic || this.coinPic.sb !== sb) {
                        const R = Math.ceil(sb * 1.15),
                            c = document.createElement('canvas');
                        c.width = c.height = R * 2;
                        const cg = c.getContext('2d');
                        cg.setTransform(sb, 0, 0, sb, R, R);
                        cg.fillStyle = '#e8b424';
                        cg.beginPath();
                        cg.arc(0, 0, 1, 0, Math.PI * 2);
                        cg.fill();
                        cg.strokeStyle = '#9a6c08';
                        cg.lineWidth = 0.8 / r;
                        cg.stroke();
                        cg.fillStyle = '#fbe27a';
                        cg.beginPath();
                        cg.arc(-0.15, -0.15, 0.6, 0, Math.PI * 2);
                        cg.fill();
                        this.coinPic = { c, sb, o: -R / sb, d: (R * 2) / sb };
                    }
                }
                const cp = this.coinPic;
                coins.forEach((c) => {
                    const sq = c.rest ? 0.45 : Math.abs(Math.cos(c.spin)) * 0.9 + 0.1;
                    fc.save();
                    fc.globalAlpha = c.alpha;
                    fc.translate(c.x, c.y);
                    fc.save();
                    fc.rotate(c.rest ? 0 : c.spin * 0.3);
                    fc.scale(r, r * sq);
                    fc.drawImage(cp.c, cp.o, cp.o, cp.d, cp.d);
                    fc.restore();
                    if (Math.sin(t * 3 + c.x) > 0.96) {
                        fc.fillStyle = 'rgba(255,255,240,0.9)';
                        fc.beginPath();
                        fc.arc(-r * 0.3, -r * 0.3 * sq, 1.6, 0, Math.PI * 2);
                        fc.fill();
                    }
                    fc.restore();
                });
            }
            if (look === 'easter') {
                // Ears on the top point, wherever it goes; eggs on the ground.
                const wig = on('wiggle');
                const [bx, by] = proj(1, 397, topY + 22, 26),
                    [ux, uy] = proj(1, 397, topY - 80, 26);
                fc.save();
                fc.translate(bx, by);
                fc.rotate(Math.atan2(ux - bx, by - uy));
                fc.scale(s, s);
                [
                    [-32, -1],
                    [31, 1],
                ].forEach(([x, side]) => {
                    fc.save();
                    fc.translate(x, 0);
                    fc.rotate(
                        side *
                            (0.18 + Math.max(0, Math.sin(t * 3 + side)) * 0.12 + wig * 0.35 * Math.sin(t * 16 + side)),
                    );
                    shape(fc, '#fff', '#b9cde0', 3, () => fc.ellipse(0, -70, 26, 74, 0, 0, Math.PI * 2));
                    shape(fc, '#ffc2d6', null, 0, () => fc.ellipse(0, -66, 13, 56, 0, 0, Math.PI * 2));
                    fc.restore();
                });
                fc.restore();
            }
            if (look === 'stgeorge') {
                // A long St George's pennant flying from the right-hand edge of the top point: its hoist is sewn round a short
                // wooden toggle whose foot is tied close against the edge and whose head hangs on a cord from the top corner,
                // so it stands upright and the pennant flies level, out to the right. White, the
                // red cross at the hoist and its long arm running out to the point. It is a little cloth simulation (a
                // grid of points joined by springs, pushed by gravity and by the wind on each facet), so it hangs and lifts,
                // billows and twists and cracks like cloth, rather than following a set wave. A strong breeze streams it out.
                const pw = on('petals'),
                    gustAmt = pw * (0.7 + 0.3 * Math.sin(t * 1.4) ** 2);
                const NU = 22,
                    NV = 7,
                    HL = 110 * s,
                    PL = 440 * s;
                const [ax, ay] = proj(1, 450.5, 3, 18),
                    [bx2, by2] = proj(1, 483.8, 107.5, 18);
                // A soft wind that never quite drops: it comes and goes in slow puffs, and swirls a little across, so the
                // pennant lifts and sinks, swings and twists; the strong breeze streams it straight out.
                const puff = 0.5 + 0.5 * Math.sin(t * 1.1) * Math.sin(t * 0.37 + 2);
                const Wx = (110 + 90 * breeze(t, ax) + 90 * puff + 420 * gustAmt) * s,
                    Wy = -(20 + 30 * puff) * s,
                    Wz = Wx * (0.35 * Math.sin(t * 2.3) + 0.2 * Math.sin(t * 5.1 + 1));
                // The toggle: its foot just off the edge on a short tie, standing up from there and rocking a little about it
                // as the wind pulls at the pennant.
                const wk = Math.min(1, Wx / (420 * s));
                const fx = bx2 + (6 + 2 * wk) * s + 1.5 * s * Math.sin(t * 1.3),
                    fy = by2 + 1.5 * s * Math.sin(t * 1.7 + 0.5);
                const tilt = -0.04 - 0.05 * wk + 0.04 * Math.sin(t * 1.5) + 0.03 * wk * Math.sin(t * 3.1);
                const hoist = (v) => [fx - Math.sin(tilt) * (v - 1) * HL, fy + Math.cos(tilt) * (v - 1) * HL];
                const id = (i, j) => i * NV + j;
                if (!pen) {
                    // Rest shape: a long triangle, PL along and HL across at the hoist, narrowing to a point.
                    const R = [],
                        P = [],
                        C = [];
                    for (let i = 0; i < NU; i++)
                        for (let j = 0; j < NV; j++) {
                            const u = i / (NU - 1),
                                v = j / (NV - 1),
                                wd = 1 - u * 0.95;
                            R.push([u * PL, (v - 0.5) * HL * wd]);
                            const [hx, hy] = hoist(0.5);
                            P.push({
                                x: hx + u * PL * 0.3,
                                y: hy + (v - 0.5) * HL * wd + u * PL * 0.9,
                                z: 0,
                                px: 0,
                                py: 0,
                                pz: 0,
                            });
                        }
                    P.forEach((p) => {
                        p.px = p.x;
                        p.py = p.y;
                        p.pz = p.z;
                    });
                    const link = (a, b) => C.push([a, b, Math.hypot(R[a][0] - R[b][0], R[a][1] - R[b][1])]);
                    for (let i = 0; i < NU; i++)
                        for (let j = 0; j < NV; j++) {
                            if (i + 1 < NU) link(id(i, j), id(i + 1, j));
                            if (j + 1 < NV) link(id(i, j), id(i, j + 1));
                            if (i + 1 < NU && j + 1 < NV) {
                                link(id(i, j), id(i + 1, j + 1));
                                link(id(i + 1, j), id(i, j + 1));
                            }
                            if (i + 2 < NU) link(id(i, j), id(i + 2, j));
                        }
                    // Each point weighs as much as the cloth round it, so the narrow tail is light and the wind can lift it.
                    pen = { P, C, im: P.map((p, q) => 1 / (0.15 + (1 - Math.floor(q / NV) / (NU - 1)) * 0.95)) };
                }
                {
                    const { P, C, im } = pen,
                        steps = 3,
                        hh = Math.min(dt, 1 / 30) / steps,
                        G = 240 * s,
                        K = 0.035 / (s * s);
                    for (let st = 0; st < steps; st++) {
                        const A = P.map(() => [0, G, 0]);
                        for (let i = 0; i < NU - 1; i++)
                            for (let j = 0; j < NV - 1; j++) {
                                [
                                    [id(i, j), id(i + 1, j), id(i, j + 1)],
                                    [id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)],
                                ].forEach(([a, b, c]) => {
                                    const p1 = P[a],
                                        p2 = P[b],
                                        p3 = P[c];
                                    const e1 = [p2.x - p1.x, p2.y - p1.y, p2.z - p1.z],
                                        e2 = [p3.x - p1.x, p3.y - p1.y, p3.z - p1.z];
                                    const n = [
                                            e1[1] * e2[2] - e1[2] * e2[1],
                                            e1[2] * e2[0] - e1[0] * e2[2],
                                            e1[0] * e2[1] - e1[1] * e2[0],
                                        ],
                                        nn = Math.hypot(...n) || 1;
                                    const vx = (p1.x - p1.px + p2.x - p2.px + p3.x - p3.px) / (3 * hh),
                                        vy = (p1.y - p1.py + p2.y - p2.py + p3.y - p3.py) / (3 * hh),
                                        vz = (p1.z - p1.pz + p2.z - p2.pz + p3.z - p3.pz) / (3 * hh);
                                    // Wind with a little turbulence that travels down the length, so the flutter runs towards the point.
                                    const turb = Math.sin(i * 0.7 - t * 9),
                                        lift = Math.sin(i * 0.5 - t * 6.5 + 1) * Wx * 0.18;
                                    const rv = [Wx - vx, Wy + lift - vy, Wz + turb * Wx * 0.22 - vz],
                                        f = (K * (n[0] * rv[0] + n[1] * rv[1] + n[2] * rv[2])) / (2 * nn) / 3;
                                    [a, b, c].forEach((q) => {
                                        A[q][0] += f * n[0] * im[q];
                                        A[q][1] += f * n[1] * im[q];
                                        A[q][2] += f * n[2] * im[q];
                                    });
                                });
                            }
                        P.forEach((p, q) => {
                            const nx = p.x + (p.x - p.px) * 0.985 + A[q][0] * hh * hh,
                                ny = p.y + (p.y - p.py) * 0.985 + A[q][1] * hh * hh,
                                nz = p.z + (p.z - p.pz) * 0.985 + A[q][2] * hh * hh;
                            p.px = p.x;
                            p.py = p.y;
                            p.pz = p.z;
                            p.x = nx;
                            p.y = ny;
                            p.z = nz;
                        });
                        for (let it = 0; it < 10; it++) {
                            for (let j = 0; j < NV; j++) {
                                const p = P[id(0, j)],
                                    [hx, hy] = hoist(j / (NV - 1));
                                p.x = hx;
                                p.y = hy;
                                p.z = 0;
                            }
                            C.forEach(([a, b, r]) => {
                                const p = P[a],
                                    q = P[b],
                                    dx = q.x - p.x,
                                    dy = q.y - p.y,
                                    dz = q.z - p.z,
                                    d = Math.hypot(dx, dy, dz) || 1;
                                const wa = a < NV ? 0 : 1,
                                    wb = b < NV ? 0 : 1,
                                    k = (d - r) / d / (wa + wb || 1);
                                p.x += dx * k * wa;
                                p.y += dy * k * wa;
                                p.z += dz * k * wa;
                                q.x -= dx * k * wb;
                                q.y -= dy * k * wb;
                                q.z -= dz * k * wb;
                            });
                        }
                        for (let j = 0; j < NV; j++) {
                            const p = P[id(0, j)],
                                [hx, hy] = hoist(j / (NV - 1));
                            p.x = p.px = hx;
                            p.y = p.py = hy;
                            p.z = p.pz = 0;
                        }
                    }
                    // Draw it: each cell cut into small quads, coloured white or red by where they fall on the pennant and
                    // shaded by how each fold faces the light; cells nearest us last.
                    const nrm = P.map((p, q) => {
                        const i = Math.floor(q / NV),
                            j = q % NV,
                            a = P[id(Math.min(NU - 1, i + 1), j)],
                            b = P[id(Math.max(0, i - 1), j)],
                            c = P[id(i, Math.min(NV - 1, j + 1))],
                            d = P[id(i, Math.max(0, j - 1))];
                        const e1 = [a.x - b.x, a.y - b.y, a.z - b.z],
                            e2 = [c.x - d.x, c.y - d.y, c.z - d.z];
                        const n = [
                                e1[1] * e2[2] - e1[2] * e2[1],
                                e1[2] * e2[0] - e1[0] * e2[2],
                                e1[0] * e2[1] - e1[1] * e2[0],
                            ],
                            nn = Math.hypot(...n) || 1;
                        // A bright day. Whichever side faces us is the side we see, lit by a warm sun from the upper left in front,
                        // a cool blue sky from above, a little soft bounce from below and, where we see the side
                        // away from the sun, the sun shining through the thin cloth; and a soft sheen where it catches the sun.
                        const sg = n[2] < 0 ? -1 / nn : 1 / nn,
                            nx = n[0] * sg,
                            ny = n[1] * sg,
                            nz = n[2] * sg;
                        const dl = nx * -0.4 + ny * -0.65 + nz * 0.65,
                            hv = Math.max(0, nx * -0.21 + ny * -0.34 + nz * 0.92) ** 24,
                            up = -ny;
                        const sk = 0.5 + 0.5 * up,
                            gr2 = 1 - sk,
                            sun = Math.max(0, dl),
                            thru = Math.max(0, -dl) * 0.5;
                        return [
                            0.6 * sk + 0.5 * gr2 + 0.52 * sun + 0.5 * thru + 0.1 * hv,
                            0.66 * sk + 0.5 * gr2 + 0.51 * sun + 0.44 * thru + 0.1 * hv,
                            0.8 * sk + 0.48 * gr2 + 0.47 * sun + 0.38 * thru + 0.1 * hv,
                        ];
                    });
                    const SU = 3,
                        SV = 5,
                        cells = [];
                    for (let i = 0; i < NU - 1; i++)
                        for (let j = 0; j < NV - 1; j++) cells.push([i, j, P[id(i, j)].z + P[id(i + 1, j + 1)].z]);
                    cells.sort((a, b) => a[2] - b[2]);
                    const scr = (p) => [p.x, p.y - p.z * 0.08];
                    // Per cell, its little quads are grouped by colour (to steps too fine to see) and each group drawn as one path:
                    // hundreds of draws a frame instead of thousands. Cells still go back to front, so folds overlap rightly.
                    fc.lineWidth = 0.7;
                    const grp = new Map();
                    cells.forEach(([i, j]) => {
                        grp.clear();
                        const c00 = scr(P[id(i, j)]),
                            c10 = scr(P[id(i + 1, j)]),
                            c01 = scr(P[id(i, j + 1)]),
                            c11 = scr(P[id(i + 1, j + 1)]);
                        const l00 = nrm[id(i, j)],
                            l10 = nrm[id(i + 1, j)],
                            l01 = nrm[id(i, j + 1)],
                            l11 = nrm[id(i + 1, j + 1)];
                        const at = (a, b) => [
                            c00[0] * (1 - a) * (1 - b) + c10[0] * a * (1 - b) + c01[0] * (1 - a) * b + c11[0] * a * b,
                            c00[1] * (1 - a) * (1 - b) + c10[1] * a * (1 - b) + c01[1] * (1 - a) * b + c11[1] * a * b,
                        ];
                        for (let a = 0; a < SU; a++)
                            for (let b = 0; b < SV; b++) {
                                const a0 = a / SU,
                                    a1 = (a + 1) / SU,
                                    b0 = b / SV,
                                    b1 = (b + 1) / SV,
                                    am = (a0 + a1) / 2,
                                    bm = (b0 + b1) / 2;
                                const U = (i * SU + a) / ((NU - 1) * SU),
                                    V = (j * SV + b) / ((NV - 1) * SV);
                                const red = (V >= 0.399 && V < 0.599) || (U >= 4 / 63 - 0.001 && U < 7 / 63 - 0.001);
                                const w00 = (1 - am) * (1 - bm),
                                    w10 = am * (1 - bm),
                                    w01 = (1 - am) * bm,
                                    w11 = am * bm,
                                    alb = red ? [0.82, 0.07, 0.15] : [0.98, 0.97, 0.94];
                                const ch = (c) =>
                                    (Math.min(
                                        255,
                                        255 * alb[c] * (l00[c] * w00 + l10[c] * w10 + l01[c] * w01 + l11[c] * w11),
                                    ) >>
                                        1) <<
                                    1;
                                const key = (ch(0) << 16) | (ch(1) << 8) | ch(2);
                                let qs = grp.get(key);
                                if (!qs) grp.set(key, (qs = []));
                                qs.push(at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1));
                            }
                        grp.forEach((qs, key) => {
                            const col = `rgb(${key >> 16},${(key >> 8) & 255},${key & 255})`;
                            fc.fillStyle = col;
                            fc.beginPath();
                            // Each quad grown a third of a pixel out from its middle, so neighbours overlap and no seams show (cheaper than
                            // stroking every edge).
                            for (let q = 0; q < qs.length; q += 4) {
                                const mx = (qs[q][0] + qs[q + 1][0] + qs[q + 2][0] + qs[q + 3][0]) / 4,
                                    my = (qs[q][1] + qs[q + 1][1] + qs[q + 2][1] + qs[q + 3][1]) / 4;
                                for (let v = 0; v < 4; v++) {
                                    const dx = qs[q + v][0] - mx,
                                        dy = qs[q + v][1] - my,
                                        k = 1 + 0.35 / (Math.hypot(dx, dy) || 1);
                                    if (v) fc.lineTo(mx + dx * k, my + dy * k);
                                    else fc.moveTo(mx + dx * k, my + dy * k);
                                }
                                fc.closePath();
                            }
                            fc.fill();
                        });
                    });
                    // A faint edge, and the lacing at the hoist.
                    fc.strokeStyle = 'rgba(140,150,170,0.35)';
                    fc.lineWidth = 0.8;
                    [0, NV - 1].forEach((j) => {
                        fc.beginPath();
                        for (let i = 0; i < NU; i++) {
                            const [x2, y2] = scr(P[id(i, j)]);
                            if (i) fc.lineTo(x2, y2);
                            else fc.moveTo(x2, y2);
                        }
                        fc.stroke();
                    });
                    // The cord from the top corner to the toggle's head, sagging less as the wind pulls, and the short tie at its
                    // foot; then the toggle.
                    const t0 = hoist(-0.07),
                        t1 = hoist(1.04);
                    fc.lineCap = 'round';
                    [
                        [ax, ay, t0],
                        [bx2, by2, t1],
                    ].forEach(([x0, y0, [x1, y1]], k) => {
                        const sag = (5 + 9 * (1 - wk)) * s + 2 * s * Math.sin(t * 2.1 + k);
                        fc.strokeStyle = '#7a6a4c';
                        fc.lineWidth = 1.7 * s;
                        fc.beginPath();
                        fc.moveTo(x0, y0);
                        fc.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1);
                        fc.stroke();
                        fc.strokeStyle = 'rgba(230,215,180,0.5)';
                        fc.lineWidth = 0.6 * s;
                        fc.beginPath();
                        fc.moveTo(x0, y0 - 0.5);
                        fc.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag - 0.5, x1, y1 - 0.5);
                        fc.stroke();
                        fc.fillStyle = '#5a4a32';
                        fc.beginPath();
                        fc.arc(x0, y0, 2.4 * s, 0, Math.PI * 2);
                        fc.fill();
                    });
                    const tg2 = fc.createLinearGradient(t0[0] - 3 * s, 0, t0[0] + 3 * s, 0);
                    tg2.addColorStop(0, '#6a4a28');
                    tg2.addColorStop(0.45, '#b08050');
                    tg2.addColorStop(1, '#5a3a1c');
                    fc.strokeStyle = tg2;
                    fc.lineWidth = 4.2 * s;
                    fc.beginPath();
                    fc.moveTo(t0[0], t0[1]);
                    fc.lineTo(t1[0], t1[1]);
                    fc.stroke();
                }
                // Now and then a strong breeze: it lifts petals off the open roses, on the star and on the bush, and carries
                // them away, tumbling.
                if (pw > 0.05) {
                    const rate = 8 * gustAmt * gustAmt;
                    if (Math.random() < rate * dt) {
                        const open = flowers.filter((f) => f.fl[0] === 'rose' && t > f.born + 1.4 && t < f.dies),
                            tips = stems.filter((st) => st.tip && st.open > 0.6);
                        const src =
                            Math.random() < 0.5 && open.length
                                ? (() => {
                                      const f = pick(open);
                                      return proj(f.k, f.sx, f.sy, 24);
                                  })()
                                : tips.length
                                  ? pick(tips).tip
                                  : null;
                        if (src) {
                            const c = pick(ROSES);
                            petals.push({
                                x: src[0] + rand(-4, 4) * s,
                                y: src[1] + rand(-4, 4) * s,
                                vx: rand(10, 40) * s,
                                vy: -rand(30, 70) * s,
                                rot: rand(0, 6.3),
                                spin: rand(-4, 4),
                                ph: rand(0, 6.3),
                                fl: rand(4, 9),
                                r: rand(5, 7.5) * s,
                                c0: c[1],
                                c1: c[2],
                            });
                        }
                    }
                }
                petals.forEach((p) => {
                    const wnd = (60 + 320 * gustAmt) * s;
                    p.vx += (wnd - p.vx) * Math.min(1, dt * 1.2);
                    p.vy +=
                        (Math.sin(t * 2.3 + p.ph) * 45 * s + (12 - 40 * gustAmt) * s - p.vy) * Math.min(1, dt * 1.5);
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    p.rot += p.spin * dt;
                    p.ph += p.fl * dt;
                    const sq = 0.2 + 0.8 * Math.abs(Math.cos(p.ph));
                    fc.save();
                    fc.translate(p.x, p.y);
                    fc.rotate(p.rot);
                    fc.scale(1, sq);
                    const pgr = fc.createLinearGradient(0, -p.r, 0, p.r);
                    pgr.addColorStop(0, p.c0);
                    pgr.addColorStop(1, p.c1);
                    fc.fillStyle = pgr;
                    fc.beginPath();
                    fc.moveTo(0, p.r);
                    fc.bezierCurveTo(p.r * 1.1, p.r * 0.4, p.r * 0.9, -p.r, 0, -p.r * 0.7);
                    fc.bezierCurveTo(-p.r * 0.9, -p.r, -p.r * 1.1, p.r * 0.4, 0, p.r);
                    fc.fill();
                    fc.restore();
                });
                petals = petals.filter((p) => p.x < w + 30 && p.y < h + 30 && p.y > -40);
            }
            if (look === 'midwinter') {
                // Frost on the glass, as on a window on a cold morning: thick and soft along the edges of every pane and
                // heaviest at the five points, with feathery fronds growing in from the edges. Drawn once in the star's own
                // terms, then laid over the star through its centre piece, like the frosted glass behind it.
                if (!this.frostTex) {
                    const FS = 2,
                        c = document.createElement('canvas');
                    c.width = SW * FS;
                    c.height = SH * FS;
                    const g = c.getContext('2d');
                    g.scale(FS, FS);
                    g.lineCap = 'round';
                    g.lineJoin = 'round';
                    const paths = PIECES.map(([d]) => new Path2D(d)),
                        all = new Path2D();
                    paths.forEach((pp) => all.addPath(pp));
                    paths.forEach((pp) => {
                        g.save();
                        g.clip(pp);
                        [48, 44, 40, 36, 32, 28, 24, 20, 17, 14, 11, 8, 6, 4]
                            .map((lw) => [lw, 0.045])
                            .concat([[2.5, 0.3]])
                            .forEach(([lw, a]) => {
                                g.strokeStyle = `rgba(238,246,255,${a})`;
                                g.lineWidth = lw;
                                g.stroke(pp);
                            });
                        g.restore();
                    });
                    g.save();
                    g.clip(all);
                    for (let q = 0; q < 5; q++) {
                        const an = -Math.PI / 2 + (q * 2 * Math.PI) / 5;
                        let r = 100,
                            tx = 397,
                            ty = 378;
                        for (; r < 500; r += 2) {
                            const x = 397 + Math.cos(an) * r,
                                y = 378 + Math.sin(an) * r,
                                k2 = pieceAt(x, y);
                            if (k2 !== undefined && k2 >= 0) {
                                tx = x;
                                ty = y;
                            }
                        }
                        const rg = g.createRadialGradient(tx, ty, 0, tx, ty, 110);
                        rg.addColorStop(0, 'rgba(240,248,255,0.55)');
                        rg.addColorStop(0.45, 'rgba(240,248,255,0.2)');
                        rg.addColorStop(1, 'rgba(240,248,255,0)');
                        g.fillStyle = rg;
                        g.fillRect(tx - 110, ty - 110, 220, 220);
                    }
                    const br = (x, y, a, len, d) => {
                        const x2 = x + Math.sin(a) * len,
                            y2 = y - Math.cos(a) * len;
                        g.strokeStyle = `rgba(250,253,255,${0.8 - d * 0.14})`;
                        g.lineWidth = Math.max(0.35, 1.2 - d * 0.3);
                        g.beginPath();
                        g.moveTo(x, y);
                        g.quadraticCurveTo(
                            (x + x2) / 2 + Math.cos(a) * len * 0.08,
                            (y + y2) / 2 + Math.sin(a) * len * 0.08,
                            x2,
                            y2,
                        );
                        g.stroke();
                        if (d >= 3 || len < 3) return;
                        for (let q = 1; q <= 4; q++) {
                            const f2 = q / 5,
                                px2 = x + Math.sin(a) * len * f2,
                                py2 = y - Math.cos(a) * len * f2;
                            [-1, 1].forEach((sd) =>
                                br(
                                    px2,
                                    py2,
                                    a + sd * rand(0.6, 1.0),
                                    len * (0.42 - f2 * 0.26) * rand(0.8, 1.15),
                                    d + 1,
                                ),
                            );
                        }
                    };
                    let made = 0;
                    for (let i2 = 0; i2 < 20000 && made < 75; i2++) {
                        const x = rand(10, 784),
                            y = rand(5, 750),
                            k2 = pieceAt(x, y);
                        if (k2 === undefined || k2 < 0) continue;
                        let ox = 0,
                            oy = 0;
                        for (let q = 0; q < 8; q++) {
                            const an = (q * Math.PI) / 4,
                                k3 = pieceAt(x + Math.cos(an) * 5, y + Math.sin(an) * 5);
                            if (k3 !== k2) {
                                ox += Math.cos(an);
                                oy += Math.sin(an);
                            }
                        }
                        if (!ox && !oy) continue;
                        // Pointing in from the edge, a little to one side or the other.
                        const a = Math.atan2(-ox, oy) + rand(-0.45, 0.45);
                        g.save();
                        g.clip(paths[k2]);
                        br(x, y, a, rand(34, 80), 0);
                        g.restore();
                        made++;
                    }
                    g.restore();
                    // Cut into one picture per pane (just its box, clipped to its outline), so each pane carries its own frost
                    // wherever it goes when the star moves.
                    const box = PIECES.map(() => [SW, SH, 0, 0]);
                    for (let y = 0; y < SH; y++)
                        for (let x = 0; x < SW; x++) {
                            const k2 = piece[y * SW + x];
                            if (k2 < 0) continue;
                            const b = box[k2];
                            if (x < b[0]) b[0] = x;
                            if (y < b[1]) b[1] = y;
                            if (x > b[2]) b[2] = x;
                            if (y > b[3]) b[3] = y;
                        }
                    this.frostTex = box.map(([x0, y0, x1, y1], k2) => {
                        x0 = Math.max(0, x0 - 2);
                        y0 = Math.max(0, y0 - 2);
                        x1 = Math.min(SW, x1 + 3);
                        y1 = Math.min(SH, y1 + 3);
                        const pc = document.createElement('canvas');
                        pc.width = Math.ceil((x1 - x0) * FS);
                        pc.height = Math.ceil((y1 - y0) * FS);
                        const pg = pc.getContext('2d');
                        pg.scale(FS, FS);
                        pg.translate(-x0, -y0);
                        pg.clip(paths[k2]);
                        pg.drawImage(c, 0, 0, SW, SH);
                        return { c: pc, x0, y0, bw: x1 - x0, bh: y1 - y0 };
                    });
                }
                // Each pane's frost mapped through that pane: it stays on the glass through every move.
                fc.save();
                fc.globalAlpha = 0.9 * pres;
                this.frostTex.forEach((ft, k2) => {
                    const m = meshes[k2],
                        [ox, oy] = proj(k2, m.cx, m.cy, 24),
                        [ax, ay] = proj(k2, m.cx + 100, m.cy, 24),
                        [bx2, by2] = proj(k2, m.cx, m.cy + 100, 24);
                    const a1 = (ax - ox) / 100,
                        b1 = (ay - oy) / 100,
                        c1 = (bx2 - ox) / 100,
                        d1 = (by2 - oy) / 100;
                    fc.setTransform(
                        dpr * a1,
                        dpr * b1,
                        dpr * c1,
                        dpr * d1,
                        dpr * (ox - a1 * m.cx - c1 * m.cy),
                        dpr * (oy - b1 * m.cx - d1 * m.cy),
                    );
                    fc.drawImage(ft.c, ft.x0, ft.y0, ft.bw, ft.bh);
                });
                fc.restore();
                const haze = fc.createLinearGradient(0, gy - gry * 1.6, 0, gy + gry);
                haze.addColorStop(0, 'rgba(225,235,255,0)');
                haze.addColorStop(0.6, 'rgba(225,235,255,0.2)');
                haze.addColorStop(1, 'rgba(225,235,255,0)');
                fc.save();
                fc.globalAlpha = pres;
                fc.fillStyle = haze;
                fc.fillRect(0, gy - gry * 1.6, w, gry * 2.6);
                fc.restore();
                // The aurora's light, faintly on the snow.
                const au2 = on('aurora');
                if (au2 > 0.01 && this.auCv) {
                    // The aurora's glow on the snow: its soft picture turned over below the far edge of the ground, squashed, faint.
                    const hz = gy - gry;
                    fc.save();
                    fc.beginPath();
                    fc.ellipse(gx, gy, grx, gry, 0, 0, Math.PI * 2);
                    fc.clip();
                    fc.globalAlpha = 0.45 * au2 * pres;
                    fc.translate(0, hz);
                    fc.scale(1, -0.35);
                    fc.translate(0, -H0 * 0.52);
                    fc.drawImage(this.auCv, 0, 0, w, h);
                    fc.restore();
                }
                if (au2 > 0.01) {
                    fc.save();
                    fc.translate(gx, gy);
                    fc.scale(1, gry / grx);
                    const rg = fc.createRadialGradient(0, 0, 0, 0, 0, grx);
                    rg.addColorStop(0, `rgba(90,230,160,${0.05 * au2 * pres})`);
                    rg.addColorStop(1, 'rgba(90,230,160,0)');
                    fc.fillStyle = rg;
                    fc.fillRect(-grx, -grx, grx * 2, grx * 2);
                    fc.restore();
                }
            }
            if (look === 'midsummer') {
                // Now and then a breeze takes the seeds off the clocks and floats them up and away on the warm air; the clocks
                // fill out again slowly afterwards.
                const sw = on('seeds');
                stems.forEach((st) => {
                    if (st.kind !== 'clock') return;
                    if (sw > 0.15 && st.tip && st.open > 0.8 && st.left > 0.12 && Math.random() < sw * 10 * dt) {
                        st.left -= 1 / 46;
                        seeds.push({
                            x: st.tip[0] + rand(-6, 6) * s,
                            y: st.tip[1] - rand(-4, 6) * s,
                            vx: rand(5, 25) * s,
                            vy: -rand(5, 20) * s,
                            ph: rand(0, 6.3),
                            r: rand(0.85, 1.2),
                        });
                    } else if (sw < 0.05) st.left = Math.min(1, st.left + dt / 30);
                });
                seeds.forEach((p) => {
                    p.vx += ((25 + 120 * sw) * s - p.vx) * Math.min(1, dt * 0.8);
                    p.vy += (-(12 + 22 * sw) * s + Math.sin(t * 1.7 + p.ph) * 16 * s - p.vy) * Math.min(1, dt * 0.8);
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    fc.save();
                    fc.translate(p.x, p.y);
                    fc.rotate(0.3 * Math.sin(t * 2 + p.ph) + p.vx / (400 * s));
                    fc.scale(s * 1.6 * p.r, s * 1.6 * p.r);
                    fc.lineWidth = 0.45;
                    fc.strokeStyle = 'rgba(245,238,215,0.85)';
                    fc.beginPath();
                    fc.moveTo(0, 0);
                    fc.lineTo(0, -7);
                    fc.stroke();
                    fc.strokeStyle = 'rgba(255,253,245,0.9)';
                    for (let k2 = 0; k2 < 9; k2++) {
                        const a = -1.3 + (2.6 * k2) / 8;
                        fc.beginPath();
                        fc.moveTo(0, -7);
                        fc.lineTo(Math.sin(a) * 5, -7 - Math.cos(a) * 3.6);
                        fc.stroke();
                    }
                    fc.fillStyle = '#8a6a40';
                    fc.beginPath();
                    fc.ellipse(0, 1.2, 0.7, 1.5, 0, 0, Math.PI * 2);
                    fc.fill();
                    fc.restore();
                });
                seeds = seeds.filter((p) => p.x < w + 30 && p.y > -30);
                // Fireflies over the grass, wandering slowly and blinking, from one glow picture drawn once.
                if (!this.flySp) {
                    const c = document.createElement('canvas'),
                        R = 32;
                    c.width = c.height = R * 2;
                    const g = c.getContext('2d'),
                        gr = g.createRadialGradient(R, R, 0, R, R, R);
                    gr.addColorStop(0, 'rgba(255,255,210,1)');
                    gr.addColorStop(0.15, 'rgba(240,255,140,0.9)');
                    gr.addColorStop(0.45, 'rgba(200,240,90,0.3)');
                    gr.addColorStop(1, 'rgba(180,230,80,0)');
                    g.fillStyle = gr;
                    g.fillRect(0, 0, R * 2, R * 2);
                    this.flySp = c;
                }
                if (!fireflies.length)
                    fireflies = Array.from({ length: 20 }, () => ({
                        x: gx + grx * rand(-0.9, 0.9),
                        y: Y(rand(700, 880)),
                        tx: 0,
                        ty: 0,
                        next: 0,
                        vx: 0,
                        vy: 0,
                        ph: rand(0, 6.3),
                        rate: rand(0.6, 1.1),
                    }));
                fc.save();
                fc.globalCompositeOperation = 'lighter';
                fireflies.forEach((p) => {
                    if (t > p.next) {
                        p.tx = gx + grx * rand(-0.9, 0.9);
                        p.ty = Y(rand(680, 880));
                        p.next = t + rand(3, 6);
                    }
                    p.vx +=
                        (Math.sign(p.tx - p.x) * 10 * s + Math.sin(t * 1.3 + p.ph) * 8 * s - p.vx) *
                        Math.min(1, dt * 0.6);
                    p.vy +=
                        (Math.sign(p.ty - p.y) * 6 * s + Math.cos(t * 1.1 + p.ph) * 6 * s - p.vy) *
                        Math.min(1, dt * 0.6);
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    const b = Math.max(0, Math.sin(t * 1.4 * p.rate + p.ph)) ** 3,
                        R = 19 * s * (0.7 + 0.3 * b);
                    if (b < 0.02) return;
                    fc.globalAlpha = b;
                    fc.drawImage(this.flySp, p.x - R, p.y - R, R * 2, R * 2);
                    fc.drawImage(this.flySp, p.x - R * 0.35, p.y - R * 0.35, R * 0.7, R * 0.7);
                    fc.fillStyle = '#fffbd0';
                    fc.beginPath();
                    fc.arc(p.x, p.y, 1.5 * s + 0.6, 0, Math.PI * 2);
                    fc.fill();
                });
                fc.restore();
            }
            // Grass at the front of the patch goes over whatever stands in it.
            drawBlades(fc, true, t, look === 'autumn' ? gust * 1.2 : 0);

            // ---- Particles.
            if (!this.flakeSp) {
                const c = document.createElement('canvas'),
                    R = 32;
                c.width = c.height = R * 2;
                const g = c.getContext('2d'),
                    gr = g.createRadialGradient(R, R, 0, R, R, R);
                gr.addColorStop(0, 'rgba(255,255,255,1)');
                gr.addColorStop(0.42, 'rgba(255,255,255,0.95)');
                gr.addColorStop(0.62, 'rgba(236,242,250,0.6)');
                gr.addColorStop(0.8, 'rgba(150,170,200,0.16)');
                gr.addColorStop(1, 'rgba(150,170,200,0)');
                g.fillStyle = gr;
                g.fillRect(0, 0, R * 2, R * 2);
                this.flakeSp = c;
            }
            const flakeSp = this.flakeSp,
                softFlake = (x, y, r, a = 1) => {
                    fc.globalAlpha = a;
                    fc.drawImage(flakeSp, x - r * 1.7, y - r * 1.7, r * 3.4, r * 3.4);
                    fc.globalAlpha = 1;
                };
            if (snowy) {
                const calm = look === 'newyear' || look === 'midwinter' ? 45 : 130,
                    target = calm + 430 * blizzard,
                    wind = 300 * blizzard;
                fc.save();
                fc.lineCap = 'round';
                // Driven flakes are batched by size (a few steps), all their shadows then all their cores, not two strokes each.
                const streaks = new Map();
                flakes.forEach((p) => {
                    if (p.landed !== undefined) {
                        // Settled on the ground: it fades into the snow already there.
                        const a = 1 - (t - p.landed) / (p.far ? 0.7 : 1.4);
                        if (a <= 0) {
                            p.dead = true;
                            return;
                        }
                        softFlake(p.x, p.y, p.r * 0.9, a);
                        return;
                    }
                    const vx = p.vx + wind + Math.sin(t * 1.2 + p.ph) * 8,
                        vy = p.vy * (p.extra ? 1 + blizzard * 0.9 : 1);
                    p.x += vx * dt;
                    p.y += vy * dt;
                    if (p.land === undefined) p.land = rand(-0.85, 0.9);
                    if (Math.abs(p.x - gx) < grx * 0.9 && p.y >= groundAt(p.x, p.land)) {
                        p.y = groundAt(p.x, p.land);
                        p.landed = t;
                        return;
                    }
                    if (Math.abs(p.x - gx) >= grx * 0.9 && p.y >= gy + p.land * gry * 0.3) {
                        p.landed = t;
                        p.far = true;
                        return;
                    }
                    if (p.y > h + 10) p.dead = true;
                    // The blizzard's extra flakes melt away as it dies down, so the calm snow stays even.
                    if (p.extra && blizzard < 0.15 && Math.random() < dt * 1.5) p.dead = true;
                    if (p.x > w + 30) p.x -= w + 60;
                    if (blizzard > 0.25) {
                        // Driven snow: a soft streak, a faint cool shadow under a white core.
                        const rk = Math.round(p.r * 4) / 4;
                        let b = streaks.get(rk);
                        if (!b) streaks.set(rk, (b = []));
                        b.push(p.x - vx * 0.035, p.y - vy * 0.035, p.x, p.y);
                    } else softFlake(p.x, p.y, p.r);
                });
                [
                    ['rgba(150,172,200,0.28)', 1.9],
                    ['rgba(255,255,255,0.92)', 1.1],
                ].forEach(([col, k]) => {
                    fc.strokeStyle = col;
                    streaks.forEach((b, rk) => {
                        fc.lineWidth = rk * k;
                        fc.beginPath();
                        for (let i = 0; i < b.length; i += 4) {
                            fc.moveTo(b[i], b[i + 1]);
                            fc.lineTo(b[i + 2], b[i + 3]);
                        }
                        fc.stroke();
                    });
                });
                fc.restore();
                flakes = flakes.filter((p) => !p.dead);
                // Calm flakes are always replaced from the top; the blizzard adds its own extras on top of them.
                let base = flakes.reduce((n, p) => n + (p.extra ? 0 : 1), 0);
                for (; base < calm; base++) flakes.push(flake(false, false));
                while (flakes.length < target) flakes.push({ ...flake(false, Math.random() < 0.6), extra: true });
                if (blizzard > 0) {
                    fc.fillStyle = `rgba(236,243,250,${0.3 * blizzard})`;
                    fc.fillRect(0, 0, w, h);
                }
            }
            if (chunks.length) {
                // Snow shaken off the star: soft clumps that fall, spread and fade away as they go.
                chunks.forEach((c) => {
                    if (c.y0 === undefined) {
                        c.y0 = c.y;
                        c.fall = rand(110, 190);
                    }
                    c.vy += 420 * dt;
                    c.x += c.vx * dt;
                    c.y += c.vy * dt;
                    const f = clamp01((c.y - c.y0) / c.fall),
                        a = 1 - f * f;
                    if (a <= 0.02) {
                        c.dead = true;
                        return;
                    }
                    softFlake(c.x, c.y, c.r * (1 + 0.5 * f), a);
                });
                chunks = chunks.filter((c) => !c.dead && c.y < h + 10);
            }
            if (look === 'autumn') {
                // Leaves fall and catch on the ledges; a gust tears them off and blows more through.
                const target = 12 + 26 * gust,
                    wind = 10 + 540 * gust;
                while (leaves.length < target) leaves.push(leaf(false, gust > 0.2 && Math.random() < 0.7));
                const segs =
                    gust < 0.1
                        ? caps
                              .filter((c) => c.flat > 0.35)
                              .map((c) => [...proj(c.k, c.a[0], c.a[1], 22), ...proj(c.k, c.b[0], c.b[1], 22)])
                        : [];
                leaves.forEach((p) => {
                    if (p.rest > 0) {
                        if (gust < 0.1) p.held = undefined;
                        if (gust > 0.15 && p.ground && p.held === undefined) p.held = Math.random() < 0.65;
                        if (gust > 0.15 && !p.held) {
                            p.rest = 0;
                            p.ground = false;
                            p.vx = wind * rand(0.5, 0.9);
                            p.vy = -rand(30, 90);
                        } else {
                            p.rest -= dt;
                            if (p.rest <= 0) {
                                if (p.ground) p.dead = true;
                                p.vx = rand(30, 60);
                                p.vy = 10;
                                p.sticky = false;
                            }
                        }
                    } else {
                        p.vy = Math.min(p.vy + 14 * dt, 42) + Math.sin(t * 6 + p.ph) * 70 * gust * dt;
                        p.vx += (wind - p.vx) * Math.min(1, dt * (gust > 0.05 ? 2.5 : 0.4));
                        p.x += (p.vx + Math.sin(t * 1.5 + p.ph) * 18) * dt;
                        p.y += p.vy * dt;
                        p.rot += (p.spin + gust * 8) * dt;
                        p.ph += dt * (2.2 + gust * 6);
                        if (p.sticky && gust < 0.1) {
                            for (const [ax, ay, bx2, by2] of segs) {
                                const lo = Math.min(ax, bx2),
                                    hi = Math.max(ax, bx2);
                                if (p.x < lo || p.x > hi) continue;
                                const ey = ay + ((p.x - ax) / (bx2 - ax || 1)) * (by2 - ay);
                                if (p.y > ey - 5 && p.y < ey + 2) {
                                    p.y = ey - p.r * 0.45;
                                    p.rest = rand(14, 26);
                                    p.rot = rand(-0.5, 0.5) + Math.PI / 2;
                                    p.ph = 0;
                                    break;
                                }
                            }
                        }
                        if (gust < 0.1 && Math.abs(p.x - gx) < grx * 0.85) {
                            if (p.land === undefined) p.land = rand(-0.5, 0.8);
                            if (p.y >= groundAt(p.x, p.land)) {
                                p.y = groundAt(p.x, p.land);
                                p.rest = rand(25, 45);
                                p.ground = true;
                                p.rot = rand(-0.6, 0.6) + Math.PI / 2;
                                p.ph = 0;
                            }
                        }
                        if (p.y > h + 30 || p.x > w + 40) p.dead = true;
                    }
                    if (p.ground && p.rest > 0 && p.rest < 1.5) fc.globalAlpha = p.rest / 1.5;
                    leafAt(p);
                    fc.globalAlpha = 1;
                });
                leaves = leaves.filter((p) => !p.dead);
            }
            LOOKS[look].particles?.(world);
            if (look === 'bonfire') {
                for (let i = 0; i < 70 * dt && embers.length < 170; i++)
                    embers.push({
                        x: fireX + rand(-20, 20),
                        y: fireY - rand(40, 120),
                        vx: rand(-25, 25),
                        vy: -rand(80, 210),
                        age: 0,
                        life: rand(1.2, 3.2),
                        r: rand(0.6, 1.5),
                        ph: rand(0, 6.3),
                    });
                fc.save();
                fc.globalCompositeOperation = 'lighter';
                fc.lineCap = 'round';
                embers.forEach((p) => {
                    p.age += dt;
                    p.vy *= 1 - 0.35 * dt;
                    const vx = p.vx + Math.sin(t * 2 + p.ph) * 18;
                    p.x += vx * dt;
                    p.y += p.vy * dt;
                    const a = clamp01(1 - p.age / p.life) * (0.55 + 0.45 * Math.sin(t * 13 + p.ph * 5));
                    fc.strokeStyle = `rgba(255,${(170 + 60 * Math.sin(p.ph)) | 0},70,${a})`;
                    fc.lineWidth = p.r;
                    fc.beginPath();
                    fc.moveTo(p.x, p.y);
                    fc.lineTo(p.x - vx * 0.03, p.y - p.vy * 0.03);
                    fc.stroke();
                });
                fc.restore();
                embers = embers.filter((p) => p.age < p.life);
            }
            if (glyphs.length) {
                // The message: sparks fly into place, hold and twinkle, then drop away.
                const fallAt = ev && ev.name === 'message' ? ev.start + ev.dur - 1.6 : t;
                fc.save();
                fc.globalCompositeOperation = 'lighter';
                // Batched like the sparks: one glow path and one core path per step of brightness.
                const gb = [];
                glyphs.forEach((g) => {
                    const age = t - g.born;
                    if (age < 0) return;
                    const f = easeOut(age / 1.0);
                    const x = g.bx + (g.tx - g.bx) * f;
                    let y = g.by + (g.ty - g.by) * f + Math.sin(Math.PI * clamp01(age / 1.0)) * g.arc;
                    let a = 0.75 + 0.25 * Math.sin(t * 22 + g.ph);
                    if (t > fallAt) {
                        if (g.fallFrom === undefined) g.fallFrom = t;
                        g.vy += 140 * dt;
                        g.fall += g.vy * dt;
                        y += g.fall;
                        a *= clamp01(1 - (t - g.fallFrom) / 1.5);
                    }
                    if (a <= 0) {
                        g.dead = true;
                        return;
                    }
                    const q = Math.round(a * 10);
                    if (q > 0) (gb[q] || (gb[q] = [])).push(x, y);
                });
                gb.forEach((b, q) => {
                    if (!b) return;
                    fc.fillStyle = `rgba(255,190,80,${0.05 * q})`; // (one fill no longer stacks where neighbours overlap)
                    fc.beginPath();
                    for (let i = 0; i < b.length; i += 2) {
                        fc.moveTo(b[i] + 4.2, b[i + 1]);
                        fc.arc(b[i], b[i + 1], 4.2, 0, Math.PI * 2);
                    }
                    fc.fill();
                    fc.fillStyle = `rgba(255,244,200,${q / 10})`;
                    fc.beginPath();
                    for (let i = 0; i < b.length; i += 2) {
                        fc.moveTo(b[i] + 1.6, b[i + 1]);
                        fc.arc(b[i], b[i + 1], 1.6, 0, Math.PI * 2);
                    }
                    fc.fill();
                });
                fc.restore();
                glyphs = glyphs.filter((g) => !g.dead);
            }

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
