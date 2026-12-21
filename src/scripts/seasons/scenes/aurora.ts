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
uniform vec2 R;uniform float T,B,S,H,N,NC,FA,RED;uniform vec3 C0,C1,C2,CT;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y);}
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
    float pp=curtain(q,8.5,11.7,T*1.1,dq)*smoothstep(-1.,3.,q.x)*smoothstep(0.,.03,f)*exp(-f*3.5);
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

// The mockup's settings, as the user chose them (Height 1.15, Folds 2.1, Red tops 0.2, four curtains and the purple one).
const SET = { H: 1.15, FA: 2.1, RED: 0.2, NC: 4 };
const COL = { C0: '#3dff8c', C1: '#ff4fb0', C2: '#c45cff', CT: '#7f62ff' };
// By quality (0 lowest): layers, and the canvas's share of the page's size.
const LAYERS = [24, 36, 48],
    RES = [0.32, 0.45, 0.6];

const rgb = (h: string): [number, number, number] =>
    [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as never;

type Gpu = { cv: HTMLCanvasElement; gl: WebGLRenderingContext; U: Record<string, WebGLUniformLocation | null> };
// The shader compiles in the background from when the scene starts (see prepareAurora), so the first aurora doesn't stall
// the page while the driver compiles it: pending until the program is ready, then gpu.
let pending: { cv: HTMLCanvasElement; gl: WebGLRenderingContext; pg: WebGLProgram; done: number | null } | null = null;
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
    const pg = gl.createProgram();
    for (const [type, src] of [
        [gl.VERTEX_SHADER, VS],
        [gl.FRAGMENT_SHADER, FS],
    ] as const) {
        const o = gl.createShader(type)!;
        gl.shaderSource(o, src);
        gl.compileShader(o);
        gl.attachShader(pg, o);
    }
    gl.linkProgram(pg);
    pending = { cv, gl, pg, done: par ? par.COMPLETION_STATUS_KHR : null };
}

/**
 * Whether the aurora's shader is ready, finishing its setup once it is: its inputs, and a first, tiny draw, which some
 * drivers finish compiling on. Checking doesn't block where the browser compiles in the background; elsewhere the first
 * check waits for the compile. (Polled from the scene's start, so all this happens with its setup, not when the first aurora appears.)
 */
export function auroraReady() {
    if (gpu) return true;
    if (!pending) return false;
    const { cv, gl, pg, done } = pending;
    if (done !== null && !gl.getProgramParameter(pg, done)) return false;
    pending = null;
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) {
        failed = true;
        return false;
    }
    gl.useProgram(pg);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const ap = gl.getAttribLocation(pg, 'p');
    gl.enableVertexAttribArray(ap);
    gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
    const U: Record<string, WebGLUniformLocation | null> = {};
    for (const n of ['R', 'T', 'B', 'S', 'H', 'N', 'NC', 'FA', 'RED', 'C0', 'C1', 'C2', 'CT'])
        U[n] = gl.getUniformLocation(pg, n);
    for (const [n, c] of Object.entries(COL)) gl.uniform3fv(U[n], rgb(c));
    gl.uniform1f(U.H, SET.H);
    gl.uniform1f(U.FA, SET.FA);
    gl.uniform1f(U.RED, SET.RED);
    gl.uniform1f(U.NC, SET.NC);
    cv.width = cv.height = 1;
    gl.viewport(0, 0, 1, 1);
    gl.uniform1f(U.N, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gpu = { cv, gl, U };
    return true;
}

/**
 * Draws the aurora for the sky above the horizon hz (CSS px from the top) on a page w by h, at time t (seconds of its own
 * clock) and brightness b, and returns its canvas (to be stretched over 0..w, 0..hz), or null where the GPU can't, or
 * while its shader is still compiling.
 */
export function drawAurora(w: number, h: number, hz: number, t: number, b: number, quality: number) {
    prepareAurora();
    if (!auroraReady() || !gpu) return null;
    const { cv, gl, U } = gpu,
        q = Math.max(0, Math.min(2, quality)),
        r = RES[q];
    const cw = Math.max(2, Math.round(w * r)),
        ch = Math.max(2, Math.round(hz * r));
    if (cv.width !== cw || cv.height !== ch) {
        cv.width = cw;
        cv.height = ch;
        gl.viewport(0, 0, cw, ch);
    }
    gl.uniform2f(U.R, cw, ch);
    gl.uniform1f(U.S, h * r);
    gl.uniform1f(U.T, t);
    gl.uniform1f(U.B, b);
    gl.uniform1f(U.N, LAYERS[q]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return cv;
}
