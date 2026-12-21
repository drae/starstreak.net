// Christmas's sleigh, flying past behind the star.
import { rand } from '../../util.ts';
import type { World } from './world.ts';

// A sleigh and four reindeer, in colour (it flies by day), facing +x, about 200 px long at scale 1.
const sleigh = (g: CanvasRenderingContext2D, x: number, y: number, ang: number, sc: number, t: number) => {
    const FUR = '#8a5a34',
        DARK = '#5a3a22',
        ANTLER = '#c9a27a',
        RED = '#c8202c',
        GOLD = '#d6a83a',
        WHITE = '#f6f4ee',
        SKIN = '#f0c6a4';
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.scale(sc, sc);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // The reins.
    g.strokeStyle = DARK;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-4, -14);
    g.lineTo(150, -14);
    g.stroke();
    for (let i = 0; i < 4; i++) {
        const rx = 40 + i * 34,
            ph = t * 13 + i * 0.9,
            a1 = Math.sin(ph) * 0.7,
            a2 = Math.sin(ph + Math.PI) * 0.7;
        // Legs first, behind the body.
        g.strokeStyle = DARK;
        g.lineWidth = 2;
        [
            [rx + 8, a1],
            [rx + 5, a1 * 0.6],
            [rx - 8, a2],
            [rx - 5, a2 * 0.6],
        ].forEach(([lx, a]) => {
            g.beginPath();
            g.moveTo(lx, -9);
            g.lineTo(lx + Math.sin(a) * 10, -9 + Math.cos(a) * 10);
            g.stroke();
        });
        g.fillStyle = FUR;
        g.beginPath();
        g.ellipse(rx, -12, 12, 5.5, -0.08, 0, Math.PI * 2);
        g.fill();
        // A paler belly.
        g.fillStyle = '#b98a5e';
        g.beginPath();
        g.ellipse(rx, -9.5, 8, 2.4, -0.08, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = FUR;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(rx + 8, -14);
        g.lineTo(rx + 15, -22);
        g.stroke();
        g.fillStyle = FUR;
        g.beginPath();
        g.ellipse(rx + 18, -23, 5.5, 2.8, 0.3, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = ANTLER;
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(rx + 14, -25);
        g.lineTo(rx + 11, -33);
        g.moveTo(rx + 12.5, -29);
        g.lineTo(rx + 8, -31);
        g.moveTo(rx + 15.5, -25);
        g.lineTo(rx + 16.5, -34);
        g.moveTo(rx + 16, -30);
        g.lineTo(rx + 20, -33);
        g.stroke();
        // A white tail.
        g.strokeStyle = WHITE;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(rx - 11, -14);
        g.lineTo(rx - 15, -17);
        g.stroke();
        // A red harness strap.
        g.strokeStyle = RED;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(rx + 5, -17);
        g.lineTo(rx + 7, -7.5);
        g.stroke();
    }
    // The lead reindeer's red nose, glowing.
    g.save();
    g.fillStyle = '#e0242f';
    g.shadowColor = 'rgba(255,60,60,0.9)';
    g.shadowBlur = 8;
    g.beginPath();
    g.arc(40 + 3 * 34 + 23, -22, 2.4, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // The runners, in gold.
    g.strokeStyle = GOLD;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-48, 6);
    g.lineTo(2, 6);
    g.quadraticCurveTo(12, 6, 10, -2);
    g.stroke();
    g.beginPath();
    g.moveTo(-36, 0);
    g.lineTo(-36, 6);
    g.moveTo(-10, 0);
    g.lineTo(-10, 6);
    g.stroke();
    // The sack (behind Santa), Santa's red coat with its white trim, his face, beard and hat.
    // The sack: big and brown, its bottom down in the sleigh (hidden by the body, drawn after), drawn in a little at
    // the top by a rope round its wide neck, with a couple of presents poking out of its mouth.
    const SACK = '#7a4a2a',
        ROPE = '#e2c48a';
    g.fillStyle = SACK;
    g.beginPath();
    g.moveTo(-42, -7);
    g.bezierCurveTo(-60, -20, -61, -40, -50, -46);
    g.quadraticCurveTo(-46, -47.5, -45, -49);
    g.lineTo(-25, -49);
    g.quadraticCurveTo(-24, -47, -21, -45);
    g.bezierCurveTo(-16, -37, -17, -18, -22, -7);
    g.closePath();
    g.fill();
    // The presents, behind the mouth.
    g.save();
    g.translate(-40, -57.5);
    g.rotate(-0.2);
    g.fillStyle = GOLD;
    g.fillRect(-6.5, -5.5, 13, 11);
    g.fillStyle = '#c8202c';
    g.fillRect(-1.1, -5.5, 2.2, 11);
    g.fillRect(-6.5, -1.1, 13, 2.2);
    g.beginPath();
    g.ellipse(-3, -7.2, 3.2, 1.8, -0.5, 0, Math.PI * 2);
    g.ellipse(3, -7.2, 3.2, 1.8, 0.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.save();
    g.translate(-29, -56);
    g.rotate(0.22);
    g.fillStyle = '#2f8a4a';
    g.fillRect(-5, -5, 10, 10);
    g.fillStyle = GOLD;
    g.fillRect(-0.9, -5, 1.8, 10);
    g.fillRect(-5, -0.9, 10, 1.8);
    g.restore();
    // The mouth: the sack's top above the rope, flaring out a little, its edge loosely gathered.
    g.fillStyle = SACK;
    g.beginPath();
    g.moveTo(-45, -48.5);
    g.quadraticCurveTo(-50, -52, -50, -54.5);
    g.quadraticCurveTo(-46, -52.5, -43, -54);
    g.quadraticCurveTo(-39, -52, -35, -53.6);
    g.quadraticCurveTo(-31, -52, -27, -53.8);
    g.quadraticCurveTo(-23.5, -52.5, -20.5, -54.2);
    g.quadraticCurveTo(-21, -51.5, -25, -48.5);
    g.closePath();
    g.fill();
    // The rope round the neck, tied in a knot at the front with its ends hanging down.
    g.strokeStyle = ROPE;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(-45.5, -49);
    g.quadraticCurveTo(-35, -47.4, -24.5, -49);
    g.stroke();
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(-33.5, -48);
    g.quadraticCurveTo(-35.5, -44.5, -36, -40.5);
    g.moveTo(-32.5, -48);
    g.quadraticCurveTo(-31, -44.5, -30.5, -41);
    g.stroke();
    g.fillStyle = ROPE;
    g.beginPath();
    g.arc(-33, -48, 1.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = RED;
    g.beginPath();
    g.ellipse(-19, -17, 8, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(60,0,10,0.35)';
    g.lineWidth = 0.9;
    g.stroke();
    g.fillStyle = SKIN;
    g.beginPath();
    g.arc(-16, -29, 4.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = WHITE;
    g.beginPath();
    g.moveTo(-20, -28);
    g.quadraticCurveTo(-18, -20, -13, -22);
    g.quadraticCurveTo(-11.5, -26, -12, -28);
    g.closePath();
    g.fill();
    g.fillStyle = RED;
    g.beginPath();
    g.moveTo(-21.5, -32);
    g.lineTo(-10, -32);
    g.quadraticCurveTo(-10.5, -40, -15, -44);
    g.quadraticCurveTo(-21, -46.5, -26, -42);
    g.quadraticCurveTo(-20.5, -41.5, -18.5, -38.5);
    g.quadraticCurveTo(-20.5, -35, -21.5, -32);
    g.fill();
    g.fillStyle = WHITE;
    g.beginPath();
    g.roundRect(-23, -34.5, 14.5, 4, 2);
    g.fill();
    g.beginPath();
    g.arc(-26.5, -41.5, 2.8, 0, Math.PI * 2);
    g.fill();
    // The arm holding the reins.
    g.strokeStyle = RED;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(-15, -20);
    g.lineTo(-4, -14);
    g.stroke();
    // The sleigh's body in front, red with a gold rim.
    g.fillStyle = RED;
    g.beginPath();
    g.moveTo(-46, -22);
    g.quadraticCurveTo(-50, -2, -36, 0);
    g.lineTo(-2, 0);
    g.quadraticCurveTo(8, -4, 6, -14);
    g.quadraticCurveTo(2, -10, -6, -9);
    g.lineTo(-38, -9);
    g.lineTo(-40, -22);
    g.closePath();
    g.fill();
    g.strokeStyle = GOLD;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(-40, -22);
    g.lineTo(-38, -9);
    g.lineTo(-6, -9);
    g.quadraticCurveTo(2, -10, 6, -14);
    g.stroke();
    g.restore();
};

/** The sleigh on its way, during its event. */
export const drawSleigh = ({ bc, ev, t, w, H0, trail }: World) => {
    if (ev?.name !== 'sleigh') return;
    // An arc across the sky that dips behind the top point and the hat.
    const f = (t - ev.start) / ev.dur,
        sc = 0.9;
    const x = -220 + (w + 440) * f,
        y = H0 * 0.8 - H0 * 0.5 * Math.sin(Math.PI * f);
    const ang = Math.atan2(-H0 * 0.5 * Math.PI * Math.cos(Math.PI * f), w + 440) * 0.85;
    trail.push({
        x: x - Math.cos(ang) * 46 * sc,
        y: y - Math.sin(ang) * 46 * sc,
        vx: rand(-12, 12),
        vy: rand(6, 24),
        age: 0,
        life: rand(0.8, 1.5),
        r: rand(1, 2.4),
    });
    sleigh(bc, x, y, ang, sc, t);
};
