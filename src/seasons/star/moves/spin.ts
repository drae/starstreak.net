// The spin: the arms slide out from the middle, then step round clockwise one place at a time, each landing on the next
// arm's place with a little click (the middle stays still), until after five steps each is home again, and they slide back
// in. (The star is five-fold symmetric about its middle, so each arm turned a fifth of the way round lies exactly on the next.)
import { Quaternion, Vector3 } from 'three';
import { easeInOut, smooth } from '../../../lib/util.ts';
import type { Move } from './types.ts';

// When the first step starts, how long each takes and how much of that it moves for, and when the last ends (seconds).
const START = 0.5,
    STEP = 0.62,
    MOVING = 0.66,
    END = START + 5 * STEP;
const click = (a: number) => 0.05 * Math.sin(a * 26) * Math.exp(-a * 11);

export const spin = (): Move => {
    const middle = new Vector3(-0.21, -22.17, 0),
        away = new Vector3(),
        axis = new Vector3(0, 0, 1),
        turn = new Quaternion(),
        dur = 4.8;
    let out = 0,
        angle = 0;
    return {
        dur,
        pose(pose, { s }) {
            out = smooth(s / 0.6) * (1 - smooth((s - (dur - 0.95)) / 0.6));
            // Back in, a small bump as they seat.
            const seat = s - (dur - 0.35);
            if (seat > 0) out -= 0.12 * Math.sin(seat * 18) * Math.exp(-seat * 9);
            angle = 0;
            if (s >= END + 0.6) angle = -2 * Math.PI;
            else if (s > START) {
                const k = Math.min(4, Math.floor((s - START) / STEP)),
                    v = (s - START - k * STEP) / STEP;
                let f = easeInOut(Math.min(1, v / MOVING));
                if (v > MOVING) f += click((v - MOVING) * STEP);
                if (s >= END) f = 1 + click(s - END + (1 - MOVING) * STEP);
                angle = ((-2 * Math.PI) / 5) * (k + f);
            }
            pose.unfrost = out;
        },
        piece(p, i) {
            if (i === 0 || (out === 0 && angle === 0)) return;
            // Out along the line from the middle through the arm, then round the middle.
            away.set(p.home.x - middle.x, p.home.y - middle.y, 0).normalize();
            p.mesh.position.addScaledVector(away, 46 * out);
            p.mesh.position.z += 18 * out;
            turn.setFromAxisAngle(axis, angle);
            p.mesh.quaternion.premultiply(turn);
            p.mesh.position.sub(middle).applyQuaternion(turn).add(middle);
        },
    };
};
