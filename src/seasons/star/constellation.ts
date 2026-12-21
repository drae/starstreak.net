// The constellation, after the star-creatures of fantasy games: the body turns to a deep night sky, clouded and
// thick with stars, carrying on a little past its edge and fraying out, a glinting line between; a bright star flares in the middle and out
// along each arm, and glowing lines run out from the middle through them to the middle of each tip. Everything is
// built once and only drawn while it runs.
import { BufferAttribute, CanvasTexture, ExtrudeGeometry, Group, Mesh, Shape, Vector2 } from 'three';
import { glowGeo, glowMat } from './glow.ts';
import { LAYER_GAP, LAYERS, PIECES, SH, SW, outline } from './pieces.ts';
import type { Pane } from './panes.ts';
import type { Picture } from './picture.ts';
import type { StarUniforms } from './uniforms.ts';

/** Its lights and sky (conG, over the star, and conPane, on each pane), hidden, and what their shaders are given (CU). */
export const makeConstellation = (panes: readonly Pane[], { piece }: Picture, U: StarUniforms) => {
    const CU = {
        uTime: U.uTime,
        uDots: { value: 0 },
        uDraw: { value: 0 },
        uAmp: { value: 0 },
        uBody: { value: 0 },
    };
    const conG = new Group(),
        conPane: Mesh[] = [];
    const ZB = (LAYERS + 0.4) * LAYER_GAP;
    // The sky: clouds of deep blue, violet and teal, a brighter band across it, and three sizes of star (a dust of
    // faint ones, a scatter of middling ones and a few bright ones with spikes), all twinkling.
    const SKYGLSL = `
float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float stars(vec2 p, float sz, float dens, float rad, float sp) {
  vec2 q = p / sz, c = floor(q), f = fract(q) - 0.5;
  float h = hsh(c), h2 = fract(h * 91.7 + 0.31);
  if (h < 1.0 - dens) return 0.0;
  vec2 o = f - (vec2(h2, fract(h * 13.3)) - 0.5) * 0.7;
  float d = length(o), tw = 0.5 + 0.5 * sin(uTime * (1.2 + 3.5 * h2) + h * 40.0);
  float s = smoothstep(rad * (0.5 + h2), 0.0, d);
  s += sp * (exp(-abs(o.x) * 60.0) * exp(-abs(o.y) * 9.0) + exp(-abs(o.y) * 60.0) * exp(-abs(o.x) * 9.0));
  return s * (0.45 + 0.55 * tw);
}
// (A hash without sine for the smooth noise: the sine one's huge multiplier blows up the tiny rounding differences
// between neighbouring cells' corners into visible seams.)
float hn(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hn(i), hn(i + vec2(1.0, 0.0)), f.x), mix(hn(i + vec2(0.0, 1.0)), hn(i + vec2(1.0, 1.0)), f.x), f.y); }
vec4 sky(vec2 p) {
float n1 = sin(p.x * 0.011 + uTime * 0.21) * sin(p.y * 0.009 - uTime * 0.16);
float n2 = sin((p.x + p.y) * 0.023 + uTime * 0.27) * sin((p.x - p.y) * 0.017 - uTime * 0.12);
float n3 = sin(p.x * 0.047 - p.y * 0.031 + uTime * 0.4);
float band = exp(-pow((p.x * 0.6 - p.y * 0.8 + 90.0) / 150.0, 2.0)) * (0.7 + 0.3 * n3);
vec3 col = vec3(0.015, 0.035, 0.15);
col = mix(col, vec3(0.06, 0.24, 0.66), clamp(0.5 + 0.5 * n1, 0.0, 1.0) * 0.8);
col = mix(col, vec3(0.22, 0.10, 0.48), clamp(n2, 0.0, 1.0) * 0.55);
col = mix(col, vec3(0.05, 0.42, 0.62), clamp(-n2, 0.0, 1.0) * 0.35);
col += vec3(0.16, 0.30, 0.55) * band;
float st = stars(p, 6.0, 0.35, 0.16, 0.0) * (0.35 + 0.65 * band) + stars(p + 31.0, 15.0, 0.3, 0.12, 0.0) + stars(p + 77.0, 43.0, 0.45, 0.07, 0.5) * 1.4;
col += vec3(0.8, 0.9, 1.0) * st;
return vec4(col, st);
}
`;
    const bodyMat = glowMat(
        'conbody',
        CU,
        'uniform float uBody;\n' + SKYGLSL,
        'vec4 sk = sky(vG);\ngl_FragColor = vec4(sk.rgb, uBody * clamp(0.82 + sk.a, 0.0, 1.0));',
    );
    bodyMat.depthTest = false;
    // The outer edge, for the fringe and the edge line: the panes' edges with nothing beside them on one side (the cut lines between panes
    // have a pane on both sides), each with its outward normal (in star pixels, y down).
    const outer: number[][] = [];
    const inPane = (x: number, y: number) =>
        x >= 0 && y >= 0 && x < SW && y < SH && piece[Math.floor(y) * SW + Math.floor(x)] >= 0;
    PIECES.forEach(([dd], k) => {
        const m = panes[k],
            pts = outline(dd);
        const shape = new Shape(pts.map(([x, y]) => new Vector2(x - m.cx, m.cy - y)));
        // (A flat extrusion of the piece's outline.)
        const geo = new ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: false, curveSegments: 1 }),
            P = geo.attributes.position,
            ag: number[] = [],
            ai: number[] = [];
        for (let i = 0; i < P.count; i++) {
            ag.push(P.getX(i) + m.cx, m.cy - P.getY(i));
            ai.push(k);
        }
        geo.setAttribute('aG', new BufferAttribute(new Float32Array(ag), 2));
        geo.setAttribute('aI', new BufferAttribute(new Float32Array(ai), 1));
        const body = new Mesh(geo, bodyMat);
        body.position.z = ZB;
        body.renderOrder = 55;
        body.frustumCulled = false;
        body.visible = false;
        m.mesh.add(body);
        conPane.push(body);
        pts.forEach(([x0, y0], i) => {
            const [x1, y1] = pts[(i + 1) % pts.length],
                ln = Math.hypot(x1 - x0, y1 - y0),
                nx = -(y1 - y0) / ln,
                ny = (x1 - x0) / ln,
                mx = (x0 + x1) / 2,
                my = (y0 + y1) / 2;
            [1, -1].forEach((sd) => {
                if (
                    !inPane(mx + nx * sd * 14, my + ny * sd * 14) &&
                    !inPane(mx + nx * sd * 24, my + ny * sd * 24) &&
                    inPane(mx - nx * sd * 6, my - ny * sd * 6)
                )
                    outer.push([x0, y0, x1, y1, nx * sd, ny * sd, ln]);
            });
        });
    });
    // The bright stars: a single one in the middle, and out along each arm's middle line one halfway and one on the
    // middle of its tip's edge. They light in that order (vI: 0, 1, 2), and the lines run out from the middle through them.
    const C = [396.8, 400.2],
        ZC = 40,
        L = (sx: number, sy: number): [number, number] => [sx - 397, 378 - sy],
        P: [x: number, y: number, size: number, when: number][] = [[C[0], C[1], 78, 0]];
    for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5,
            ca = Math.cos(a),
            sa = Math.sin(a);
        let r = 250;
        while (r < 460 && inPane(C[0] + ca * (r + 1), C[1] + sa * (r + 1))) r++;
        P.push([C[0] + ca * 180, C[1] + sa * 180, 50, 1], [C[0] + ca * (r - 3), C[1] + sa * (r - 3), 70, 2]);
    }
    let pos: number[] = [],
        ag: number[] = [],
        ai: number[] = [],
        idx: number[] = [];
    P.forEach(([sx, sy, R, grp]) => {
        const [x, y] = L(sx, sy),
            b = pos.length / 3;
        [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
        ].forEach(([u, v]) => {
            pos.push(x + u * R, y + v * R, ZC);
            ag.push(u, v);
            ai.push(grp);
        });
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    });
    const dots = new Mesh(
        glowGeo(pos, ag, ai, idx),
        glowMat(
            'condots',
            CU,
            'uniform float uDots;\nuniform float uAmp;\n',
            `float r2 = dot(vG, vG);
float k = clamp(uDots - vI, 0.0, 1.0);
float pop = 1.0 + 1.2 * k * (1.0 - k) * 4.0;
float tw = 0.85 + 0.15 * sin(uTime * 3.0 + vL.x * 0.05);
float spike = exp(-abs(vG.x) * 22.0) * exp(-abs(vG.y) * 1.6) + exp(-abs(vG.y) * 22.0) * exp(-abs(vG.x) * 1.6);
float glow = exp(-r2 * 5.0 / pop);
float a = uAmp * k * tw * clamp(glow + spike + exp(-r2 * 50.0), 0.0, 1.0);
gl_FragColor = vec4(mix(vec3(0.12, 0.5, 1.0), vec3(1.0), clamp(exp(-r2 * 22.0) * 1.6 + spike * 0.7, 0.0, 1.0)), a);`,
        ),
    );
    // The lines: from the middle star to each halfway star (vI 0) and on to the tip star (vI 1), glowing white at the
    // core with a wide blue glow, drawn outwards as uDraw goes 0 to 2, with light pulsing out along them.
    pos = [];
    ag = [];
    ai = [];
    idx = [];
    for (let i = 0; i < 5; i++)
        (
            [
                [P[0], P[1 + 2 * i], 0],
                [P[1 + 2 * i], P[2 + 2 * i], 1],
            ] as const
        ).forEach(([p0, p1, seg]) => {
            const [x0, y0] = L(p0[0], p0[1]),
                [x1, y1] = L(p1[0], p1[1]),
                ln = Math.hypot(x1 - x0, y1 - y0),
                HW = 15,
                nx = (-(y1 - y0) / ln) * HW,
                ny = ((x1 - x0) / ln) * HW,
                b = pos.length / 3;
            [
                [x0 + nx, y0 + ny, 0, 1],
                [x0 - nx, y0 - ny, 0, -1],
                [x1 + nx, y1 + ny, 1, 1],
                [x1 - nx, y1 - ny, 1, -1],
            ].forEach(([x, y, u, v]) => {
                pos.push(x, y, ZC - 1);
                ag.push(u, v);
                ai.push(seg);
            });
            idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        });
    const lines = new Mesh(
        glowGeo(pos, ag, ai, idx),
        glowMat(
            'conlines',
            CU,
            'uniform float uDraw;\nuniform float uAmp;\n',
            `float y = abs(vG.y), along = vI + vG.x;
float lit = clamp((uDraw - along) * 10.0, 0.0, 1.0);
float pulse = 0.8 + 0.3 * sin(along * 9.0 - uTime * 4.0);
float core = exp(-y * 9.0), halo = exp(-y * 2.6);
gl_FragColor = vec4(mix(vec3(0.15, 0.5, 1.0), vec3(1.0), clamp(core * 1.3, 0.0, 1.0)), clamp(uAmp * lit * pulse * (core + 0.6 * halo), 0.0, 1.0));`,
        ),
    );
    // The fringe: the night sky carrying on a little past the star's outer edge and fraying out into wisps that
    // drift outwards and curl, a few of its stars in them. One flat sheet over the star, cut by a distance-from-the-
    // star map (made once at half size): nothing inside (the body is there), nor in the narrow gaps between the
    // panes, which stay clear.
    const FM = 80,
        FQ = 2,
        fw = Math.ceil((SW + 2 * FM) / FQ),
        fh = Math.ceil((SH + 2 * FM) / FQ);
    // (Two-pass chamfer distances, in cells, to the cells seed() picks.)
    const chamfer = (seed: (i: number) => boolean) => {
        const D = new Float32Array(fw * fh);
        for (let i = 0; i < fw * fh; i++) D[i] = seed(i) ? 0 : 1e9;
        for (let j = 0; j < fh; j++)
            for (let i = 0; i < fw; i++) {
                let v = D[j * fw + i];
                if (i > 0) v = Math.min(v, D[j * fw + i - 1] + 1);
                if (j > 0) {
                    v = Math.min(v, D[(j - 1) * fw + i] + 1);
                    if (i > 0) v = Math.min(v, D[(j - 1) * fw + i - 1] + 1.414);
                    if (i < fw - 1) v = Math.min(v, D[(j - 1) * fw + i + 1] + 1.414);
                }
                D[j * fw + i] = v;
            }
        for (let j = fh - 1; j >= 0; j--)
            for (let i = fw - 1; i >= 0; i--) {
                let v = D[j * fw + i];
                if (i < fw - 1) v = Math.min(v, D[j * fw + i + 1] + 1);
                if (j < fh - 1) {
                    v = Math.min(v, D[(j + 1) * fw + i] + 1);
                    if (i < fw - 1) v = Math.min(v, D[(j + 1) * fw + i + 1] + 1.414);
                    if (i > 0) v = Math.min(v, D[(j + 1) * fw + i - 1] + 1.414);
                }
                D[j * fw + i] = v;
            }
        return D;
    };
    // Grown by GAP cells and shrunk back (a closing): gaps under about twice that across fill in.
    const GAP = 10,
        dIn = chamfer((i) => inPane((i % fw) * FQ + FQ / 2 - FM, Math.floor(i / fw) * FQ + FQ / 2 - FM));
    // The fringe is measured from the panes themselves; the gaps (filled by the closing but not panes: the cut lines,
    // open where they meet the outside between two arms) are kept clear, and the fringe thins near them.
    const dOut = chamfer((i) => dIn[i] > GAP),
        dist = dIn.slice(),
        dGap = chamfer((i) => dOut[i] > GAP && dIn[i] > 0),
        GM = 40;
    // Softened twice with a 3 x 3 average (but kept at 0 inside), so the chamfer's kinks don't show as steps.
    for (let pass = 0; pass < 2; pass++) {
        const src = dist.slice();
        for (let j = 1; j < fh - 1; j++)
            for (let i = 1; i < fw - 1; i++) {
                if (src[j * fw + i] === 0) continue;
                let t = 0;
                for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) t += src[(j + dj) * fw + i + di];
                dist[j * fw + i] = t / 9;
            }
    }
    const closedAt = (x: number, y: number) => {
        const i = Math.floor((x + FM) / FQ),
            j = Math.floor((y + FM) / FQ);
        return i >= 0 && j >= 0 && i < fw && j < fh && dOut[j * fw + i] > GAP;
    };
    const dc = document.createElement('canvas');
    dc.width = fw;
    dc.height = fh;
    const dg = dc.getContext('2d')!,
        di = dg.createImageData(fw, fh);
    for (let i = 0; i < fw * fh; i++) {
        const v = Math.round(Math.min(255, (dist[i] * FQ * 255) / FM));
        di.data[i * 4] = v;
        di.data[i * 4 + 1] = Math.round(Math.min(255, (dGap[i] * FQ * 255) / GM));
        di.data[i * 4 + 3] = 255;
    }
    dg.putImageData(di, 0, 0);
    const dtex = new CanvasTexture(dc);
    dtex.flipY = false;
    const FU = { ...CU, uDist: { value: dtex } };
    const fx0 = -FM,
        fy0 = -FM,
        fx1 = SW + FM,
        fy1 = SH + FM;
    const fpos: number[] = [],
        fag: number[] = [];
    [
        [fx0, fy0],
        [fx1, fy0],
        [fx0, fy1],
        [fx1, fy1],
    ].forEach(([sx, sy]) => {
        const [x, y] = L(sx, sy);
        fpos.push(x, y, ZB + 2);
        fag.push(sx, sy);
    });
    const fringe = new Mesh(
        glowGeo(fpos, fag, [0, 0, 0, 0], [0, 1, 2, 1, 3, 2]),
        glowMat(
            'confringe',
            FU,
            'uniform float uBody;\nuniform sampler2D uDist;\n' +
                SKYGLSL +
                `vec2 dAt2(vec2 p) { return texture2D(uDist, (p + ${FM}.0) / vec2(${fw * FQ}.0, ${fh * FQ}.0)).rg * vec2(${FM}.0, ${GM}.0); }\n`,
            `vec2 dd = dAt2(vG);
float d = dd.x, dg = dd.y;
if (d < 1.0 || dg < 1.0) discard;
// Out from the middle (smooth everywhere, unlike the coarse map's slope); the wisps' pattern drifts that way and curls.
// (Two copies of the pattern, each sliding out a short way and fading as the other takes over, so the drift never
// runs far enough for small wobbles in the direction to tear it into streaks.)
vec2 nrm = normalize(vG - vec2(396.8, 400.2) + 0.001);
vec2 q = vG * 0.028;
q += 1.3 * vec2(vn(q * 0.8 + vec2(uTime * 0.17, 3.1)), vn(q * 0.8 + vec2(7.7, -uTime * 0.14)));
float f1 = fract(uTime * 0.12), f2 = fract(uTime * 0.12 + 0.5), w1 = 1.0 - abs(2.0 * f1 - 1.0);
vec2 q1 = q - nrm * f1 * 1.4, q2 = q - nrm * f2 * 1.4 + 5.3;
float wisp = w1 * (0.6 * vn(q1) + 0.4 * vn(q1 * 2.3 + 11.0)) + (1.0 - w1) * (0.6 * vn(q2) + 0.4 * vn(q2 * 2.3 + 11.0));
wisp = clamp(0.5 + (wisp - 0.5) * 1.5, 0.0, 1.0);
// Near a gap's mouth: shorter, and clear of it by a margin that follows the wisps, so the opening isn't a neat cut.
float gapK = smoothstep(1.0, 6.0 + 24.0 * wisp, dg);
float reach = (12.0 + 62.0 * wisp) * (0.55 + 0.45 * smoothstep(4.0, 38.0, dg)) * smoothstep(0.0, 0.7, uBody);
float e = d / max(reach, 1.0);
float a = (1.0 - smoothstep(0.15, 1.0, e)) * mix(1.0, smoothstep(0.32, 0.68, wisp), smoothstep(0.05, 0.5, e));
vec4 sk = sky(vG);
a = gapK * max(a * (1.0 - 0.3 * e), sk.a * smoothstep(0.35, 0.65, wisp) * (1.0 - smoothstep(0.8, 1.6, e)));
if (a < 0.004) discard;
// (Bluer as it thins, so it reads as the sky fading out, not grey over a pale page.)
vec3 col = mix(sk.rgb, max(sk.rgb, vec3(0.12, 0.38, 0.95)), (0.35 + 0.6 * smoothstep(0.05, 0.6, e)) * (1.0 - clamp(sk.a, 0.0, 1.0)));
gl_FragColor = vec4(col, uBody * a * clamp(0.82 + sk.a, 0.0, 1.0));`,
        ),
    );
    fringe.material.depthTest = false;
    // The edge line: a thin glinting line round the outer edge, between the star and its fringe; white at the core
    // with a blue glow, glints running round it and now and then a faint sparkle. aG: the angle round the middle (unwrapped along
    // each edge, so it runs on smoothly), and across.
    const epos: number[] = [],
        eag: number[] = [],
        eai: number[] = [],
        eidx: number[] = [],
        EW = 9;
    outer
        .filter(([x0, y0, x1, y1, nx, ny]) => !closedAt((x0 + x1) / 2 + nx * 10, (y0 + y1) / 2 + ny * 10))
        .forEach(([x0, y0, x1, y1, nx, ny]) => {
            const a0 = Math.atan2(y0 - C[1], x0 - C[0]);
            let a1 = Math.atan2(y1 - C[1], x1 - C[0]);
            if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI;
            else if (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
            const b = epos.length / 3;
            [
                [x0, y0, a0],
                [x1, y1, a1],
            ].forEach(([sx, sy, an]) =>
                [1, -1].forEach((v) => {
                    const [x, y] = L(sx + nx * EW * v, sy + ny * EW * v);
                    epos.push(x, y, ZB + 3);
                    eag.push(an, v);
                    eai.push(0);
                }),
            );
            eidx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        });
    const edge = new Mesh(
        glowGeo(epos, eag, eai, eidx),
        glowMat(
            'conedge',
            CU,
            'uniform float uBody;\nfloat hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n',
            `float y = abs(vG.y);
float core = exp(-y * y * 40.0), halo = exp(-y * 3.5);
float sweep = pow(0.5 + 0.5 * sin(vG.x * 3.0 - uTime * 1.4), 18.0) + 0.6 * pow(0.5 + 0.5 * sin(vG.x * 5.0 + uTime * 0.9 + 1.3), 24.0);
float spark = pow(hsh(vec2(floor(vG.x * 40.0), floor(uTime * 2.5))), 60.0);
float k = smoothstep(0.3, 1.0, uBody) * (0.35 + 1.4 * sweep + 0.35 * spark);
gl_FragColor = vec4(mix(vec3(0.3, 0.65, 1.0), vec3(1.0), clamp(core * (0.6 + sweep + spark), 0.0, 1.0)), clamp(k * (core + 0.45 * halo), 0.0, 1.0));`,
        ),
    );
    edge.material.depthTest = false;
    fringe.renderOrder = 54;
    edge.renderOrder = 56;
    lines.renderOrder = 71;
    dots.renderOrder = 72;
    fringe.frustumCulled = edge.frustumCulled = lines.frustumCulled = dots.frustumCulled = false;
    conG.add(fringe, edge, lines, dots);
    conG.visible = false;
    return { CU, conG, conPane };
};
