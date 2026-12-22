// The star's arms, as several moves handle them: hinged at the middle, and in order round the star.
import { Quaternion, Vector3 } from 'three';
import type { Pane } from '../panes.ts';

const axis = new Vector3(),
    turn = new Quaternion(),
    middle = new Vector3();

/** Swings an arm about a hinge at the middle of the star, like a petal: its outer end comes towards us by angle. */
export const hinge = (panes: readonly Pane[], p: Pane, angle: number) => {
    axis.set(-p.out.y, p.out.x, 0).normalize();
    turn.setFromAxisAngle(axis, -angle);
    p.mesh.quaternion.premultiply(turn);
    middle.set(panes[0].home.x - p.home.x, panes[0].home.y - p.home.y, 0);
    p.mesh.position.add(middle).sub(middle.applyQuaternion(turn));
};

/** The arms' indices, clockwise round the star. */
export const clockwise = (panes: readonly Pane[]) => {
    const angle = (i: number) => Math.atan2(panes[i].out.y, panes[i].out.x);
    return panes
        .map((_, i) => i)
        .filter((i) => i > 0)
        .sort((a, b) => angle(b) - angle(a));
};
