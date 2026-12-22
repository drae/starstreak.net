// The trail: sparks left hanging in the air behind things flying past (the sleigh's), twinkling as they die away.
import { clamp01 } from '../../lib/util.ts';
import type { World } from '../world.ts';

export const drawTrail = ({ bc, dt, trail }: World) => {
    if (!trail.length) return;
    bc.save();
    trail.forEach((p) => {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        bc.globalAlpha = clamp01(1 - p.age / p.life) * (0.6 + 0.4 * Math.sin(p.age * 30));
        bc.fillStyle = p.col || '#e8b020';
        bc.beginPath();
        bc.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        bc.fill();
    });
    bc.restore();
    trail.splice(0, trail.length, ...trail.filter((p) => p.age < p.life));
};
