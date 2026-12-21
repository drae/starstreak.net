// Lights drawn in 3D: flat shapes whose colour and alpha come only from their own GLSL.
import { BufferAttribute, BufferGeometry, DoubleSide, MeshStandardMaterial } from 'three';
import type { IUniform } from 'three';

// body is GLSL ending in gl_FragColor = ..., given vG and vI (from the geometry's aG and aI) and vL (the local position);
// decl, what it needs declared before it.
export const glowMat = (name: string, uniforms: Record<string, IUniform>, decl: string, body: string) => {
    const mat = new MeshStandardMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
    mat.customProgramCacheKey = () => 'glow:' + name;
    mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, uniforms);
        sh.vertexShader =
            'attribute vec2 aG;\nattribute float aI;\nvarying vec2 vG;\nvarying float vI;\nvarying vec2 vL;\n' +
            sh.vertexShader.replace(
                '#include <begin_vertex>',
                '#include <begin_vertex>\nvG = aG; vI = aI; vL = position.xy;\n',
            );
        sh.fragmentShader =
            'varying vec2 vG;\nvarying float vI;\nvarying vec2 vL;\nuniform float uTime;\n' +
            decl +
            sh.fragmentShader.replace('#include <dithering_fragment>', body);
    };
    return mat;
};
export const glowGeo = (pos: number[], ag: number[], ai: number[], idx: number[]) => {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('aG', new BufferAttribute(new Float32Array(ag), 2));
    geo.setAttribute('aI', new BufferAttribute(new Float32Array(ai), 1));
    geo.setIndex(idx);
    return geo;
};
