# Turns the Seasons board's script into the site's engine module. Rerun after board changes:
#   python3 scripts/port-seasons.py <Seasons.dc.html from the board artifact> src/scripts/seasons.js
# (The board: claude.ai artifact BGbPCAvTfww7oaasDVjxjR, file project/Seasons.dc.html.)
import re, sys
src = open(sys.argv[1]).read()
body = src[src.index('data-dc-script'):]
body = body[body.index('>') + 1:body.rindex('</script>')]
def rep(a, b, n=1):
    global body
    assert body.count(a) == n, (body.count(a), a[:70])
    body = body.replace(a, b)

rep("const SPLASH = '/_blob/f6167e1b7ce19d556856fc9faed2702a';", "const SPLASH = '/splash.jpg';")
# The paint splatter's precomputed data (scripts/make-splat.mjs), where the board has it.
body = re.sub(r"const SPLAT_MAP = '/_blob/\w+', SPLAT_DATA = '/_blob/\w+';", "const SPLAT_MAP = '/splat.png', SPLAT_DATA = '/splat.json';", body)
rep("    const T = window.THREE;\n", "    const T = THREE;\n")
rep("class Component extends DCLogic {\n  constructor(props) {\n    super(props);\n    this.state = { look: lookFor(new Date()), mode: 'auto', menuOpen: false };",
    "export class Seasons {\n  /** @param {{ mode?: string, startIn?: boolean, quality?: number, onState?: (state: { look: string, mode: string }) => void, onReady?: () => void, onSlow?: (quality: number, medianFrameMs: number) => void }} [options] */\n  constructor({ mode = 'auto', startIn = false, quality = 2, onState, onReady, onSlow } = {}) {\n    this.state = { look: lookFor(new Date()), mode };\n    this.startIn = startIn;\n    this.fit = true;\n    this.quality = quality;\n    this.onSlow = onSlow;\n    this.onState = onState;\n    this.onReady = onReady;")
# Board-only: the picker's refs and the press-elsewhere listener (the site's menu has its own).
a = body.index("    this.setBack = (el) =>"); b = body.index("  }\n\n  componentDidMount() {")
body = body[:a] + body[b:]
rep("    document.addEventListener('pointerdown', this.away, true);\n", "")
rep("    document.removeEventListener('pointerdown', this.away, true);\n", "")
rep("  componentDidMount() {", "  setState(o) {\n    Object.assign(this.state, o);\n    if (this.onState) this.onState(this.state);\n  }\n\n  mount(back, gl, front) {\n    this.back = back; this.gl = gl; this.front = front;")
rep("  componentWillUnmount() {", "  destroy() {")
rep("phaseEnd = performance.now() + SEQ.FIRST * 1000", "phaseEnd = performance.now() + (this.startIn ? 0 : SEQ.FIRST * 1000)")
rep("      this.raf = requestAnimationFrame(loop);\n    };", "      if (!this.ready) { this.ready = true; if (this.onReady) this.onReady(); }\n      this.raf = requestAnimationFrame(loop);\n    };")
# No board debug hooks.
body = re.sub(r"    this\.seqInfo = .*\n", "", body)
body = re.sub(r"    this\.debug = .*\n", "", body)
# The board's renderVals goes.
a = body.index("  renderVals() {"); b = body.rindex("}")
body = body[:a].rstrip() + "\n}\n"
body += "\nexport { LOOKS, EVENTS, YEAR_ORDER, lookFor, runLabel };\n"
# The three.js names the board uses (it loads a bundle of just these as window.THREE).
names = 'WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Points, Shape, ExtrudeGeometry, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshPhysicalMaterial, PointsMaterial, TextureLoader, SRGBColorSpace, AmbientLight, DirectionalLight, Color, Vector2, Vector3, Quaternion, MathUtils, PlaneGeometry, CanvasTexture, DoubleSide, PMREMGenerator, ACESFilmicToneMapping, HemisphereLight, TorusGeometry, SphereGeometry, LatheGeometry, CatmullRomCurve3, BoxGeometry, CylinderGeometry, ConeGeometry, RepeatWrapping, MeshDepthMaterial, RGBADepthPacking'
head = f"""/* eslint-disable -- generated from the Seasons board; lint and format the board, not this */
// @ts-nocheck
// The seasonal star: the relief star in three.js with 2D layers behind and in front, and a scene for the date that
// fades in and out. Ported from the Seasons board (claude.ai artifact BGbPCAvTfww7oaasDVjxjR) by port-seasons.py;
// change the board and port again rather than editing this by hand. Kept out of Prettier (.prettierignore).
import {{ {names} }} from 'three';
import {{ RoomEnvironment }} from 'three/examples/jsm/environments/RoomEnvironment.js';

const THREE = {{ {names}, RoomEnvironment }};

"""
out = sys.argv[2]
open(out, 'w').write(head + body)
print('ok', len(body))
