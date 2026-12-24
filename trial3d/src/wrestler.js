import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { BUILDS, FACES, SKINS } from './looks.js';
import { PAINTED_FACES, PAINTED_SKINS, faced, outline, toon } from './painted.js';

const loader = new GLTFLoader();
const textures = new THREE.TextureLoader();
const texture = (url, colour = true) => {
  const t = textures.load(url);
  t.flipY = false;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
let parts, maps;

export async function loadParts(packed, images) {
  maps = {
    body: texture(images.body),
    bodyNormal: texture(images.body_n, false),
    eye: texture(images.eye),
    hair1: texture(images.hair1),
    hair2: texture(images.hair2),
  };
  parts = {};
  for (const [name, b64] of Object.entries(packed)) {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    parts[name] = await loader.parseAsync(bytes.buffer, '');
  }
}

const smooth = (a, b, v) => {
  const u = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const bump = (dx, dy, dz, r) => Math.exp(-(dx * dx + dy * dy + dz * dz) / (r * r));

/** Reshapes the head in its resting position; hair and beard go through the same maths, so they still fit. */
function shapeHead(geometry, f) {
  const out = geometry.clone();
  const p = out.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = smooth(1.55, 1.59, y);
    if (!k || Math.abs(x) > 0.16) continue;
    const front = smooth(0.0, 0.05, z);
    const jaw = f.jaw * Math.exp(-(((y - 1.61) / 0.035) ** 2));
    let nx = x * (1 + f.width + jaw);
    let ny = 1.68 + (y - 1.68) * (1 + f.length) - f.chin * bump(x, y - 1.575, z - 0.085, 0.035) * 1.6;
    let nz = z + f.chin * bump(x, y - 1.578, z - 0.085, 0.03) + f.nose * bump(x, y - 1.655, z - 0.11, 0.022) * 1.4;
    nz += f.brow * bump(Math.abs(x) - 0.035, y - 1.725, z - 0.09, 0.024) * front;
    nx += Math.sign(x) * f.cheek * bump(Math.abs(x) - 0.055, y - 1.65, z - 0.055, 0.028);
    p.setXYZ(i, x + (nx - x) * k, y + (ny - y) * k, z + (nz - z) * k);
  }
  out.setAttribute('rest', geometry.attributes.position);
  out.computeVertexNormals();
  return out;
}

/** Paints gear onto the skin by where a point sits on the resting body, so it moves with him. */
function bodyMaterial(look, painted) {
  const tone = painted ? [1, 1, 1] : SKINS[look.skin];
  const skinColour = PAINTED_SKINS[Math.min(PAINTED_SKINS.length - 1, Math.max(0, look.skin - 1))];
  const material = painted
    ? toon({ color: skinColour })
    : new THREE.MeshStandardMaterial({ map: maps.body, normalMap: maps.bodyNormal, roughness: 0.55 });
  const uniforms = {
    uSkin: { value: new THREE.Color().setRGB(...tone) },
    uGear: { value: new THREE.Color(look.gear) },
    uTrim: { value: new THREE.Color(look.trim) },
    uBoots: { value: new THREE.Color(look.boots) },
    uFlags: { value: new THREE.Vector3(look.tights ? 1 : 0, look.kneepads ? 1 : 0, look.elbowpad ? 1 : 0) },
  };
  const paint = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform vec3 uSkin, uGear, uTrim, uBoots, uFlags;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        float shade = ${painted ? '1.0' : 'clamp(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) * 2.2, 0.55, 1.15)'};
        float x = abs(vRest.x), y = vRest.y;
        diffuseColor.rgb *= uSkin;
        vec3 cloth = vec3(-1.0);
        bool legs = x < 0.3 && y < 1.075;
        float hem = 0.86 + max(0.0, x - 0.03) * 0.55;
        if (legs && y > hem) cloth = y > 1.045 ? uTrim : uGear;
        if (legs && uFlags.x > 0.5 && y <= hem) cloth = (x > 0.165 && y > 0.45) ? uTrim : uGear;
        if (uFlags.y > 0.5 && x < 0.3 && y > 0.47 && y < 0.62) cloth = vec3(0.012);
        if (x < 0.3 && y < 0.4) cloth = (y > 0.375 || y < 0.035) ? uTrim : uBoots;
        if (y > 1.25 && x > 0.615 && x < 0.69) cloth = uTrim;
        if (uFlags.z > 0.5 && y > 1.25 && vRest.x > 0.4 && vRest.x < 0.53) cloth = vec3(0.012);
        if (cloth.r >= 0.0) diffuseColor.rgb = cloth * shade;
      }`);
  };
  if (painted) faced(material, PAINTED_FACES[look.face % PAINTED_FACES.length], skinColour, paint);
  else material.onBeforeCompile = paint;
  material.customProgramCacheKey = () => (painted ? 'painted-body' : 'real-body');
  return material;
}

export function makeWrestler(look, painted) {
  const root = clone(parts.body.scene);
  const bones = {};
  root.traverse((o) => o.isBone && (bones[o.name] = o));
  // painted faces bring their own features, so the head underneath stays nearly the same
  const head = painted ? FACES[0] : FACES[look.face];
  const cell = PAINTED_FACES[look.face % PAINTED_FACES.length];
  const tone = PAINTED_SKINS[Math.min(PAINTED_SKINS.length - 1, Math.max(0, look.skin - 1))];
  const hairColour = new THREE.Color(look.hairColor);
  let skin;
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const name = o.material.name;
    if (name === 'MI_Superhero_Male') skin = o;
    else if (name === 'MI_Eyes') {
      o.material = painted ? faced(toon({ color: tone }), cell, tone) : new THREE.MeshStandardMaterial({ map: maps.eye, roughness: 0.3 });
    } else {
      o.material = painted ? toon({ color: hairColour }) : new THREE.MeshStandardMaterial({ map: maps.hair1, color: hairColour, roughness: 0.8 });
      o.visible = !painted; // the painting has its own eyebrows
    }
    o.geometry = shapeHead(o.geometry, head);
  });
  skin.material = bodyMaterial(look, painted);
  if (painted) outline(skin);

  const extras = [look.hair !== 'none' && look.hair, look.beard && 'beard'].filter(Boolean);
  for (const part of extras) {
    const source = clone(parts[part].scene);
    source.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const map = part === 'long' || part === 'buns' ? maps.hair2 : maps.hair1;
      const shared = { map, color: hairColour, side: THREE.DoubleSide, alphaTest: 0.4 };
      // the strand texture is dark; flat colour reads as painted hair
      const material = painted ? toon({ ...shared, map: null }) : new THREE.MeshStandardMaterial({ ...shared, roughness: 0.8 });
      const mesh = new THREE.SkinnedMesh(shapeHead(o.geometry, head), material);
      skin.parent.add(mesh);
      mesh.bind(new THREE.Skeleton(o.skeleton.bones.map((b) => bones[b.name]), o.skeleton.boneInverses), o.bindMatrix);
      if (painted) outline(mesh, 0.005);
    });
  }
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;
  });
  return { root, bones, look };
}

/** Thickens the bones that differ between body types; every other bone cancels its parent's thickness. */
export function applyBuild(man, name) {
  const b = BUILDS[name];
  const thick = {
    spine_01: [b.belly, b.belly * b.belly ** 0.3],
    spine_02: [(b.belly + b.chest) / 2, (b.belly + b.chest) / 2],
    spine_03: [b.chest, b.chest],
    upperarm_l: [b.arm, b.arm], upperarm_r: [b.arm, b.arm],
    lowerarm_l: [1 + (b.arm - 1) * 0.6, 1 + (b.arm - 1) * 0.6], lowerarm_r: [1 + (b.arm - 1) * 0.6, 1 + (b.arm - 1) * 0.6],
    thigh_l: [b.leg, b.leg], thigh_r: [b.leg, b.leg],
    calf_l: [1 + (b.leg - 1) * 0.6, 1 + (b.leg - 1) * 0.6], calf_r: [1 + (b.leg - 1) * 0.6, 1 + (b.leg - 1) * 0.6],
    neck_01: [1 + (b.chest - 1) * 1.2, 1 + (b.chest - 1) * 1.2],
    Head: [b.head, b.head],
  };
  const walk = (bone, above) => {
    const own = thick[bone.name] ?? [1, 1];
    bone.scale.set(own[0] / above[0], bone.name === 'Head' ? b.head : 1, own[1] / above[1]);
    for (const child of bone.children) if (child.isBone) walk(child, own);
  };
  walk(man.bones.root, [1, 1]);
  man.build = b;
}
