// Midwinter: dusk on the shortest day, the sun setting low on the left, the first stars, now and then an aurora or a few
// shooting stars. The star has frost on its glass and snow on its edges.
import { auroraReady, drawAurora, endAurora, prepareAurora } from '../elements/aurora.ts';
import { fillGlow } from '../elements/backdrop.ts';
import { drawFrost } from '../elements/frost.ts';
import { SNOW } from '../elements/ground.ts';
import { figuresAt, skyAt } from '../elements/sky.ts';
import { fallSnow, lieSnow, relaySnow, startSnow } from '../elements/snow.ts';
import { standDrift, standTree } from '../elements/snowprops.ts';
import { rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

// For each engine running it: the aurora's own clock.
const state = new WeakMap<World, { auT: number }>();
const own = (world: World) => {
    let st = state.get(world);
    if (!st) state.set(world, (st = { auT: 0 }));
    return st;
};
// The real sky, as it stands at 52°N on the Greenwich meridian at 17:00 GMT on 21 December (local sidereal time 23.02 h,
// as nautical dusk ends), facing west, the way the sun sets on the left: the Summer Triangle sinking in the west (Altair
// above the sunset, Vega, Deneb high), Hercules low, Polaris off to the right. The view turns so the sun, drawn on the
// left, sits at its true azimuth, and scales so the top of the page is about 80° up (stereographic: shapes stay true).
const SKY = skyAt(52, 23.02),
    FIGURES = figuresAt(52, 23.02),
    SUN_AZ = (235 * Math.PI) / 180,
    TOP_ALT = (80 * Math.PI) / 180;
// The shooting stars of each showing of that event.
const shoots = new WeakMap<object, { f0: number; x: number; y: number; a: number; len: number }[]>();

export const midwinter: Scene = {
    id: 'midwinter',
    label: 'Midwinter',
    kind: 'occasion',
    night: true,
    ownStars: true,
    turf: SNOW,
    events: [
        { id: 'aurora', label: 'aurora', dur: 15 },
        { id: 'shooting', label: 'shooting stars', dur: 9 },
    ],
    when: 'On the site: 21 December, the shortest day, from mid-afternoon (Christmas the rest of the day)',
    alt: 'The star glowing softly at dusk on the shortest day, snow on its edges and drifted on the ground with a little tree and its one bauble, a little snow falling, frost feathering its glass, the low sun setting, the first stars coming out, and now and then an aurora rippling across the sky or a shooting star',
    // The shortest day, from mid-afternoon (Christmas the rest of the day).
    shows: (d) => d.getMonth() === 11 && d.getDate() === 21 && d.getHours() >= 14,
    // Late dusk on the shortest day (after the user's photo, darker): deep blue overhead, blue-violet, then dusky mauve and
    // lavender lower down, where it is snow in shadow; the warm bands of the afterglow are drawn on the horizon itself (in
    // sky below), wherever the page puts it.
    nightSky: [
        [0, '#0c1534'],
        [0.22, '#18234e'],
        [0.42, '#303b74'],
        [0.6, '#544f8c'],
        [0.75, '#76699c'],
        [0.86, '#6c6494'],
        [1, '#4e4c7a'],
    ],
    // The glass dimmed and cooled at night, so the star sits in the dusk rather than shining like day (its frost too: see
    // frost.ts).
    nightShade: '#a2a6d0',
    // The snow in the dusk's cool shadow, still white (the star's own snow too; the user found a stronger lavender too
    // much), and the flakes small, dim and lavender.
    snowShade: '#bfc1d2',
    flakes: { size: 0.72, alpha: 0.6, tint: '#c6c8ec' },
    // The tree and its bauble lit by the dusk: a violet-blue sky above, lavender snow below, the last warm sun from the
    // left, and less of the bright studio reflections.
    // The light behind the star in its events, softer against the dusk.
    glowAtNight: 0.55,
    // (From where the sun is, low on the left.)
    keyFrom: [-900, 190, 260],
    sunlight: { at: [70, 735], reach: 330, colour: '#ffb888', edges: 0.95, warmth: 0.45, glass: 0.9 },
    lampLit: 0.35,
    nightLight: { sky: '#b0b2e0', ground: '#a4a2c4', key: '#ffc196', env: 0.6, dim: 0.25 },

    // The aurora's shader starts compiling as the scene comes in, and finishes in its first few frames (with the scene's own
    // setup), not when the first aurora appears: compiling, then a first draw some drivers finish compiling on, cost about
    // 140 ms on the test machine, enough to freeze the page for a moment.
    reset(world) {
        startSnow(world, { calm: 45 });
        prepareAurora();
    },

    props(_, stand) {
        standDrift(stand);
        standTree(stand);
    },

    stillSky(c, { w, h, X, gy, gry }) {
        // The afterglow, sitting on the horizon: violet fading up into the blue, then pink, coral, and a thin strip of gold
        // along the horizon itself, dying away just below it into the snow.
        const hz = gy - gry,
            ag = c.createLinearGradient(0, hz - 0.36 * h, 0, hz + 0.1 * h),
            at = (y: number) => (y - (hz - 0.36 * h)) / (0.46 * h);
        ag.addColorStop(0, 'rgba(120,90,170,0)');
        ag.addColorStop(at(hz - 0.2 * h), 'rgba(140,96,160,0.16)');
        ag.addColorStop(at(hz - 0.1 * h), 'rgba(196,110,140,0.26)');
        ag.addColorStop(at(hz - 0.035 * h), 'rgba(222,130,110,0.34)');
        ag.addColorStop(at(hz - 0.004 * h), 'rgba(236,166,96,0.4)');
        ag.addColorStop(at(hz + 0.03 * h), 'rgba(200,140,130,0.2)');
        ag.addColorStop(1, 'rgba(160,130,160,0)');
        c.fillStyle = ag;
        c.fillRect(0, hz - 0.36 * h, w, 0.46 * h);
        // Strongest round the sun, spreading out along the horizon: gold, coral, rose, fading to violet.
        const rx = 0.9 * w,
            ry = 0.2 * h;
        c.save();
        c.translate(X(70), hz - 0.01 * h);
        c.scale(1, ry / rx);
        const sg = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        sg.addColorStop(0, 'rgba(255,196,110,0.6)');
        sg.addColorStop(0.1, 'rgba(244,156,100,0.45)');
        sg.addColorStop(0.3, 'rgba(214,118,128,0.26)');
        sg.addColorStop(0.6, 'rgba(150,100,165,0.1)');
        sg.addColorStop(1, 'rgba(120,90,170,0)');
        c.fillStyle = sg;
        c.fillRect(-rx, -rx, rx * 2, rx * 2);
        c.restore();
    },

    sky(world) {
        const { bc, w, h, H0, s, X, gy, gry, t, dt, ev, on, proj } = world;
        // The sun low on the left, half down behind the far edge of the snow, in a wide orange haze; a soft warm light
        // behind the star, so it glows.
        // The stars: each by how bright it is against the sky behind it, so at dusk only the brightest show low in the glow
        // and fainter ones higher up; more come out when the aurora darkens the sky or with the shooting stars.
        const hzY = gy - gry,
            more = 0.9 * on('shooting') + 0.6 * on('aurora'),
            D = hzY / (2 * Math.tan(TOP_ALT / 2)),
            viewAz = SUN_AZ + 2 * Math.atan((w / 2 - X(70)) / (2 * D));
        // Where a point of the sky lands on the page, or null off it (behind us or below the horizon).
        const place = (alt: number, az: number): [number, number] | null => {
            let dA = az - viewAz;
            dA -= Math.round(dA / (2 * Math.PI)) * 2 * Math.PI;
            if (Math.abs(dA) > 1.9 || alt < 0) return null;
            const ca = Math.cos(alt),
                k = (2 * D) / (1 + ca * Math.cos(dA));
            return [w / 2 + k * ca * Math.sin(dA), hzY - k * Math.sin(alt)];
        };
        // How bright the sky is at y, which hides what is faint (0 overhead, rising to 1 in the glow by the horizon).
        const glow = (y: number) => Math.min(1, Math.max(0, y / hzY)) ** 1.5;
        bc.save();
        // The constellations' figures, while the shooting stars are out: faint, thin lines, just enough to make out the
        // shapes, stopping short of each star and fading out towards the glow low down, as the stars do.
        bc.lineWidth = 0.7;
        bc.strokeStyle = '#b4c4f0';
        const figs = on('shooting');
        if (figs > 0.01)
            FIGURES.forEach((f) => {
                let prev = place(f[0].alt, f[0].az);
                for (let j = 1; j < f.length; j++) {
                    const cur = place(f[j].alt, f[j].az);
                    if (prev && cur) {
                        const [x0, y0] = prev,
                            [x1, y1] = cur,
                            len = Math.hypot(x1 - x0, y1 - y0),
                            gap = Math.min(4, len * 0.3) / len,
                            a = 0.13 * figs * Math.min(1, 1.15 - 1.7 * glow(Math.max(y0, y1)) + 0.25 * more);
                        if (a > 0.01 && len < w) {
                            bc.globalAlpha = a;
                            bc.beginPath();
                            bc.moveTo(x0 + (x1 - x0) * gap, y0 + (y1 - y0) * gap);
                            bc.lineTo(x1 - (x1 - x0) * gap, y1 - (y1 - y0) * gap);
                            bc.stroke();
                        }
                    }
                    prev = cur;
                }
            });
        SKY.forEach((st, i) => {
            const p = place(st.alt, st.az);
            if (!p) return;
            const [x, y] = p;
            if (x < -4 || x > w + 4 || y < -4) return;
            const lim = 5 - 4.2 * glow(y) + more,
                a = Math.min(1, (lim - st.mag) / 1.2) * Math.min(1, st.alt * 8);
            if (a <= 0.02) return;
            const tw = 0.82 + 0.18 * Math.sin(t * (1.3 + (i % 7) * 0.4) + i),
                r = Math.max(0.7, 2.1 - 0.35 * st.mag);
            bc.fillStyle = st.col;
            if (st.mag < 1.6) {
                bc.globalAlpha = a * tw * 0.22;
                bc.beginPath();
                bc.arc(x, y, r * 3.4, 0, Math.PI * 2);
                bc.fill();
            }
            bc.globalAlpha = a * tw;
            bc.beginPath();
            bc.arc(x, y, r, 0, Math.PI * 2);
            bc.fill();
        });
        bc.restore();

        const mx = X(70),
            my = gy - gry + 8 * s,
            R = 40 * s;
        const haze = bc.createRadialGradient(mx, my, R * 0.4, mx, my, R * 5);
        haze.addColorStop(0, 'rgba(255,214,190,0.6)');
        haze.addColorStop(0.3, 'rgba(240,180,170,0.2)');
        haze.addColorStop(1, 'rgba(230,170,170,0)');
        bc.fillStyle = haze;
        fillGlow(bc, world, mx, my, R * 5);
        const disc = bc.createRadialGradient(mx, my, 0, mx, my, R);
        disc.addColorStop(0, '#fff8ec');
        disc.addColorStop(0.75, '#ffd8b8');
        disc.addColorStop(1, 'rgba(255,190,160,0)');
        // (The disc is cut off at the horizon, so it is setting behind it, not hanging in front of the snow.)
        bc.save();
        bc.beginPath();
        bc.rect(0, 0, w, gy - gry);
        bc.clip();
        bc.fillStyle = disc;
        bc.beginPath();
        bc.arc(mx, my, R, 0, Math.PI * 2);
        bc.fill();
        bc.restore();
        const [scx, scy] = proj(0, 397, 400, 0),
            SR = 340 * s;
        const halo = bc.createRadialGradient(scx, scy, SR * 0.2, scx, scy, SR);
        halo.addColorStop(0, 'rgba(220,235,255,0.26)');
        halo.addColorStop(1, 'rgba(210,225,255,0)');
        bc.fillStyle = halo;
        fillGlow(bc, world, scx, scy, SR);

        // The aurora (see aurora.ts): it fades in, brightens and quickens mid-event, and fades out.
        const st = own(world),
            au = on('aurora');
        auroraReady();
        if (au > 0.01) {
            const fA = ev && ev.name === 'aurora' ? (t - ev.start) / ev.dur : 0.5,
                surge = Math.exp(-(((fA - 0.55) / 0.14) ** 2));
            st.auT += dt * (1 + 0.5 * surge);
            const hz = gy - gry;
            // Its light on the star, from above, and on the drift.
            world.lamp = {
                at: [470, -110],
                reach: 330,
                colour: [0.36, 1, 0.72],
                glass: 0.7,
                much: Math.min(1, au * (0.6 + 0.35 * surge)),
            };
            const cv = drawAurora(w, h, hz, st.auT, au * (0.85 + 0.3 * surge), world.quality);
            if (cv) {
                bc.save();
                // The sky darkens behind it, to the deep blue of a night sky: between auroras it's dusk, the aurora brings
                // the night (the user liked the deep sky with the aurora, less without).
                const dk = bc.createLinearGradient(0, 0, 0, H0 * 0.8);
                dk.addColorStop(0, `rgba(5,8,24,${0.62 * au})`);
                dk.addColorStop(0.6, `rgba(10,14,38,${0.36 * au})`);
                dk.addColorStop(1, 'rgba(14,20,46,0)');
                bc.fillStyle = dk;
                bc.fillRect(0, 0, w, H0 * 0.8);
                bc.globalCompositeOperation = 'lighter';
                bc.imageSmoothingQuality = 'high';
                bc.drawImage(cv, 0, 0, w, hz);
                bc.restore();
            }
        } else endAurora();

        if (ev && ev.name === 'shooting') {
            // Shooting stars: a few, one after another, streaking down and to the left across the high sky.
            let list = shoots.get(ev);
            if (!list)
                shoots.set(
                    ev,
                    (list = [0.18, 0.42, 0.66].map((f0) => ({
                        f0,
                        x: rand(w * 0.45, w * 0.95),
                        y: rand(H0 * 0.02, H0 * 0.22),
                        a: rand(0.3, 0.5),
                        len: rand(0.9, 1.2),
                    }))),
                );
            const f = (t - ev.start) / ev.dur;
            bc.save();
            bc.globalCompositeOperation = 'lighter';
            bc.lineCap = 'round';
            list.forEach((sh) => {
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
    },

    afterGround({ bc, gx, gy, grx, gry }) {
        // The last of the light on the snow: warm gold-rose on the side towards the sun, the rest left in its cold shadow
        // (a little extra blue away from it).
        bc.save();
        bc.translate(gx, gy);
        bc.scale(1, gry / grx);
        (
            [
                [-0.55, 'rgba(255,186,150,0.38)', 'rgba(250,180,170,0)'],
                [0.45, 'rgba(170,180,240,0.14)', 'rgba(170,180,240,0)'],
            ] as const
        ).forEach(([u, c0, c1]) => {
            const rg = bc.createRadialGradient(grx * u, 0, 0, grx * u, 0, grx * 0.75);
            rg.addColorStop(0, c0);
            rg.addColorStop(1, c1);
            bc.fillStyle = rg;
            // (Filled out to where the gradient ends, ±1.2 of the oval, so its sides fade rather than stop.)
            bc.fillRect(-grx * 1.25, -grx, grx * 2.5, grx * 2);
        });
        bc.restore();
    },

    onStar: lieSnow,

    front(world) {
        const { fc, w, gx, gy, grx, gry, on, pres } = world;
        drawFrost(world);
        relaySnow(world);
        const haze = fc.createLinearGradient(0, gy - gry * 1.6, 0, gy + gry);
        // (A low mist in the dusk's colour, not white, so it doesn't lighten the snow.)
        haze.addColorStop(0, 'rgba(150,146,200,0)');
        haze.addColorStop(0.6, 'rgba(150,146,200,0.14)');
        haze.addColorStop(1, 'rgba(150,146,200,0)');
        fc.save();
        fc.globalAlpha = pres;
        fc.fillStyle = haze;
        fc.fillRect(0, gy - gry * 1.6, w, gry * 2.6);
        fc.restore();

        const au2 = on('aurora');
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
    },

    particles: fallSnow,
};
