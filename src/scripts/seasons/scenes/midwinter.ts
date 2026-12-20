// Midwinter.
import type { Scene } from './types.ts';

export const midwinter: Scene = {
    id: 'midwinter',
    label: 'Midwinter',
    kind: 'occasion',
    night: true,
    events: [
        { id: 'aurora', label: 'aurora', dur: 15 },
        { id: 'shooting', label: 'shooting stars', dur: 9 },
    ],
    when: 'On the site: 21 December, the shortest day, from mid-afternoon (Christmas the rest of the day)',
    alt: 'The star glowing softly at dusk on the shortest day, snow on its edges and drifted on the ground with a little tree and its one bauble, a little snow falling, frost feathering its glass, the low sun setting, the first stars coming out, and now and then an aurora rippling across the sky or a shooting star',
    // The shortest day, from mid-afternoon (Christmas the rest of the day).
    shows: (d) => d.getMonth() === 11 && d.getDate() === 21 && d.getHours() >= 14,
    // Dusk on the shortest day: deep blue overhead, cold lilac-blue lower down, and a narrow warm rose-peach band only at
    // the very bottom, so the glow sits low and the rest stays cold.
    nightSky: [
        [0, '#101a44'],
        [0.4, '#2c3a74'],
        [0.66, '#5c6496'],
        [0.82, '#9a9ec0'],
        [0.93, '#d8b8bc'],
        [1, '#eed2c8'],
    ],
};
