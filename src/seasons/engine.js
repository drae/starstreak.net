// The seasonal star: the relief star in three.js with 2D layers behind and in front, and a scene for the date that
// fades in and out. The scenes are in ./scenes/ (one file each), what they're made of (snow, fireworks, the sleigh…) in
// ./elements/, the star's pieces in ./star/, settings in config.ts.
import {
    WebGLRenderer,
    Scene,
    PerspectiveCamera,
    Group,
    Mesh,
    Shape,
    ExtrudeGeometry,
    BufferGeometry,
    BufferAttribute,
    MeshStandardMaterial,
    SRGBColorSpace,
    DirectionalLight,
    Color,
    Vector2,
    Vector3,
    Quaternion,
    PlaneGeometry,
    CanvasTexture,
    DoubleSide,
    PMREMGenerator,
    HemisphereLight,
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
    Shape,
    ExtrudeGeometry,
    BufferGeometry,
    BufferAttribute,
    MeshStandardMaterial,
    SRGBColorSpace,
    DirectionalLight,
    Color,
    Vector2,
    Vector3,
    Quaternion,
    PlaneGeometry,
    CanvasTexture,
    DoubleSide,
    PMREMGenerator,
    HemisphereLight,
    MeshDepthMaterial,
    RGBADepthPacking,
    RoomEnvironment,
};
import { SPLASH, SPLAT_MAP, SPLAT_DATA, GLASS, GLASS_NIGHT, MOVE_DUR, STAR_RUN, SEQ, RIM } from './config.ts';
import { PIECES, SW, SH, LOOP, LAYERS, LAYER_GAP, WALL_SLICES, SPLASH_AT, blur, edgeRuns } from './star/pieces.ts';
import { SCENES as LOOKS, EVENTS, lookFor } from './scenes/index.ts';
import { drawGrass, drawGround, layGround } from './elements/ground.ts';
import { VSHIFT, TIDE_HEAD, TIDE, RIPFN, NSHIFT } from './shaders.ts';
import { rand, clamp01, smooth, easeInOut, envelope } from '../lib/util.ts';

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
                return tiltV;
            },
            ringAt: (x, y) => ringAt(x, y),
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
        // shade: a colour multiplied into the glass with the night (a scene's nightShade), to sit it in a dark sky.
        const tintPieces = (tint, nightGlass, shade) =>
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
                if (shade && n > 0) {
                    g.globalCompositeOperation = 'multiply';
                    g.globalAlpha = n;
                    g.fillStyle = shade;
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
            dayScene = null,
            shove = 0,
            shoveV = 0;
        // The shudder after a blizzard: when it starts, and how strong it is now.
        let shakeAt = -99,
            shake = 0;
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
            ringAt = () => 0;
        const ripV = new T.Vector3();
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
            tintPieces(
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
                tintPieces(tn ? [tn[0], tn[1] * pres] : null, LOOKS[look].night ? pres : 0, LOOKS[look].nightShade);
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
                if (name === 'relief') relStart = now;
                else move = { name, start: t, dur: MOVES[name] };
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
            world.on = on;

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
            shake = envelope((t - shakeAt) / 1.8, 0.2, 0.45);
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
            // The scene's daytime sky, fading in with it (and out with the next, if that has none).
            const today = LOOKS[look].daySky ? LOOKS[look] : null;
            if (today) dayScene = today;
            day += ((today ? 1 : 0) - day) * Math.min(1, dt * 3);
            if (day > 0.01 && dayScene) {
                bc.save();
                bc.globalAlpha = day;
                const gr = bc.createLinearGradient(0, 0, 0, h);
                dayScene.daySky.forEach(([at, col]) => gr.addColorStop(at, col));
                bc.fillStyle = gr;
                bc.fillRect(0, 0, w, h);
                dayScene.sun?.(world);
                bc.restore();
            }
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

            if (breath > 0.01) {
                // A soft light behind the star, showing through the gaps as the pieces part.
                // (Dimmer at night where the scene asks: its glowAtNight.)
                const [cx, cy] = proj(0, 397, 400, 0),
                    R = 330 * s,
                    gk = breath * (1 - (1 - (LOOKS[look]?.glowAtNight ?? 1)) * night);
                const lg = bc.createRadialGradient(cx, cy, 0, cx, cy, R);
                lg.addColorStop(0, `rgba(255,250,235,${0.75 * gk})`);
                lg.addColorStop(0.6, `rgba(255,245,225,${0.35 * gk})`);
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
            stepProps(t);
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
