// Remembrance Day: a field of poppies in the mist, under a still grey sky with a little light low behind the star. It is kept
// quiet: petals drift down now and then, and the star only stirs (calm: see types.ts). At eleven o'clock on the day all of it
// falls still for the two minutes' silence.
import { today } from '../../lib/today.ts';
import { fillGlow } from '../elements/backdrop.ts';
import { drawField, drawPetals, plantField } from '../elements/poppies.ts';
import { rand, smooth } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

/** A long bank of cloud: its picture, where it is, how fast it drifts and how much it shows. */
interface Cloud {
    img: HTMLCanvasElement;
    x: number;
    y: number;
    cw: number;
    ch: number;
    v: number;
    a: number;
}
// For each engine running it: its clouds, and the time in the scene (seconds), which stops for the silence.
const state = new WeakMap<World, { clouds: Cloud[]; clock: number }>();

const cloud = ({ w, H0 }: World, i: number, n: number): Cloud => {
    const cw = Math.max(640, w * rand(0.6, 0.95)),
        ch = rand(130, 210),
        img = document.createElement('canvas');
    img.width = cw / 2;
    img.height = ch / 2;
    const g = img.getContext('2d')!;
    g.scale(0.5, 0.5);
    for (let j = 0; j < 14; j++) {
        const r = rand(0.26, 0.42) * ch,
            long = rand(2.4, 4),
            // (Lighter above, greyer below.)
            light = j % 2 === 0,
            x = rand(r * long, cw - r * long),
            y = rand(r, ch - r) * 0.4 + (light ? 0.24 : 0.36) * ch;
        g.save();
        g.translate(x, y);
        g.scale(long, 1);
        const rg = g.createRadialGradient(0, 0, 0, 0, 0, r),
            col = light ? '226,229,232' : '132,143,156';
        rg.addColorStop(0, `rgba(${col},0.42)`);
        rg.addColorStop(0.5, `rgba(${col},0.2)`);
        rg.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = rg;
        g.fillRect(-r, -r, r * 2, r * 2);
        g.restore();
    }
    return {
        img,
        cw,
        ch,
        x: ((i + rand(0, 0.6)) / n) * (w + cw) - cw,
        // (From high up to well down the sky, whatever order they come in.)
        y: H0 * (-0.08 + 0.52 * (((i * 5) % n) / n)),
        v: rand(1.5, 3.5),
        a: rand(0.6, 0.9),
    };
};

/** The second Sunday of November. */
const isRemembranceSunday = (d: Date) =>
    d.getMonth() === 10 && d.getDay() === 0 && d.getDate() >= 8 && d.getDate() <= 14;

const isTheDay = (d: Date) => (d.getMonth() === 10 && d.getDate() === 11) || isRemembranceSunday(d);

/** How long the silence is, from eleven o'clock by the visitor's own clock (seconds). */
const SILENCE = 120;
/** Seconds since eleven o'clock (below 0: before it). */
const sinceEleven = (d: Date) =>
    (d.getHours() - 11) * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000;
/** Whether it is the day, and from so many seconds after eleven to so many. */
const within = (d: Date, from: number, to: number) => isTheDay(d) && sinceEleven(d) >= from && sinceEleven(d) < to;
/** How still all is (0 to 1): the breeze drops just before eleven, and gets up again slowly after the silence. */
const stillness = (d: Date) => {
    if (!within(d, -8, SILENCE + 10)) return 0;
    const s = sinceEleven(d);
    return smooth((s + 8) / 8) * (1 - smooth((s - SILENCE) / 10));
};

export const remembrance: Scene = {
    id: 'remembrance',
    label: 'Remembrance Day',
    kind: 'occasion',
    calm: true,
    tint: ['#7f8b99', 0.5],
    // The light low in the mist, just catching the edges that face it.
    sunlight: { at: [397, 735], reach: 260, colour: '#fff3da', edges: 0.8, warmth: 0.25 },
    // (The field covers it.)
    turf: { base: '#7f8c66', blobs: ['#74815c', '#8a9670'], sway: 0 },
    daySky: [
        [0, '#8f9caa'],
        [0.4, '#b3bcc4'],
        [0.7, '#d3d4d2'],
        [1, '#d9d6cc'],
    ],
    events: [{ id: 'petals', label: 'falling petals', dur: 26 }],
    when: '11th November and Remembrance Sunday',
    alt: "The star, its colours muted, above a misty field of poppies that sway a little under a quiet grey sky, and now and then poppy petals drifting slowly down; at eleven o'clock it all falls still for two minutes",
    shows: isTheDay,
    // (From early enough that whatever is playing is over by eleven, until all moves again.)
    hush: (d) => within(d, -45, SILENCE + 8),

    reset(world) {
        const n = 8;
        state.set(world, { clouds: Array.from({ length: n }, (_, i) => cloud(world, i, n)), clock: 0 });
        plantField(world);
    },
    sun(world) {
        // Light low in the mist, behind the star, coming and going very slowly.
        const { bc, X, gy, w } = world,
            t = state.get(world)?.clock ?? 0,
            x = X(397),
            y = gy - 95,
            r = Math.max(300, w * 0.42),
            a = 0.62 + 0.08 * Math.sin(t * 0.16),
            glow = bc.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, `rgba(255,246,226,${a})`);
        glow.addColorStop(0.45, `rgba(250,238,216,${a * 0.42})`);
        glow.addColorStop(1, 'rgba(248,236,214,0)');
        bc.fillStyle = glow;
        fillGlow(bc, world, x, y, r);
    },
    sky(world) {
        const { bc, w } = world,
            own = state.get(world)!,
            dt = world.dt * (1 - stillness(today()));
        own.clock += dt;
        bc.save();
        own.clouds.forEach((c) => {
            c.x += c.v * dt;
            if (c.x > w) c.x = -c.cw;
            bc.globalAlpha = c.a;
            bc.drawImage(c.img, c.x, c.y, c.cw, c.ch);
        });
        bc.restore();
    },
    afterGround: (world) => drawField(world, state.get(world)!.clock),
    // (None sets off that would still be in the air at eleven.)
    particles: (world) => drawPetals(world, within(today(), -25, SILENCE) ? 0 : world.on('petals')),
};
