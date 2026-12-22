// The sky behind it all: night falling and lifting, and a scene's daytime sky, each fading in with its scene and out with the
// next.
import { rand } from '../../lib/util.ts';
import { NIGHT_SKY } from '../config.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';
import { layBackdrop, paintSky } from './backdrop.ts';

type Sunny = Scene & Required<Pick<Scene, 'daySky'>>;
const sunny = (scene: Scene): scene is Sunny => scene.daySky !== undefined;

// Some of the way from v to 0 or 1. (It settles on exactly in or out: it would only ever get closer.)
const towards = (v: number, to: number, dt: number) => {
    const next = v + (to - v) * Math.min(1, dt * 3);
    return Math.abs(next - to) < 0.002 ? to : next;
};

export const makeSkies = ({ w, h }: World) => {
    const stars = Array.from({ length: 70 }, () => ({
        x: rand(0, w),
        y: rand(0, h * 0.85),
        r: rand(0.4, 1.3),
        ph: rand(0, 6.3),
    }));
    // How much of the night has fallen and of the day has come (0 to 1), and whose day it is (or was, as it fades).
    let night = 0,
        day = 0,
        dayScene: Sunny | null = null;
    return {
        get night() {
            return night;
        },
        /** Draws it over all of the back layer, whatever was there. */
        draw(world: World) {
            const { bc, t, dt, scene } = world;
            night = towards(night, scene.night ? 1 : 0, dt);
            if (sunny(scene)) dayScene = scene;
            day = towards(day, sunny(scene) ? 1 : 0, dt);
            const nightStops = scene.nightSky ?? NIGHT_SKY,
                dayIn = day === 1,
                nightIn = night === 1 && day === 0;
            // A sky fully in is a picture, kept and copied; one fading is painted.
            if (dayIn && dayScene) layBackdrop(world, dayScene, dayScene.daySky);
            else if (nightIn) layBackdrop(world, scene, nightStops);
            else bc.clearRect(0, 0, w, h);
            if (night > 0.01 && !dayIn) {
                bc.save();
                bc.globalAlpha = night;
                if (!nightIn) paintSky(bc, world, nightStops, scene.night ? scene.skyline : undefined);
                bc.fillStyle = '#fff';
                // (Unless the scene draws its own.)
                if (!scene.ownStars)
                    stars.forEach((p) => {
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
                if (!dayIn) paintSky(bc, world, dayScene.daySky, dayScene.skyline);
                dayScene.sun?.(world);
                bc.restore();
            }
            if (!dayIn && !nightIn) scene.stillSky?.(bc, world);
        },
    };
};
