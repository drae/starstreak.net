// GLSL pieces patched into three.js's own shaders.
import { SW, SH } from './star/pieces.ts';

// Paint pieces ripple in the wind and shimmer in the heat: the shift is in world units, before the camera.
export const VSHIFT = `#include <begin_vertex>
  vec4 wq = modelMatrix * vec4(position, 1.0);
  float lift = clamp((wq.y + 400.0) / 800.0, 0.0, 1.0);
  transformed.x += uWind * (15.0 * sin(wq.y * 0.021 + uTime * 7.0) + 6.0 * sin(wq.y * 0.057 - uTime * 12.0) + 22.0 * lift);
  transformed.y += uWind * 4.0 * sin(wq.x * 0.03 + uTime * 9.0);
  transformed.x += uHaze * 2.2 * sin(wq.y * 0.09 + uTime * 5.0);
  transformed.y += uHaze * 1.6 * sin(wq.x * 0.07 - uTime * 4.0);
  vec3 rp = ripH(wq.xy);
  transformed.z += rp.x * (1.0 + 0.1 * uLayer) / uScaleZ;`;
// The ripple: a wave and a smaller one behind it, running out from the middle. ripH gives its height and slope at a
// point (world units). The slope leans the normal, so the light catches the wave (in object space, where z is squashed).
// The tidal fill: above a surface (world y) the paint is gone, leaving the glass, with a bright line where the
// surface meets it. The surface tips from side to side as it sloshes (uTilt, a slope) and carries slow waves (uSlosh).
// The splatter shares it: a map of when each spot of the star is wiped clean and when it is painted again, and
// thresholds (uWipe, uSpHide) run through it.
export const TIDE_HEAD = `varying vec3 vTW;
uniform float uTime;
uniform float uLayer;
uniform float uTide;
uniform float uSlosh;
uniform float uTilt;
uniform float uFloor;
uniform float uShow;
uniform float uSpHide;
uniform float uWipe;
uniform sampler2D uSpT;
uniform float uDark;
uniform vec3 uSpot;
uniform float uSpotA;
varying vec2 vSP;
`;
export const TIDE = `
if (vTW.y < uFloor) discard;
if (uSpHide < 1.5) {
  // The splatter: the map holds when (0 to 1) each spot is painted (red) and when the wipe reaches it (green). While
  // wiping (uWipe 0 to 1, uSpHide below 0) paint the wipe has passed is gone but for a faint smear at its edge;
  // then above the threshold it is still bare glass, and just below it the paint is wet, a little lighter.
  vec2 sm = texture2D(uSpT, vSP / vec2(${SW}.0, ${SH}.0)).rg;
  float rn = uWipe < 1.5 ? (sm.g < uWipe ? 2.0 : -1.0) : sm.r;
  if (uWipe < 1.5 && sm.g < uWipe && uWipe - sm.g < 0.05 && diffuseColor.a > 0.3) {
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.95, 0.97, 1.0), 0.45 + 10.0 * (uWipe - sm.g));
    if (uLayer > 0.5) discard;
  } else if (rn > uSpHide) {
    if (uLayer > 0.5) discard;
    if (diffuseColor.a > 0.3) gl_FragColor = vec4(1.0, 1.0, 1.0, 0.2);
  } else if (rn > uSpHide - 0.012 && diffuseColor.a > 0.3) {
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.92, 0.97, 1.0), 0.35);
  }
}
if (uTide < 9000.0) {
  float surf = uTide + uTilt * vTW.x + uSlosh * (20.0 * sin(vTW.x * 0.010 + uTime * 1.9) + 8.0 * sin(vTW.x * 0.026 - uTime * 1.3));
  if (vTW.y > surf) {
    if (uLayer > 0.5) discard;
    if (diffuseColor.a > 0.3) gl_FragColor = vec4(1.0, 1.0, 1.0, 0.2);
  } else if (vTW.y > surf - 3.5 && diffuseColor.a > 0.3) {
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.88, 0.96, 1.0), 0.65);
  }
}
if (uDark > 0.0) {
  // The spotlight: outside it the star is a dark shape, its clear glass (the bottom sheet) smoked; in it the paint is as it
  // is, a little warmer and brighter towards the middle.
  float sd = distance(vTW.xy, uSpot.xy) / uSpot.z;
  float lit = uSpotA * (1.0 - smoothstep(0.72, 1.0, sd));
  float dk = uDark * (1.0 - lit);
  gl_FragColor.rgb *= 1.0 + uDark * lit * vec3(0.16, 0.12, 0.02) * (1.0 - smoothstep(0.0, 1.0, sd)) * (1.0 - smoothstep(150.0, 500.0, uSpot.z));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.10, 0.13, 0.22) + vec3(0.012, 0.02, 0.05), dk);
  if (uLayer < 0.5) gl_FragColor.a = mix(gl_FragColor.a, max(gl_FragColor.a, 0.94 * smoothstep(0.0, 0.14, gl_FragColor.a)), dk);
}
gl_FragColor.a *= uShow;
`;
export const RIPFN = `
vec3 ripH(vec2 p) {
  vec2 d = p - uRipC;
  float r = max(length(d), 1.0);
  float a = (r - uRip) / 75.0, b = (r - uRip + 190.0) / 60.0;
  float h1 = 52.0 * exp(-a * a), h2 = 24.0 * exp(-b * b);
  float dh = h1 * (-2.0 * a / 75.0) + h2 * (-2.0 * b / 60.0);
  return uRipA * vec3(h1 + h2, dh * d / r);
}
`;
export const NSHIFT = `#include <beginnormal_vertex>
  {
    vec3 np = ripH((modelMatrix * vec4(position, 1.0)).xy);
    objectNormal = normalize(vec3(-np.yz, uScaleZ * objectNormal.z));
  }`;
