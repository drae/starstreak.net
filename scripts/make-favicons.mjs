// Makes the site's favicons from the transparent splatter star.
//
// Usage: node scripts/make-favicons.mjs [source.png, default public/starstreak-splash-white-removed-200x-trans.png]
//
// Writes into public/:
//   favicon.ico           16, 32 and 48 px in one file, for old browsers and anything that asks for /favicon.ico
//   favicon-16x16.png     browser tabs
//   favicon-32x32.png     browser tabs on high-density screens, taskbars
//   apple-touch-icon.png  180 px, iOS home screen: white behind (iOS turns transparency black) and a little margin
//   icon-192.png          Android home screen, from the web manifest
//   icon-512.png          Android splash screen and installs, from the web manifest
//   icon-maskable-512.png Android adaptive icon: white behind, the star inside the middle 80% (the safe zone)
//   site.webmanifest      names the 192, 512 and maskable icons
// The gaps between the star's pieces stay see-through, as in the logo.
// A source bigger than 512 px gives sharper large icons; the default one is 200 px, so those are scaled up.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const sharp = require(
    require.resolve('sharp', { paths: [join(import.meta.dirname, '../node_modules/.pnpm/node_modules')] }),
);

const PUB = join(import.meta.dirname, '../public');
const SRC = process.argv[2] ?? join(PUB, 'starstreak-splash-white-removed-200x-trans.png');
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

// The star square, on transparency, with `pad` of its size left round it on each side.
const icon = async (size, pad = 0, background = CLEAR) => {
    const inner = Math.round(size * (1 - 2 * pad));
    const star = await sharp(SRC)
        .resize(inner, inner, { fit: 'contain', background: CLEAR, kernel: 'lanczos3' })
        .toBuffer();
    return (
        sharp({ create: { width: size, height: size, channels: 4, background } })
            .composite([{ input: star, gravity: 'centre' }])
            // (The bigger ones as palette PNGs: a fraction of the size, no visible change in this flat art.)
            .png({ compressionLevel: 9, palette: size >= 180, effort: 10 })
            .toBuffer()
    );
};

const out = async (name, buf) => {
    await writeFile(join(PUB, name), buf);
    console.log(name, buf.length, 'bytes');
};

await out('favicon-16x16.png', await icon(16));
await out('favicon-32x32.png', await icon(32));
await out('apple-touch-icon.png', await icon(180, 0.06, WHITE));
await out('icon-192.png', await icon(192));
await out('icon-512.png', await icon(512));
await out('icon-maskable-512.png', await icon(512, 0.12, WHITE));

// favicon.ico: an icon directory whose entries are PNGs (read by every current browser and Windows since Vista).
const sizes = [16, 32, 48],
    pngs = await Promise.all(sizes.map((s) => icon(s))),
    head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let at = head.length;
sizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(s, e);
    head.writeUInt8(s, e + 1);
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(pngs[i].length, e + 8);
    head.writeUInt32LE(at, e + 12);
    at += pngs[i].length;
});
await out('favicon.ico', Buffer.concat([head, ...pngs]));

const manifest = {
    name: 'starstreak.net',
    short_name: 'starstreak',
    icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    theme_color: '#ffffff',
    background_color: '#ffffff',
    display: 'browser',
};
await out('site.webmanifest', Buffer.from(JSON.stringify(manifest, null, 4) + '\n'));
