// Rain on the star: a cloud gathers over it and rains gently; the drops run down the paint and drip off into the grass, and
// flowers open where some of them land.
import { clamp01, easeOut, pick, rand, smooth } from '../../lib/util.ts';
import { SH } from '../star/pieces.ts';
import type { World } from '../world.ts';
import { bloom, bloomAt } from './blooms.ts';

// A cumulus built from puffs: a flat-ish base row, a mound and a tower, with small puffs round the upper rim. They melt into
// one another (a smooth union of spheres), are lit from the upper left with self-shadowing, and go grey underneath. It
// forms base first, then billows up.
const CW = 360,
    CH = 180;
const hash = (x: number, y: number) => {
    let k = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    k = Math.imul(k ^ (k >>> 13), 1274126177);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967295;
};
const vnoise = (x: number, y: number) => {
    const xi = Math.floor(x),
        yi = Math.floor(y),
        xf = x - xi,
        yf = y - yi;
    const u = xf * xf * (3 - 2 * xf),
        v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi),
        b = hash(xi + 1, yi),
        c = hash(xi, yi + 1),
        d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x: number, y: number) => {
    let s = 0,
        a = 0.5,
        f = 1;
    for (let o = 0; o < 4; o++) {
        s += a * vnoise(x * f + o * 31, y * f - o * 17);
        a *= 0.5;
        f *= 2.03;
    }
    return s;
};
const C_BASE = 142;
type Puff = [x: number, y: number, r: number, z: number, delay: number];
const makeCloud = () => {
    // Puffs: [x, y, r, z, delay]. A flat-ish base row, a mound over it, a tower on top, then
    // little sub-cPuffs round the upper rim of each so the top goes cauliflower.
    const cPuffs: Puff[] = [];
    const addPuff = (x: number, y: number, r: number, z: number, dl: number) => cPuffs.push([x, y, r, z, dl]);
    for (let i = 0; i < 8; i++) {
        const x = 62 + i * 34 + rand(-5, 5);
        addPuff(x, C_BASE - 22 + rand(-3, 3), rand(25, 31), rand(0, 8), 0.05 + Math.abs(i - 3.5) * 0.04);
    }
    [
        [120, 104, 38],
        [176, 96, 44],
        [236, 104, 40],
        [286, 116, 30],
        [84, 118, 28],
    ].forEach(([x, y, r], i) => addPuff(x + rand(-4, 4), y + rand(-4, 4), r, 14 + rand(0, 8), 0.2 + i * 0.03));
    [
        [152, 66, 32],
        [196, 58, 36],
        [232, 74, 28],
        [176, 38, 24],
    ].forEach(([x, y, r], i) => addPuff(x + rand(-3, 3), y + rand(-3, 3), r, 26 + rand(0, 6), 0.38 + i * 0.05));
    const cCore = cPuffs.length;
    for (let i = 0; i < cCore; i++) {
        const [x, y, r, z, dl] = cPuffs[i];
        if (y > 118) continue;
        const n = 3;
        for (let j = 0; j < n; j++) {
            const a = -Math.PI / 2 + (j - (n - 1) / 2) * 0.85 + rand(-0.2, 0.2);
            const rr = r * rand(0.36, 0.48);
            addPuff(
                x + Math.cos(a) * (r - rr * 0.55),
                y + Math.sin(a) * (r - rr * 0.55),
                rr,
                z + r * 0.35,
                dl + 0.12 + j * 0.03,
            );
        }
    }
    const cHeight = new Float32Array(CW * CH),
        cCov = new Float32Array(CW * CH);
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = CW;
    cloudCanvas.height = CH;
    const ccx = cloudCanvas.getContext('2d')!;
    const cloudImg = ccx.createImageData(CW, CH);
    const seedX = rand(0, 500),
        seedY = rand(0, 500);
    const cAcc = new Float32Array(CW * CH);
    // The cloud's noise doesn't change as it grows: worked out once, not on every re-shape.
    const cN1 = new Float32Array(CW * CH);
    const cN2 = new Float32Array(CW * CH);
    const cN3 = new Float32Array(CW);
    for (let y = 0; y < CH; y++)
        for (let x = 0; x < CW; x++) {
            cN1[y * CW + x] = fbm(x / 10 + seedX, y / 10 + seedY);
            cN2[y * CW + x] = vnoise(x / 11 + seedY, y / 11 + seedX);
        }
    for (let x = 0; x < CW; x++) cN3[x] = vnoise(x / 26 + seedX, 3.1);
    const shapeCloud = (grow: number) => {
        cAcc.fill(0);
        cCov.fill(0);
        const K = 0.3;
        for (const [px, py, pr, pz, dl] of cPuffs) {
            const k = smooth((grow - dl) / 0.45);
            if (k <= 0) continue;
            const r = pr * (0.62 + 0.38 * k),
                r0 = r * 1.14;
            const x0 = Math.max(0, Math.floor(px - r0)),
                x1 = Math.min(CW - 1, Math.ceil(px + r0));
            const y0 = Math.max(0, Math.floor(py - r0)),
                y1 = Math.min(CH - 1, Math.ceil(py + r0));
            for (let y = y0; y <= y1; y++)
                for (let x = x0; x <= x1; x++) {
                    const i = y * CW + x,
                        dx = x - px,
                        dy = y - py;
                    const rr = r * (0.92 + 0.2 * cN1[i]);
                    const d2 = dx * dx + dy * dy;
                    if (d2 >= rr * rr) continue;
                    // Smooth union of the cPuffs, so lobes melt into each other rather than meeting at a seam.
                    const hz = d2 < r * r ? Math.sqrt(r * r - d2) : 0;
                    cAcc[i] += Math.exp(K * (pz + hz));
                    cCov[i] = Math.max(cCov[i], smooth(((1 - Math.sqrt(d2) / rr) * rr) / (4 + 14 * (1 - k))) * k * k);
                }
        }
        for (let y = 0; y < CH; y++)
            for (let x = 0; x < CW; x++) {
                const i = y * CW + x;
                cHeight[i] = cAcc[i] > 0 ? Math.log(cAcc[i]) / K + 2.2 * cN2[i] : -50;
            }
        const d = cloudImg.data;
        const LIT = [-0.42, -0.7, 0.58];
        for (let y = 0; y < CH; y++)
            for (let x = 0; x < CW; x++) {
                const i = y * CW + x;
                if (cCov[i] <= 0) {
                    d[i * 4 + 3] = 0;
                    continue;
                }
                const hl = cHeight[y * CW + Math.max(0, x - 1)],
                    hr = cHeight[y * CW + Math.min(CW - 1, x + 1)];
                const hu = cHeight[Math.max(0, y - 1) * CW + x],
                    hd = cHeight[Math.min(CH - 1, y + 1) * CW + x];
                const gx = Math.max(-6, Math.min(6, (hr - hl) / 2)),
                    gy = Math.max(-6, Math.min(6, (hd - hu) / 2));
                const ml = Math.hypot(gx, gy, 1);
                let lam = (-gx * LIT[0] - gy * LIT[1] + LIT[2]) / ml;
                lam = clamp01((lam + 0.3) / 1.3);
                let sh = 0;
                for (let s = 1; s <= 16; s++) {
                    const qx = Math.round(x + s * 1.5 * LIT[0]),
                        qy = Math.round(y + s * 1.5 * LIT[1]);
                    if (qx < 0 || qy < 0 || qx >= CW) break;
                    const hq = cHeight[qy * CW + qx],
                        rise = cHeight[i] + s * 1.5 * LIT[2] * 1.4;
                    if (hq > rise) sh = Math.max(sh, clamp01((hq - rise) / 14));
                }
                let l = lam * (1 - 0.5 * sh);
                const under = smooth((y - (C_BASE - 60)) / 70);
                l = clamp01(l * (1 - 0.5 * under) + 0.1);
                const baseCut = smooth((C_BASE + 8 * (cN3[x] - 0.5) - y) / 6);
                // Tops stay a touch off-white and the rim goes grey, so the cloud still reads on a white page.
                const rim = smooth((Math.hypot(gx, gy) - 1.2) / 3);
                l = l * (1 - 0.22 * rim);
                d[i * 4] = 88 + 150 * l;
                d[i * 4 + 1] = 96 + 146 * l;
                d[i * 4 + 2] = 118 + 131 * l;
                d[i * 4 + 3] = 255 * cCov[i] * baseCut * Math.min(1, grow * 2);
            }
        ccx.putImageData(cloudImg, 0, 0);
    };
    let cloudGrow = -1;
    return (g: CanvasRenderingContext2D, x: number, y: number, grow: number, t: number) => {
        if (grow <= 0.01) return;
        if (Math.abs(grow - cloudGrow) > 0.025 || (grow >= 1 && cloudGrow < 1)) {
            shapeCloud(grow);
            cloudGrow = grow;
        }
        const sc = 0.86 + Math.sin(t * 0.6) * 0.008;
        g.drawImage(cloudCanvas, x - (CW / 2) * sc, y - 120 * sc, CW * sc, CH * sc);
    };
};
let cloud: ReturnType<typeof makeCloud> | undefined;

/** A falling drop: it lands at ty, on the paint at (sx, sy) in star pixels, or on the ground (sy null). */
interface Drop {
    x: number;
    y: number;
    ty: number;
    sx: number;
    sy: number | null;
    dead?: boolean;
}
/** A drop running down the paint, or falling off it (to the ground at depth land). */
interface Bead {
    x: number;
    y: number;
    sx: number;
    r: number;
    age: number;
    ph: number;
    dist: number;
    next: number;
    trail: [number, number][];
    vy: number;
    falling?: boolean;
    land?: number;
    dead?: boolean;
}
interface Rain {
    drops: Drop[];
    beads: Bead[];
    /** Droplets left behind on the paint. */
    wake: { x: number; y: number; r: number; age: number; life: number; dead?: boolean }[];
    splashes: { x: number; y: number; age: number; big?: boolean }[];
    /** This shower's drops on the paint so far, and the flowers they opened. */
    hits: number;
    blooms: number;
}

// For each engine running it: its rain.
const state = new WeakMap<World, Rain>();
/** No rain: as a scene begins. */
export const startRain = (world: World) =>
    void state.set(world, { drops: [], beads: [], wake: [], splashes: [], hits: 0, blooms: 0 });
/** As a shower starts. */
export const startShower = (world: World) => {
    const st = state.get(world)!;
    st.hits = st.blooms = 0;
};
/** After a shower: a couple of flowers more, if it opened few. */
export const endShower = (world: World) => {
    if (state.get(world)!.blooms < 2) for (let i = 0; i < 2; i++) bloom(world, world.t + 0.3 + i * 0.5);
};

export const drawRain = (world: World) => {
    const { fc, h, s, dpr, X, Y, starX, starY, t, dt, ev, gx, grx, groundAt, painted, starArt } = world,
        st = state.get(world)!;
    if (ev && ev.name === 'shower') {
        // A cloud gathers over the star, rains gently for a while, then thins away.
        const f = (t - ev.start) / ev.dur;
        const grow = f < 0.25 ? smooth(f / 0.25) : f > 0.78 ? smooth((1 - f) / 0.22) : 1;
        const cx = X(397) + Math.sin(t * 0.4) * 8,
            cy = Y(-48);
        if (f > 0.27 && f < 0.76 && Math.random() < 14 * dt) {
            // Each drop lands on a random bit of paint below it, if there is any.
            const x = cx + rand(-120, 120),
                sx = starX(x),
                rows: number[] = [];
            for (let sy = 0; sy < SH; sy += 3) if (painted(sx, sy)) rows.push(sy);
            const sy = rows.length && Math.random() < 0.9 ? pick(rows) : null;
            st.drops.push({ x, y: cy + 10, ty: sy === null ? groundAt(x, rand(-0.4, 0.6)) : Y(sy), sx, sy });
        }
        fc.strokeStyle = 'rgba(110,155,215,0.7)';
        fc.lineWidth = 1.3;
        fc.lineCap = 'round';
        fc.beginPath();
        st.drops.forEach((d) => {
            d.y += 380 * dt;
            if (d.y >= d.ty) {
                d.dead = true;
                if (d.sy === null) {
                    st.splashes.push({ x: d.x, y: d.ty, age: 0 });
                    return;
                }
                st.beads.push({
                    x: d.x,
                    y: d.ty,
                    sx: d.sx,
                    r: rand(3.5, 6.5),
                    age: 0,
                    ph: rand(0, 6.3),
                    dist: 0,
                    next: rand(6, 14),
                    trail: [],
                    vy: 0,
                });
                st.hits++;
                if (st.hits % 4 === 0 && st.blooms < 5 && bloomAt(world, d.sx, starY(d.ty))) st.blooms++;
                return;
            }
            fc.moveTo(d.x, d.y - 9);
            fc.lineTo(d.x, d.y);
        });
        fc.stroke();
        st.drops = st.drops.filter((d) => !d.dead);
        (cloud ??= makeCloud())(fc, cx, cy, grow, t);
    } else st.drops = [];
    if (st.splashes.length) {
        // A drop hitting the grass: a quick ring and a couple of flicked droplets.
        fc.save();
        st.splashes.forEach((p) => {
            p.age += dt;
            const k = p.age / 0.45,
                r = (p.big ? 3 : 2) + (p.big ? 11 : 7) * easeOut(k);
            fc.strokeStyle = `rgba(190,220,250,${0.85 * (1 - k)})`;
            fc.lineWidth = 1;
            fc.beginPath();
            fc.ellipse(p.x, p.y, r, r * 0.3, 0, 0, Math.PI * 2);
            fc.stroke();
            fc.fillStyle = `rgba(210,232,255,${0.9 * (1 - k)})`;
            [-1, 1].forEach((sd) => {
                fc.beginPath();
                fc.arc(
                    p.x + sd * r * 0.7,
                    p.y - Math.sin(Math.PI * Math.min(1, k * 1.3)) * (p.big ? 8 : 5),
                    1.1,
                    0,
                    Math.PI * 2,
                );
                fc.fill();
            });
        });
        fc.restore();
        st.splashes = st.splashes.filter((p) => p.age < 0.45);
    }
    if (st.beads.length || st.wake.length) {
        // Raindrops on the paint: they run down in fits and starts, shed little droplets behind them,
        // now and then split, shrink as they go, and drip off the bottom of the paint.
        const lens = (x: number, y: number, r: number, a: number) => {
            const ry = r * 1.15,
                sy = starY(y),
                sx = starX(x);
            fc.fillStyle = `rgba(0,30,70,${0.2 * a})`;
            fc.beginPath();
            fc.ellipse(x + 0.6, y + r * 0.35, r, ry, 0, 0, Math.PI * 2);
            fc.fill();
            fc.save();
            fc.globalAlpha = a;
            fc.beginPath();
            fc.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
            fc.clip();
            fc.fillStyle = '#eaf4ff';
            fc.fill();
            const sr = (r * 2.4) / s;
            fc.translate(x, y);
            fc.scale(-1, -1);
            fc.drawImage(starArt, sx - sr, sy - sr, sr * 2, sr * 2, -r, -ry, r * 2, ry * 2);
            fc.setTransform(dpr, 0, 0, dpr, 0, 0);
            const rim = fc.createRadialGradient(x, y, r * 0.35, x, y, ry);
            rim.addColorStop(0, 'rgba(255,255,255,0.1)');
            rim.addColorStop(0.7, 'rgba(0,25,60,0.05)');
            rim.addColorStop(1, 'rgba(0,25,60,0.45)');
            fc.fillStyle = rim;
            fc.fillRect(x - r, y - ry, r * 2, ry * 2);
            fc.fillStyle = 'rgba(255,255,255,0.95)';
            fc.beginPath();
            fc.ellipse(
                x - r * 0.38,
                y - ry * 0.42,
                Math.max(0.6, r * 0.28),
                Math.max(0.4, r * 0.2),
                -0.6,
                0,
                Math.PI * 2,
            );
            fc.fill();
            if (r > 3) {
                fc.fillStyle = 'rgba(255,255,255,0.45)';
                fc.beginPath();
                fc.arc(x + r * 0.35, y + ry * 0.5, r * 0.12, 0, Math.PI * 2);
                fc.fill();
            }
            fc.restore();
        };
        const born: Bead[] = [];
        st.beads.forEach((b) => {
            b.age += dt;
            const sy = starY(b.y);
            if (b.falling) {
                b.vy += 700 * dt;
                b.y += b.vy * dt;
                // Drips land in the grass below.
                if (b.land === undefined) b.land = rand(-0.3, 0.6);
                const gyy = groundAt(b.x, b.land);
                if (b.y >= gyy && Math.abs(b.x - gx) < grx * 0.95) {
                    b.dead = true;
                    st.splashes.push({ x: b.x, y: gyy, age: 0, big: true });
                    return;
                }
                if (b.y > h + 10) b.dead = true;
                fc.fillStyle = 'rgba(200,225,255,0.8)';
                fc.beginPath();
                fc.ellipse(b.x, b.y, b.r * 0.7, b.r * 1.3, 0, 0, Math.PI * 2);
                fc.fill();
                return;
            }
            if (!painted(b.sx, sy + b.r / s + 1)) {
                // Off the bottom of the paint: it drips off.
                if (b.r > 2.5) {
                    b.falling = true;
                    b.vy = 40;
                } else b.dead = true;
                return;
            }
            const v = (8 + b.r * 7) * (0.2 + 0.8 * Math.max(0, Math.sin(b.age * 2.8 + b.ph)));
            b.y += v * dt;
            b.x += Math.sin(b.age * 1.7 + b.ph) * 4 * dt;
            b.dist += v * dt;
            b.trail.push([b.x, b.y]);
            if (b.trail.length > 70) b.trail.shift();
            if (b.dist > b.next) {
                st.wake.push({
                    x: b.x + rand(-1, 1),
                    y: b.y - b.r * 0.9,
                    r: b.r * rand(0.25, 0.45),
                    age: 0,
                    life: rand(2.5, 4.5),
                });
                b.r *= 0.965;
                b.dist = 0;
                b.next = rand(6, 14);
            }
            if (b.r > 4.2 && Math.random() < 0.35 * dt) {
                born.push({
                    x: b.x + rand(-3, 3),
                    y: b.y + 2,
                    sx: b.sx,
                    r: b.r * 0.6,
                    age: 0,
                    ph: rand(0, 6.3),
                    dist: 0,
                    next: rand(6, 14),
                    trail: [],
                    vy: 0,
                });
                b.r *= 0.85;
            }
            if (b.r < 1.8) {
                st.wake.push({ x: b.x, y: b.y, r: b.r, age: 0, life: rand(2, 3.5) });
                b.dead = true;
            }
        });
        st.beads = st.beads.filter((b) => !b.dead).concat(born);
        fc.lineCap = 'round';
        st.beads.forEach((b) => {
            if (b.trail.length > 2) {
                fc.strokeStyle = 'rgba(0,35,80,0.12)';
                fc.lineWidth = b.r * 0.8;
                fc.beginPath();
                b.trail.forEach(([x, y], i) => (i ? fc.lineTo(x, y) : fc.moveTo(x, y)));
                fc.stroke();
                fc.strokeStyle = 'rgba(255,255,255,0.28)';
                fc.lineWidth = 0.8;
                fc.beginPath();
                b.trail.forEach(([x, y], i) => (i ? fc.lineTo(x - b.r * 0.25, y) : fc.moveTo(x - b.r * 0.25, y)));
                fc.stroke();
            }
        });
        st.wake.forEach((d) => {
            d.age += dt;
            const a = clamp01(d.age / 0.1) * clamp01((d.life - d.age) / 0.8);
            if (a <= 0) {
                d.dead = true;
                return;
            }
            lens(d.x, d.y, d.r, a);
        });
        st.wake = st.wake.filter((d) => !d.dead);
        if (st.wake.length > 260) st.wake.splice(0, st.wake.length - 260);
        st.beads.forEach((b) => {
            if (!b.falling) lens(b.x, b.y, b.r * clamp01(b.age / 0.12 + 0.4), clamp01(b.age / 0.1));
        });
    }
};
