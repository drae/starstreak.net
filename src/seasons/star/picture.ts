// The star's picture, the splash in star coordinates (star pixels): what is paint, and what is on which piece.
import { clamp01, smooth } from '../../lib/util.ts';
import { PIECES, SPLASH_AT, SW, SH, blur } from './pieces.ts';

export type Picture = ReturnType<typeof readPicture>;

/** Reads the splash: its pixels (px), and for each the piece it is on (-1: none), whether it is paint, how much of it its
 * piece covers (0 to 255) and how near its piece's edge it is (rim, 0 to 1). */
export const readPicture = (img: HTMLImageElement) => {
    const c = document.createElement('canvas');
    c.width = SW;
    c.height = SH;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, SPLASH_AT.x, SPLASH_AT.y, SPLASH_AT.size, SPLASH_AT.size);
    const px = g.getImageData(0, 0, SW, SH).data;
    const piece = new Int8Array(SW * SH).fill(-1),
        cover = new Uint8Array(SW * SH);
    PIECES.forEach(([d], k) => {
        g.clearRect(0, 0, SW, SH);
        g.fillStyle = '#fff';
        g.fill(new Path2D(d));
        const m = g.getImageData(0, 0, SW, SH).data;
        for (let i = 0; i < SW * SH; i++)
            if (m[i * 4 + 3] > cover[i]) {
                cover[i] = m[i * 4 + 3];
                piece[i] = k;
            }
    });
    const paint = new Uint8Array(SW * SH);
    for (let i = 0; i < SW * SH; i++) {
        const lum = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
        const p = clamp01((0.93 - lum) / 0.08) * (cover[i] > 127 ? 1 : 0);
        paint[i] = p > 0.5 ? 1 : 0;
    }
    // The glass rim: how near each pixel is to its piece's edge, graded smoothly from the anti-aliased
    // outline (blurred coverage), so the rim has soft edges and no steps on the diagonals.
    const rim = new Float32Array(SW * SH);
    for (let i = 0; i < SW * SH; i++) rim[i] = cover[i] / 255;
    blur(rim, 2);
    blur(rim, 1);
    for (let i = 0; i < SW * SH; i++) rim[i] = smooth((0.93 - rim[i]) / 0.33) * (cover[i] / 255);
    // Whether there is paint at a point, and which piece is there.
    const painted = (x: number, y: number) => {
        x = Math.round(x);
        y = Math.round(y);
        return x >= 0 && y >= 0 && x < SW && y < SH && paint[y * SW + x] === 1;
    };
    const pieceAt = (x: number, y: number): number | undefined => piece[Math.round(y) * SW + Math.round(x)];
    // The topmost paint of the top point (things placed at random keep clear of the top point).
    let topY = 60;
    find: for (let y = 0; y < 300; y++)
        for (let x = 382; x <= 412; x++)
            if (painted(x, y) && painted(x, y + 6)) {
                topY = y;
                break find;
            }
    return { img, px, piece, paint, cover, rim, painted, pieceAt, topY };
};
