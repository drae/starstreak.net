// Anzac Day: dawn at Anzac Cove, the hour of the landings and of the services that remember them. On the sand is a granite
// cenotaph, the two countries' hats and a wreath of poppies on its step. Kept quiet (calm: see types.ts): small waves wash in,
// and now and then the light grows a while. (Only a soft glow low in the sky: never rays.)
import { fillGlow } from '../elements/backdrop.ts';
import { drawCove, paintCove } from '../elements/cove.ts';
import { CENOTAPH, memorialShadow, standMemorial } from '../elements/memorial.ts';
import { makePoppies } from '../elements/poppies.ts';
import { rand } from '../../lib/util.ts';
import type { Scene } from '../types.ts';
import type { World } from '../world.ts';

// For each engine running it: its poppies.
const poppies = new WeakMap<World, ReturnType<typeof makePoppies>>();

export const anzac: Scene = {
    id: 'anzac',
    label: 'Anzac Day',
    kind: 'occasion',
    // The glow low over the sea, just catching the edges that face it.
    sunlight: { at: [397, 745], reach: 260, colour: '#ffe2c2', edges: 0.8, warmth: 0.3 },
    calm: true,
    tint: ['#7d86a0', 0.42],
    // That light on the stone: low, warm, from the right, the rest of it in the blue shade of the sky.
    keyFrom: [760, 340, 330],
    dayLight: { sky: '#a9b2d6', ground: '#a88f86', fill: 1.15, key: '#ffc890', strong: 2.1, env: 0.5 },
    casts: true,
    // (Sand, the sea lying over the back of it.)
    turf: { base: '#a3948f', blobs: ['#93858a', '#b0a097'], sway: 0 },
    daySky: [
        [0, '#4d5a7c'],
        [0.3, '#7d819c'],
        [0.58, '#b79ea4'],
        [0.84, '#e6bfa4'],
        [1, '#e3c6b0'],
    ],
    events: [{ id: 'dawn', label: 'first light', dur: 24 }],
    when: 'On the site: 25 April',
    alt: "The star, its colours muted, at dawn over the edge of a quiet sea, where a low granite cenotaph stands on the sand with a large wreath of poppies on its step between an Australian soldier's slouch hat and a New Zealander's lemon squeezer, and small poppies growing round it, and now and then the light growing",
    shows: (d) => d.getMonth() === 3 && d.getDate() === 25,

    props: standMemorial,
    reset(world) {
        const { gx, gy, grx, gry } = world;
        paintCove(world);
        // Poppies in the sand round it, in clumps: a thicker one at its right-hand end.
        poppies.set(
            world,
            makePoppies(
                world,
                (
                    [
                        [-0.3, 7, 0.05, 0.42],
                        [0.27, 11, 0.075, 0.44],
                        [0.46, 4, 0.03, 0.4],
                    ] as const
                ).flatMap(([along, n, wide, down]) =>
                    Array.from(
                        { length: n },
                        (_, i) =>
                            [
                                gx + grx * (CENOTAPH.u + along + wide * Math.sin(i * 2.4) + rand(-0.012, 0.012)),
                                gy + gry * (down + 0.15 * Math.cos(i * 2.4) + rand(-0.03, 0.03)),
                                rand(15, 24),
                            ] as const,
                    ),
                ),
            ),
        );
    },
    sun(world) {
        const { bc, X, w, gy, gry, t } = world,
            on = world.on('dawn'),
            x = X(397),
            y = gy - gry * 0.9,
            r = Math.max(300, w * 0.42) * (1 + 0.12 * on),
            a = 0.62 + 0.26 * on + 0.03 * Math.sin(t * 0.25),
            glow = bc.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, `rgba(255,232,196,${a})`);
        glow.addColorStop(0.4, `rgba(252,212,176,${a * 0.45})`);
        glow.addColorStop(1, 'rgba(246,204,176,0)');
        bc.fillStyle = glow;
        fillGlow(bc, world, x, y, r);
    },
    afterGround(world) {
        drawCove(world, world.on('dawn'));
        memorialShadow(world);
    },
    onStar: (world) => poppies.get(world)!(world.fc, world.t),
};
