// How the star stands, each frame: its rise into relief, the move playing (see moves/), the shudder after a blizzard and the
// push of a gust, and the light on it all.
import { Vector3 } from 'three';
import type { DirectionalLight, Group, HemisphereLight, Scene } from 'three';
import { clamp01, easeInOut, smooth } from '../../lib/util.ts';
import type { Move, Playing, Pose } from './moves/types.ts';
import type { MoveName, Moves } from './moves/index.ts';
import type { Pane } from './panes.ts';
import type { StarUniforms } from './uniforms.ts';

/** The star: its panes, hung on root, in their scene with its three lights, and what its shaders are given. */
interface Star {
    panes: readonly Pane[];
    root: Group;
    scene: Scene;
    hemi: HemisphereLight;
    key: DirectionalLight;
    rim: DirectionalLight;
    U: StarUniforms;
    moves: Moves;
}
/** What moves it now: the time (t, seconds, and ms, since the scene began; dt since the last frame), how far through its rise
 * it is (0 to 1, null when it isn't rising), its move, how much of the scene is showing, how much it is shuddering and how
 * hard a gust blows (each 0 to 1). */
interface Now {
    t: number;
    ms: number;
    dt: number;
    rise: number | null;
    move: { name: MoveName; start: number } | null;
    pres: number;
    shake: number;
    gust: number;
}

const atRest = (): Pose => ({
    raised: 0,
    swell: 0,
    deep: 0,
    breath: 0,
    wave: 0,
    near: 0,
    rock: 0,
    tiltV: 0,
    ringAt: () => 0,
});

// The rise: the flat logo comes up into full relief, swells and leans, and goes back.
const riseTo = (pose: Pose, r: number) => {
    if (r >= 0.08 && r < 0.2) pose.raised = easeInOut((r - 0.08) / 0.12);
    else if (r >= 0.2 && r < 0.8) pose.raised = 1;
    else if (r >= 0.8 && r < 0.93) pose.raised = 1 - easeInOut((r - 0.8) / 0.13);
    if (r > 0.22 && r < 0.38) pose.swell = Math.sin(easeInOut((r - 0.22) / 0.16) * Math.PI);
};

/** Makes the function that sets the star for a frame, and returns how it stands. */
export const makePoser = ({ panes, root, scene, hemi, key, rim, U, moves }: Star) => {
    const all: [string, Move][] = Object.entries(moves),
        low = new Vector3(),
        middle = new Vector3();
    // How far a gust has pushed the star across, and how fast it is going.
    let shove = 0,
        shoveV = 0;
    return ({ t, ms, dt, rise, move, pres, shake, gust }: Now): Pose => {
        const pose = atRest();
        let playing: Move | null = move && moves[move.name],
            m: Playing | null = null;
        if (move && playing) {
            // (Not ready: it stays at its start.)
            if (playing.ready && !playing.ready()) {
                move.start = t;
                playing = null;
            } else {
                const since = t - move.start,
                    u = clamp01(since / playing.dur);
                m = { since, u, s: u * playing.dur, dt, pres };
            }
        }
        if (rise !== null) riseTo(pose, rise);
        if (m) playing?.pose?.(pose, m);
        const { raised, wave } = pose,
            // For the breath and the wave the paint's own glow goes down and a low light from the side comes up, so each slope
            // and face shades.
            side = Math.max(pose.breath, wave);

        hemi.intensity = 0.35 * raised + 0.3 * wave;
        key.intensity = 1.9 * raised + 3 * wave;
        rim.intensity = 0.7 * raised;
        scene.environmentIntensity = 0.35 * raised + 0.1 * wave;
        key.position.set(Math.sin(ms * 0.0005) * 1000, 420 + Math.cos(ms * 0.00035) * 160, 380);
        if (side > 0) key.position.lerp(low.set(-1000, 520, 300), smooth(side * 1.5));
        // (The wave's slopes self-shadow in streaks at that low angle without a little more bias.)
        key.shadow.bias = -0.0004 - 0.0016 * wave;
        key.shadow.normalBias = 1.5 + 2.5 * wave;

        panes.forEach((p, i) => {
            const { mesh, home, out } = p;
            p.mats.forEach((mat) => {
                mat.emissiveIntensity = 1 - Math.max(0.55 * raised, 0.6 * side);
            });
            p.walls.forEach((mat) => {
                mat.visible = raised > 0.01;
                mat.opacity = smooth(raised * 4);
            });
            mesh.scale.z = Math.max(0.03, raised * (1 + pose.swell * 2.5)) * (1 + 1.6 * pose.deep);
            // (Shuddering, the pieces also pull apart a little.)
            mesh.position.set(
                home.x + (out.x * 0.09 + Math.sin(t * 47 + i * 1.7) * 5) * shake,
                home.y + (out.y * 0.09 + Math.cos(t * 53 + i * 2.3) * 4) * shake,
                0,
            );
            mesh.rotation.set(0, 0, Math.sin(t * 41 + i) * 0.035 * shake);
            if (m) playing?.piece?.(p, i);
        });

        // While raised, a slow turn and lean.
        root.rotation.y = raised * Math.sin(ms * 0.00045) * 0.38;
        root.rotation.x = raised * (Math.sin(ms * 0.0003) * 0.18 - 0.08);
        const push =
                70 * gust * (1 + 0.18 * Math.sin(t * 6.1) * Math.sin(t * 2.3)) -
                8 * gust * Math.max(0, Math.sin(t * 3.7)),
            step = Math.min(dt, 0.05);
        shoveV += ((push - shove) * 26 - shoveV * 5.5) * step;
        shove += shoveV * step;
        root.rotation.z = -0.012 * gust - 0.00025 * shoveV + pose.rock;
        root.position.x = shove;
        root.position.y = 0;
        root.position.z = pose.near;
        root.scale.setScalar(1);
        if (m) playing?.turn?.(root, m);
        root.updateMatrixWorld(true);

        U.uTime.value = t;
        U.uWind.value = 0;
        U.uHaze.value = 0;
        all.forEach(([, mv]) => mv.show?.(mv === playing ? m : null));
        // Where the ripple's middle is, now the star is where it will be.
        middle.set(397 - panes[0].cx, panes[0].cy - 400, 0).applyMatrix4(panes[0].mesh.matrixWorld);
        U.uRipC.value.set(middle.x, middle.y);
        U.uRipA.value = wave;
        U.uScaleZ.value = panes[1].mesh.scale.z;
        return pose;
    };
};
