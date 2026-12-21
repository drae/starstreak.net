// Midsummer.
import { fillGlow } from '../elements/backdrop.ts';
import { drawBlooms, startBlooms } from '../elements/blooms.ts';
import { drawFireflies, resetFireflies } from '../elements/fireflies.ts';
import type { FlowerKind } from '../elements/flowerheads.ts';
import { sizeOf } from '../elements/flowerheads.ts';
import { clearSeeds, drawSeeds } from '../elements/seeds.ts';
import { addStem, clearStems, drawStems, scatter } from '../elements/stems.ts';
import { rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';

export const midsummer: Scene = {
    id: 'midsummer',
    label: 'Midsummer',
    kind: 'occasion',
    turf: {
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
    // Evening: the sky deepening overhead to a dusky blue and glowing gold and peach low down.
    daySky: [
        [0, '#4a6aa4'],
        [0.38, '#9a8fae'],
        [0.62, '#e6a87e'],
        [0.8, '#f6c88a'],
        [1, '#efd6a6'],
    ],
    events: [{ id: 'seeds', label: 'dandelion seeds', dur: 12 }],
    when: 'On the site: 21 June, the longest day',
    alt: 'The star in the low gold light of a midsummer evening, ox-eye daisies opening on it, long grass below with daisies and dandelion clocks, fireflies blinking, and now and then a breeze that lifts the seeds off the clocks and floats them away',
    shows: (d) => d.getMonth() === 5 && d.getDate() === 21,
    // Ox-eye daisies on the star.
    blooms: [['daisy', '#fbfbf6', '#f2c230']],

    reset(world) {
        clearStems(world);
        // Ox-eye daisies and dandelion clocks scattered through the long grass.
        const kinds: FlowerKind[] = ['clock', 'daisy', 'clock', 'daisy', 'clock', 'daisy', 'clock', 'daisy', 'clock'];
        scatter(world, kinds, 34, 0.75).forEach(({ x, y, kind }, i) => {
            addStem(world, {
                at: [x, y],
                kind,
                // (The clocks are out already, full of seeds: only the daisies grow and open.)
                born: kind === 'clock' ? -10 : 1 + i * 0.4 + rand(0, 0.3),
                len: rand(70, 140),
                lean: rand(-0.12, 0.12),
                bend: rand(-1, 1),
                size: sizeOf(kind),
                left: 1,
            });
        });
        clearSeeds(world);
        resetFireflies(world);
        startBlooms(world);
    },
    // Big and low on the right, just above the far edge of the grass, in a wide warm haze.
    sun(world) {
        const { bc, X, Y, s, t } = world;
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
        fillGlow(bc, world, mx, my, R * 9 * br);
        const disc = bc.createRadialGradient(mx, my, 0, mx, my, R);
        disc.addColorStop(0, '#fffbe8');
        disc.addColorStop(0.7, '#ffe9a8');
        disc.addColorStop(0.95, 'rgba(255,214,130,0.95)');
        disc.addColorStop(1, 'rgba(255,214,130,0)');
        bc.fillStyle = disc;
        bc.beginPath();
        bc.arc(mx, my, R, 0, Math.PI * 2);
        bc.fill();
    },
    onStar(world) {
        // (Leaning a little as the breeze that takes the seeds blows through.)
        drawStems(world, 0.3 * world.on('seeds'));
        drawBlooms(world);
    },
    front(world) {
        drawSeeds(world);
        drawFireflies(world);
    },
};
