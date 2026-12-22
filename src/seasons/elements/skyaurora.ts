// The aurora as the event of a snowy scene (id 'aurora'): over the sky, on the star and on the snow. (How it is drawn: see aurora.ts.
// A scene that has it calls prepareAurora as it begins.)
import type { World } from '../world.ts';
import { auroraReady, drawAurora, endAurora } from './aurora.ts';

// For each engine running it: its own clock.
const clock = new WeakMap<World, number>();

/** Over the sky, and its light on the star: a scene's sky hook. */
export const skyAurora = (world: World) => {
    const { bc, w, h, H0, gy, gry, t, dt, ev, on, scene } = world,
        byDay = !scene.night,
        // (It fades in, brightens and quickens mid-event, and fades out.)
        au = on('aurora');
    auroraReady();
    if (au > 0.01) {
        const fA = ev && ev.name === 'aurora' ? (t - ev.start) / ev.dur : 0.5,
            surge = Math.exp(-(((fA - 0.55) / 0.14) ** 2));
        const at = (clock.get(world) ?? 0) + dt * (1 + 0.5 * surge);
        clock.set(world, at);
        const hz = gy - gry;
        // Its light on the star, from above, and on the drift.
        world.lamp = {
            at: [470, -110],
            reach: 330,
            colour: [0.36, 1, 0.72],
            glass: byDay ? 0.35 : 0.7,
            // (Less by day: on bright glass it would go a strong mint.)
            much: Math.min(1, au * (0.6 + 0.35 * surge)) * (byDay ? 0.5 : 1),
        };
        const cv = drawAurora(w, h, hz, at, au * (0.85 + 0.3 * surge) * (byDay ? 0.9 : 1), world.quality);
        if (cv) {
            bc.save();
            // The sky darkens behind it, to the deep blue of a night sky: between auroras it's dusk, the aurora brings
            // the night (the user liked the deep sky with the aurora, less without).
            const dk = bc.createLinearGradient(0, 0, 0, H0 * 0.8);
            // (By day it only deepens to a clear blue: the deep blue would turn a pale sky a murky grey.)
            const [top, mid, foot] = byDay
                ? ['28,62,122', '52,92,152', '80,120,176']
                : ['5,8,24', '10,14,38', '14,20,46'];
            dk.addColorStop(0, `rgba(${top},${0.62 * au})`);
            dk.addColorStop(0.6, `rgba(${mid},${(byDay ? 0.42 : 0.36) * au})`);
            dk.addColorStop(1, `rgba(${foot},0)`);
            bc.fillStyle = dk;
            bc.fillRect(0, 0, w, H0 * 0.8);
            // (On a pale sky, added light would burn out to white; screened, it keeps its colours.)
            bc.globalCompositeOperation = byDay ? 'screen' : 'lighter';
            bc.imageSmoothingQuality = 'high';
            bc.drawImage(cv, 0, 0, w, hz);
            bc.restore();
        }
    } else endAurora();
};
/** Its light on the snow: a scene's front hook. */
export const auroraOnSnow = (world: World) => {
    const { fc, gx, gy, grx, gry, on, pres } = world,
        au2 = on('aurora');
    if (au2 <= 0.01) return;
    fc.save();
    fc.translate(gx, gy);
    fc.scale(1, gry / grx);
    const rg = fc.createRadialGradient(0, 0, 0, 0, 0, grx);
    rg.addColorStop(0, `rgba(90,230,160,${0.05 * au2 * pres})`);
    rg.addColorStop(1, 'rgba(90,230,160,0)');
    fc.fillStyle = rg;
    fc.fillRect(-grx, -grx, grx * 2, grx * 2);
    fc.restore();
};
