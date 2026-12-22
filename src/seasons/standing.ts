// The things standing on the ground, in 3D (see a scene's props): their own scene and light, drawn over the star (or some of
// them before it, behind it). They
// fade in and out with their scene.
import { Color, DirectionalLight, Group, HemisphereLight, Mesh, Scene as Stage, SRGBColorSpace, Vector3 } from 'three';
import type { Camera, Material, Object3D, Texture, WebGLRenderer } from 'three';
import type { Scene, Stand } from './types.ts';
import type { World } from './world.ts';

/** A thing on the ground: where its foot is on the page, its shadow's radius (0: none), and what it does each frame. */
interface Thing {
    sx: number;
    sy: number;
    shadow: number;
    step?(world: World, dt: number): void;
}

const MAPS = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'alphaMap', 'bumpMap'] as const;
type Fading = Material & Partial<Record<(typeof MAPS)[number], Texture | null>>;

// How opaque each material is when its scene is fully in. (Kept from one scene, and one engine, to the next: they share some.)
const full = new WeakMap<Material, number>();

// The light by day; a scene's nightLight (see types.ts) takes it from here.
const SKY = 0xeef4fb,
    GROUND = 0x7088b2,
    KEY = 0xfff4e6,
    ENV = 0.3,
    KEY_FROM = [-900, 520, 700] as const;

/** toStar: a point of the page to star pixels from the star's middle. env: the studio they reflect. */
export const makeStanding = (
    world: World,
    renderer: WebGLRenderer,
    camera: Camera,
    env: Texture,
    toStar: (x: number, y: number) => [number, number],
) => {
    const stage = new Stage(),
        hemi = new HemisphereLight(SKY, GROUND, 0.7),
        key = new DirectionalLight(KEY, 1.7),
        root = new Group(),
        // (Those behind the star.)
        rear = new Group(),
        tinted = new Color(),
        from = new Vector3();
    stage.environment = env;
    stage.environmentIntensity = ENV;
    stage.add(hemi, key, root, rear);
    // (Its shadows, for a scene that casts them.)
    const lit = key.shadow.camera;
    lit.left = lit.bottom = -620;
    lit.right = lit.top = 620;
    lit.near = 10;
    lit.far = 2600;
    key.shadow.mapSize.setScalar(2048);
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 1.4;
    let things: Thing[] = [],
        materials: Fading[] = [],
        compiling = false,
        last = 0;

    const stand: Stand = (obj, x, { depth, y, shadow = 0, lift = 0, zk = 40, behind, step }) => {
        const sx = world.X(x),
            sy = y === undefined ? world.groundAt(sx, depth) : world.Y(y),
            [wx, wy] = toStar(sx, sy);
        obj.position.set(wx, wy + lift, depth * zk);
        (behind ? rear : root).add(obj);
        things.push({ sx, sy, shadow, step });
    };

    // Every material of what stands there now, once.
    const collect = () => {
        const found = new Set<Fading>();
        stage.traverse((o: Object3D) => {
            if (!('material' in o)) return;
            [(o as Mesh).material].flat().forEach((m) => {
                if (!full.has(m)) full.set(m, m.opacity);
                // Transparent from the start: switching it on and off for each fade recompiles the shader, a long stall on
                // weak GPUs at the start and end of every fade.
                if (!m.transparent) {
                    m.transparent = true;
                    m.needsUpdate = true;
                }
                found.add(m);
            });
        });
        return [...found];
    };

    // Compiles the new scene's shaders in the background; the fade waits for them (compiling on the first frame of the fade
    // stalls it).
    const warm = () => {
        // (Hidden things are skipped by compile, so show them for the call.)
        const { visible } = root;
        root.visible = rear.visible = true;
        compiling = true;
        // Upload their textures now too: compiling doesn't, and a first-frame upload stalls the fade just the same.
        materials.forEach((m) =>
            MAPS.forEach((k) => {
                const tx = m[k];
                if (tx) renderer.initTexture(tx);
            }),
        );
        renderer
            .compileAsync(stage, camera)
            .catch(() => {})
            .then(() => {
                compiling = false;
            });
        // And draw it all once, invisibly (at no opacity), shadows included, while the star is alone and still: the
        // shadow shaders and anything else built on a first draw are built now, not on the fade's first frame.
        const were = materials.map((m) => m.opacity);
        materials.forEach((m) => {
            m.opacity = 0;
        });
        if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
        renderer.render(stage, camera);
        materials.forEach((m, i) => {
            m.opacity = were[i];
        });
        root.visible = rear.visible = visible;
    };

    return {
        /** Whether they can be drawn without stalling. */
        get ready() {
            return !compiling;
        },
        get things(): readonly Thing[] {
            return things;
        },
        /** Clears the ground and stands a scene's things on it. */
        build(scene: Scene) {
            root.clear();
            rear.clear();
            things = [];
            key.position.set(...(scene.keyFrom ?? KEY_FROM));
            key.castShadow = !!scene.casts;
            scene.props?.(world, stand);
        },
        /** Readies what was built, to fade in and out without a stall. */
        prepare() {
            materials = collect();
            warm();
        },
        /** Shows this much of them (0 to 1). */
        fade(pres: number) {
            materials.forEach((m) => {
                m.opacity = full.get(m)! * pres;
            });
            root.visible = rear.visible = pres > 0.001;
        },
        /** Before the star: moves and lights them, and draws those behind it onto the back layer, for its glass to frost like the
         * sky. (That layer fades with the scene, so they are drawn at full strength.) */
        drawBehind() {
            const { t, night, scene } = world,
                { nightLight, dayLight } = scene,
                dt = Math.min(0.05, Math.max(0, t - last)),
                lit = 1 - 0.55 * night * (nightLight?.dim ?? 1);
            last = t;
            hemi.intensity = 0.7 * lit * (dayLight?.fill ?? 1);
            key.intensity = 1.9 * lit * (dayLight?.strong ?? 1);
            hemi.color.set(dayLight?.sky ?? SKY);
            hemi.groundColor.set(dayLight?.ground ?? GROUND);
            key.color.set(dayLight?.key ?? KEY);
            stage.environmentIntensity = ENV * (dayLight?.env ?? 1);
            // Lit by the scene's own light at night, they sit in it rather than staying as by day.
            if (nightLight && night > 0) {
                hemi.color.lerp(tinted.set(nightLight.sky), night);
                hemi.groundColor.lerp(tinted.set(nightLight.ground), night);
                key.color.lerp(tinted.set(nightLight.key), night);
                stage.environmentIntensity = ENV * (1 - (1 - nightLight.env) * night);
            }
            // And by whatever else is throwing light about just now: from where that is, in its colour.
            if (scene.lampLit) {
                const { lamp } = world,
                    k = lamp ? lamp.much * scene.lampLit : 0;
                key.position.set(...(scene.keyFrom ?? KEY_FROM));
                if (lamp) {
                    key.position.lerp(from.set(lamp.at[0] - 397, 378 - lamp.at[1], 420), k);
                    key.color.lerp(tinted.setRGB(...lamp.colour, SRGBColorSpace), k);
                }
                key.intensity += 1.7 * k;
            }
            things.forEach((p) => p.step?.(world, dt));
            // (Mostly there is nothing to draw: they are there only for an event.)
            if (!rear.visible || !rear.children.some((o) => o.visible)) return;
            const { bc, w, h } = world,
                were = materials.map((m) => m.opacity);
            materials.forEach((m) => (m.opacity = full.get(m)!));
            root.visible = false;
            renderer.clear();
            renderer.render(stage, camera);
            bc.drawImage(renderer.domElement, 0, 0, w, h);
            root.visible = true;
            materials.forEach((m, i) => (m.opacity = were[i]));
        },
        /** After it: draws the rest. */
        draw() {
            const { visible } = rear;
            rear.visible = false;
            if (world.scene.propsOver) renderer.clearDepth();
            renderer.render(stage, camera);
            rear.visible = visible;
        },
    };
};
