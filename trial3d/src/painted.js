// The 2D game's look on a 3D man: its painted faces, flat shading in three steps and a dark outline.
import * as THREE from 'three';

const steps = new THREE.DataTexture(new Uint8Array([120, 205, 255]), 3, 1, THREE.RedFormat);
steps.needsUpdate = true;
const INK = 0x3a140c;
let sheet;
const faceSheet = () => {
  if (sheet) return sheet;
  sheet = new THREE.TextureLoader().load(window.FACE_SHEET);
  sheet.flipY = false;
  sheet.colorSpace = THREE.SRGBColorSpace;
  return sheet;
};

/** Painted faces worth using, by cell on the sheet. The old man (4) is left out. */
export const PAINTED_FACES = [0, 3, 6, 7, 2, 5, 1];
export const PAINTED_SKINS = ['#ffd0a8', '#f4ae80', '#d98c5c', '#a9673f', '#754328'];

export const toon = (options) => new THREE.MeshToonMaterial({ gradientMap: steps, toneMapped: false, ...options });

/**
 * A toon material that lays the painted face over the front of the head. The painting is a
 * three-quarter view, so its columns are stretched to put eyes and mouth where the head has them.
 */
export function faced(material, cell, tone, before) {
  const uniforms = {
    uFace: { value: faceSheet() },
    uCell: { value: new THREE.Vector2(cell % 4, Math.floor(cell / 4)) },
    uTint: { value: new THREE.Color(tone).convertSRGBToLinear() },
  };
  // the sheet's own skin, which the man's tone replaces
  uniforms.uTint.value.set(tone);
  const painted = new THREE.Color('#f4ae80');
  uniforms.uTint.value.r /= painted.r;
  uniforms.uTint.value.g /= painted.g;
  uniforms.uTint.value.b /= painted.b;
  material.onBeforeCompile = (shader) => {
    before?.(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rest;\nvarying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = rest;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFace;\nuniform sampler2D uFace;\nuniform vec2 uCell;\nuniform vec3 uTint;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      {
        // columns of the painting at: the near edge, near eye, middle of the mouth, far eye, far edge
        float x = vFace.x;
        float across = x < -0.032 ? 192.0 + (x + 0.032) * 1100.0
                     : x < 0.0 ? 224.0 + x * 1000.0
                     : x < 0.032 ? 224.0 + x * 1030.0
                     : 257.0 + (x - 0.032) * 850.0;
        vec2 px = vec2(across, 185.0 - (vFace.y - 1.705) * 830.0);
        float on = smoothstep(0.015, 0.05, vFace.z) * (1.0 - smoothstep(0.042, 0.062, abs(x)))
                 * smoothstep(1.57, 1.585, vFace.y) * (1.0 - smoothstep(1.76, 1.79, vFace.y));
        if (on > 0.0) {
          vec4 art = texture2D(uFace, (uCell + px / 384.0) / vec2(4.0, 2.0));
          vec3 colour = linearToOutputTexel(vec4(art.rgb * uTint, 1.0)).rgb;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, colour, on * smoothstep(0.6, 0.95, art.a));
        }
      }`);
  };
  return material;
}

/** A second, slightly fatter copy drawn inside out: the ink line round the man. */
export function outline(mesh, width = 0.007) {
  const material = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normalize(normal) * ${width.toFixed(4)};`);
  };
  material.customProgramCacheKey = () => `ink${width}`;
  const line = new THREE.SkinnedMesh(mesh.geometry, material);
  mesh.parent.add(line);
  line.bind(mesh.skeleton, mesh.bindMatrix);
  line.frustumCulled = false;
}
