// The aurora, drawn on the GPU (the user's pick from the aurora mockup, artifact 4ddf031c…, "Layers"): thin layers stacked up
// through the sky, and curtains (folding lines on the ground plane, seen from below) lit where each layer cuts them, so
// they recede towards the horizon. Colour by altitude: nitrogen's faint pink at the hem, oxygen's green, violet higher,
// oxygen's rare red faintly at the top. It all adds up, then rolls off softly, so overlaps glow but never blow out.
// Our own code (most aurora shaders online come from one non-commercial Shadertoy).
//
// It draws into its own small canvas (a fraction of the page's size, stretched: the aurora is soft), which the scene lays
// onto the sky. One canvas for the page, made the first time it is needed.

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
// SP: how far each curtain's band spreads over the step between layers (so the layers never show as lines).
#define SP .6
uniform vec2 R;uniform float T,B,S,H,N,NC,FA,RED;uniform vec3 C0,C1,C2,CT;uniform sampler2D NT;
// Noise, off a table drawn once (TABLE, below): at each whole point, its random number and its three neighbours'.
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 c=texture2D(NT,(i+.5)/256.);
  c.xy=mix(c.xz,c.yw,f.x);return mix(c.x,c.y,f.y);}
// Three octaves of noise, each fading to its mean where it is finer than bl (how far a sample moves from one layer to the
// next): sampled once a layer, finer detail would show as lines.
float fbmL(vec2 p,float bl){float s=0.,a=.5,fr=1.;for(int i=0;i<3;i++){s+=a*mix(.5,vn(p),clamp(1.3-1.6*fr*bl,0.,1.));p=p*2.03+17.1;a*=.5;fr*=2.03;}return s;}
float fb2(vec2 p){return .65*vn(p)+.35*vn(p*2.1+9.3);}
// A curtain on the plane (x across, y away from us) is where F = 0. Across is warped by distance, so the line can double
// back on itself into big folds; the folds travel slowly along it.
float F(vec2 q,float z0,float sd,float t){
  float x=q.x+FA*.9*sin(q.y*.8+t*.12+sd);
  return q.y-(z0+FA*1.6*sin(x*.42+t*.1+sd)+1.2*(fb2(vec2(x*.2+sd,t*.04))-.5));
}
// How much curtain is at q: a thin band (by distance to the line), brighter where a fold runs away from us (seen edge on),
// with rays that follow the folds and bright patches running along it. dq: the step on the plane to the next layer up; the
// band spreads over the distance that step moves across it (keeping its total), and the rays blur by how far it moves along.
float curtain(vec2 q,float z0,float sd,float t,vec2 dq){
  float f0=F(q,z0,sd,t);
  // Too far from the line for any band to reach, however F slopes here (never over 4.6): nothing.
  if(f0*f0>12.*21.2*(.23+SP*dot(dq,dq)))return 0.;
  vec2 g=vec2(F(q+vec2(.06,0.),z0,sd,t)-f0,F(q+vec2(0.,.06),z0,sd,t)-f0)/.06;
  float gl=max(length(g),.2);
  float d=f0/gl;
  float side=abs(g.x)/gl;
  float dd=abs(dot(g,dq))/gl;
  // Far from the line (past where even its widest band reaches): nothing, so skip the noise below.
  if(d*d>12.*(.23+SP*dd*dd))return 0.;
  float w=(.18+.12*fb2(vec2(q.x*.5,sd+t*.06)))*(1.+.6*side);
  float we=sqrt(w*w+SP*dd*dd);
  float u=q.x+q.y*.4,du=abs(dq.x+.4*dq.y);
  float rays=.35+1.3*pow(fbmL(vec2(u*4.5+1.3*fb2(vec2(u*.8,t*.1))+sd,t*.25),4.5*du),1.7);
  float patch=.55+.9*smoothstep(.35,.85,vn(vec2(q.x*.35-t*.6,sd)));
  return (w/we)*exp(-d*d/(we*we))*rays*(1.+1.4*side)*patch;
}
void main(){
  vec2 fc=gl_FragCoord.xy;
  // The canvas's bottom edge is the horizon (the far edge of the snow); S: its pixels for the page's height.
  vec2 uv=vec2(fc.x-.5*R.x,fc.y)/S;
  vec3 acc=vec3(0.);
  vec3 dir=normalize(vec3(uv.x,uv.y,1.));
  for(int i=0;i<48;i++){
    if(float(i)>=N)break;
    float f=(float(i)+.5)/N;
    float t=H*(2.4+f*5.)/dir.y;
    if(t>70.)continue;
    vec2 q=dir.xz*t;
    float dz=H*5./N/dir.y;
    vec2 dq=dir.xz*dz;
    float fade=exp(-t*.075);
    // The hem: a sharp, bright lower edge, fading slowly upward.
    float pr=smoothstep(0.,.025,f)*(1.+1.6*exp(-f*22.))*exp(-f*1.7);
    float m=0.;
    for(int c=0;c<5;c++){
      if(float(c)>=NC)break;
      float k=float(c);
      m+=curtain(q,10.+k*3.8,k*5.3,T*(1.-k*.08),dq)*(1.-k*.13);
    }
    // A lower one to the right, purple.
    float pp=q.x>-1.?curtain(q,8.5,11.7,T*1.1,dq)*smoothstep(-1.,3.,q.x)*smoothstep(0.,.03,f)*exp(-f*3.5):0.;
    vec3 k=mix(C1,C0,smoothstep(.0,.07,f));
    k=mix(C0,k,smoothstep(.5,1.6,m*pr));
    k=mix(k,CT,.8*smoothstep(.4,1.,f));
    k=mix(k,vec3(1.,.22,.3),RED*smoothstep(.6,1.,f));
    acc+=(k*m*pr+C2*pp)*fade;
  }
  acc*=B*14./N*smoothstep(0.,.12,uv.y);
  float L=max(max(acc.r,acc.g),acc.b);
  acc*=(1.-exp(-1.3*L))/max(1.3*L,1e-4)*1.15;
  // Premultiplied, its opacity its brightness: laid over anything, it only adds light.
  gl_FragColor=vec4(acc,min(1.,max(max(acc.r,acc.g),acc.b)));
}`;

// The table the noise is read from: 256 by 256 whole points (it repeats beyond), each with its random number and those of
// the points right, above, and above right of it, so one read gives all four corners of a cell. Working the numbers out
// for every sample was most of the aurora's cost. (Made here, not on the GPU: there, a point's number could round
// differently for each of its neighbours, and the noise jumped between cells, which showed as fine lines by the curtains.)
const noiseTable = () => {
    const fract = (v: number) => v - Math.floor(v),
        xs = Array.from({ length: 256 }, (_, i) => fract((i < 128 ? i : i - 256) * 123.34)),
        ys = Array.from({ length: 256 }, (_, i) => fract((i < 128 ? i : i - 256) * 456.21)),
        out = new Uint8Array(256 * 256 * 4);
    for (let r = 0; r < 256; r++)
        for (let c = 0; c < 256; c++) {
            const x = xs[c],
                y = ys[r],
                d = x * (x + 45.32) + y * (y + 45.32),
                v = Math.round(255 * fract((x + d) * (y + d))),
                // (The points left of and below this one, whose neighbour it is.)
                left = (c + 255) & 255,
                below = ((r + 255) & 255) * 256,
                row = r * 256;
            out[(row + c) * 4] = v;
            out[(row + left) * 4 + 1] = v;
            out[(below + c) * 4 + 2] = v;
            out[(below + left) * 4 + 3] = v;
        }
    return out;
};

// What shows: between the last two pictures of the aurora, K of the way from A to Z.
const BLEND = `precision highp float;
uniform sampler2D A,Z;uniform vec2 R;uniform float K;
void main(){vec2 u=gl_FragCoord.xy/R;gl_FragColor=mix(texture2D(A,u),texture2D(Z,u),K);}`;

// The mockup's settings, as the user chose them (Height 1.15, Folds 2.1, Red tops 0.2, four curtains and the purple one).
const SET = { H: 1.15, FA: 2.1, RED: 0.2, NC: 4 };
const COL = { C0: '#3dff8c', C1: '#ff4fb0', C2: '#c45cff', CT: '#7f62ff' };
// By quality (0 lowest): layers, and the canvas's share of the page's size.
const LAYERS = [24, 36, 48],
    RES = [0.32, 0.45, 0.6],
    // It moves slowly, so each picture of it is drawn an upright slice a frame, over this many frames (a tenth of a second or
    // so), while the one before fades into the last: the same to the eye, for a fraction of the work, evenly spread.
    SLICES = [4, 4, 6];

const rgb = (h: string): [number, number, number] =>
    [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as never;

type Uniforms = Record<string, WebGLUniformLocation | null>;
type Picture = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
interface Gpu {
    cv: HTMLCanvasElement;
    gl: WebGLRenderingContext;
    pg: WebGLProgram;
    U: Uniforms;
    blend: WebGLProgram;
    BU: Uniforms;
    /** The last two pictures, and the one being drawn; how many slices of it are done (null: none yet, as an aurora starts),
     * and its quality, time and brightness. */
    pics: [Picture, Picture, Picture];
    done: number | null;
    q: number;
    t: number;
    b: number;
}
// The shader compiles in the background from when the scene starts (see prepareAurora), so the first aurora doesn't stall
// the page while the driver compiles it: pending until the program is ready, then gpu.
let pending: {
    cv: HTMLCanvasElement;
    gl: WebGLRenderingContext;
    pg: WebGLProgram;
    blend: WebGLProgram;
    noise: Uint8Array;
    done: number | null;
} | null = null;
let gpu: Gpu | null = null;
let failed = false;

/** Starts compiling the aurora's shader, without waiting for it (where the browser can compile in the background). */
export function prepareAurora() {
    if (gpu || pending || failed) return;
    const cv = document.createElement('canvas');
    const gl = (cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }) ??
        cv.getContext('webgl', {
            alpha: true,
            premultipliedAlpha: true,
            antialias: false,
        })) as WebGLRenderingContext | null;
    if (!gl) {
        failed = true;
        return;
    }
    // (With this extension, asking whether it's done doesn't block; without it, the first check waits for the compile.)
    const par = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    const program = (frag: string) => {
        const pg = gl.createProgram();
        for (const [type, src] of [
            [gl.VERTEX_SHADER, VS],
            [gl.FRAGMENT_SHADER, frag],
        ] as const) {
            const o = gl.createShader(type)!;
            gl.shaderSource(o, src);
            gl.compileShader(o);
            gl.attachShader(pg, o);
        }
        gl.bindAttribLocation(pg, 0, 'p');
        gl.linkProgram(pg);
        return pg;
    };
    pending = {
        cv,
        gl,
        pg: program(FS),
        blend: program(BLEND),
        noise: noiseTable(),
        done: par ? par.COMPLETION_STATUS_KHR : null,
    };
}

/**
 * Whether the aurora's shader is ready, finishing its setup once it is: its inputs, and a first, tiny draw, which some
 * drivers finish compiling on. Checking doesn't block where the browser compiles in the background; elsewhere the first
 * check waits for the compile. (Polled from the scene's start, so all this happens with its setup, not when the first aurora appears.)
 */
export function auroraReady() {
    if (gpu) return true;
    if (!pending) return false;
    const { cv, gl, pg, blend, noise, done } = pending;
    if (done !== null && ![pg, blend].every((p) => gl.getProgramParameter(p, done))) return false;
    pending = null;
    if (![pg, blend].every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) {
        failed = true;
        return false;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // The noise table's texture (which stays bound).
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.useProgram(pg);
    const uniforms = (p: WebGLProgram, names: string[]) =>
        Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) as Uniforms;
    const U = uniforms(pg, ['R', 'T', 'B', 'S', 'H', 'N', 'NC', 'FA', 'RED', 'C0', 'C1', 'C2', 'CT']),
        BU = uniforms(blend, ['A', 'Z', 'R', 'K']);
    for (const [n, c] of Object.entries(COL)) gl.uniform3fv(U[n], rgb(c));
    gl.uniform1f(U.H, SET.H);
    gl.uniform1f(U.FA, SET.FA);
    gl.uniform1f(U.RED, SET.RED);
    gl.uniform1f(U.NC, SET.NC);
    cv.width = cv.height = 1;
    gl.viewport(0, 0, 1, 1);
    gl.uniform1f(U.N, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // (The noise table is on texture unit 0, the two pictures shown on 1 and 2.)
    gl.useProgram(blend);
    gl.uniform1i(BU.A, 1);
    gl.uniform1i(BU.Z, 2);
    gl.uniform2f(BU.R, 1, 1);
    gl.uniform1f(BU.K, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE1);
    const picture = (): Picture => {
        const tex = gl.createTexture(),
            fb = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ])
            gl.texParameteri(gl.TEXTURE_2D, k, v);
        return { tex, fb, w: 0, h: 0 };
    };
    gpu = { cv, gl, pg, U, blend, BU, pics: [picture(), picture(), picture()], done: null, q: 0, t: 0, b: 0 };
    return true;
}

// Makes a picture blank, at this size.
const blank = (gl: WebGLRenderingContext, pic: Picture, w: number, h: number) => {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, pic.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pic.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pic.tex, 0);
    pic.w = w;
    pic.h = h;
};
/** The aurora is over: the next fades in afresh. */
export function endAurora() {
    if (gpu) gpu.done = null;
}

/**
 * Draws the aurora for the sky above the horizon hz (CSS px from the top) on a page w by h, at time t (seconds of its own
 * clock) and brightness b, and returns its canvas (to be stretched over 0..w, 0..hz), or null where the GPU can't, or
 * while its shader is still compiling. Call it every frame: it shows a moment ago, while it draws what comes next.
 */
export function drawAurora(w: number, h: number, hz: number, t: number, b: number, quality: number) {
    prepareAurora();
    if (!auroraReady() || !gpu) return null;
    const { cv, gl, U, BU, pics } = gpu,
        fresh = gpu.done === null;
    if (gpu.done === null || gpu.done >= SLICES[gpu.q]) {
        // On to the next picture. (A change of quality waits for this, and the last two pictures stay as they are: they
        // stretch to fit. Starting them again would black out an aurora that is showing.)
        if (!fresh) pics.push(pics.shift()!);
        gpu.done = 0;
        gpu.q = Math.max(0, Math.min(2, quality));
        gpu.t = t;
        gpu.b = b;
    }
    const { q } = gpu,
        r = RES[q],
        n = SLICES[q],
        cw = Math.max(2, Math.round(w * r)),
        ch = Math.max(2, Math.round(hz * r));
    if (cv.width !== cw || cv.height !== ch) {
        cv.width = cw;
        cv.height = ch;
    }
    if (fresh) pics.forEach((p) => blank(gl, p, cw, ch));
    else if (pics[2].w !== cw || pics[2].h !== ch) blank(gl, pics[2], cw, ch);
    gl.viewport(0, 0, cw, ch);
    // The next slice of the next picture.
    const x0 = Math.floor((cw * gpu.done) / n),
        x1 = Math.floor((cw * ++gpu.done) / n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pics[2].fb);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, 0, x1 - x0, ch);
    gl.useProgram(gpu.pg);
    gl.uniform2f(U.R, cw, ch);
    gl.uniform1f(U.S, h * r);
    gl.uniform1f(U.T, gpu.t);
    gl.uniform1f(U.B, gpu.b);
    gl.uniform1f(U.N, LAYERS[q]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
    // What shows now.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(gpu.blend);
    gl.uniform2f(BU.R, cw, ch);
    gl.uniform1f(BU.K, gpu.done / n);
    [0, 1].forEach((i) => {
        gl.activeTexture(i ? gl.TEXTURE2 : gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, pics[i].tex);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return cv;
}
