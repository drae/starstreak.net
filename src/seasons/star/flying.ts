// The star as a flag: its picture with a flag's painted over it, flying as cloth does (see elements/cloth.ts).
import { Mesh, ShaderMaterial } from 'three';
import type { Texture } from 'three';
import { makeCloth } from '../elements/cloth.ts';
import { FROST, SUNLIT } from '../shaders.ts';
import { starCanvas } from './guise.ts';
import { PIECES, SH, SW } from './pieces.ts';
import type { StarUniforms } from './uniforms.ts';

/** Paints a flag over the whole of the star's picture (star pixels). */
export type FlagPaint = (g: CanvasRenderingContext2D) => void;

const paintOn = (paint: FlagPaint) => {
    const { g, tex } = starCanvas(),
        pieces = new Path2D();
    paint(g);
    // (Only where the star's pieces are.)
    PIECES.forEach(([d]) => pieces.addPath(new Path2D(d)));
    g.globalCompositeOperation = 'destination-in';
    g.fill(pieces);
    return tex;
};

const VERT = `
varying vec2 vAt;
varying vec3 vLit, vN, vTW;
void main() {
  vAt = uv;
  vLit = color;
  vN = mat3(modelMatrix) * normal;
  vTW = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
// (at: as in SUNLIT. The colours here are linear until colorspace_fragment.)
const FRAG = `${FROST}${SUNLIT}
uniform sampler2D uStar, uFlag;
uniform float uOn, uOff;
varying vec2 vAt;
varying vec3 vLit, vN, vTW;
void main() {
  vec4 c = texture2D(uStar, vAt), cloth = texture2D(uFlag, vAt);
  float on = uOn * (1.0 - uOff);
  vec2 now = vec2(vTW.x + 397.0, 378.0 - vTW.y);
  // The cloth is a little dim in the dusk, so that a light near it (a firework, say) shows on it, in its colour: most on the side of
  // each fold that is turned to it.
  vec3 to = vec3(uLampAt.x - now.x, now.y - uLampAt.y, 240.0);
  float faces = max(0.0, dot(normalize(vN), normalize(to))),
    near = uLamp * exp(-length(to.xy) / (1.9 * uLampAt.z));
  vec3 light = pow(uLampCol, vec3(2.2)) * near * (0.25 + 1.9 * faces * faces);
  cloth.rgb = cloth.rgb * (mix(1.0, 0.68, uFrosted) + light) + 0.035 * light;
  gl_FragColor = vec4(mix(c.rgb, cloth.rgb, on), mix(c.a, cloth.a, on));
  gl_FragColor.rgb *= vLit;
  if (gl_FragColor.a < 0.004) discard;
  #include <colorspace_fragment>
  gl_FragColor = frosted(gl_FragColor, vAt, vec2(0.0), 1.0);
  // (On the glass that light is as ever; on the cloth, only its edges take any more of it.)
  vec2 at = vec2(vAt.x * ${SW}.0, (1.0 - vAt.y) * ${SH}.0);
  gl_FragColor = mix(gl_FragColor, sunlit(gl_FragColor, at, now), 1.0 - 0.6 * on);
}`;

// The star's own, that FROST and SUNLIT read.
const lights = (U: StarUniforms) => ({
    uFrost: U.uFrost,
    uFrostAt: U.uFrostAt,
    uFrosted: U.uFrosted,
    uShape: U.uShape,
    uSunAt: U.uSunAt,
    uSunCol: U.uSunCol,
    uSunny: U.uSunny,
    uSunGlass: U.uSunGlass,
    uLampAt: U.uLampAt,
    uLampCol: U.uLampCol,
    uLamp: U.uLamp,
    uLampGlass: U.uLampGlass,
    uBow: U.uBow,
    uBowA: U.uBowA,
    uRime: U.uRime,
    uGlow: U.uGlow,
    uGlowA: U.uGlowA,
});

/** The mesh, showing the star's picture; how far the flag has faded in over it and out (each 0 to 1); and what flies it. */
export const makeFlying = (star: Texture, U: StarUniforms, paint: FlagPaint) => {
    const u = {
            uStar: { value: star },
            uFlag: { value: paintOn(paint) },
            uOn: { value: 0 },
            uOff: { value: 0 },
            ...lights(U),
        },
        { geo, fly } = makeCloth({ long: SW, high: SH, nu: 56, nv: 20, free: true }),
        mesh = new Mesh(
            geo,
            // (It hides what is behind its own folds.)
            new ShaderMaterial({
                uniforms: u,
                vertexShader: VERT,
                fragmentShader: FRAG,
                vertexColors: true,
                transparent: true,
            }),
        );
    fly({ t: 0, wind: 0, run: 0, own: 0, much: 0 });
    mesh.frustumCulled = false;
    return { mesh, u, fly };
};
