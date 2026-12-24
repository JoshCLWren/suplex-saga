// Body types, faces and gear. Everything here is numbers, so adding variety costs no art.

// h height, w frame width, chest, belly, arm and leg girth, head size
export const BUILDS = {
  'junior': { h: 0.93, w: 0.94, chest: 0.93, belly: 0.9, arm: 0.86, leg: 0.9, head: 1.02 },
  'high flyer': { h: 0.97, w: 0.93, chest: 0.92, belly: 0.88, arm: 0.84, leg: 0.92, head: 1.0 },
  'technician': { h: 1.0, w: 0.97, chest: 0.97, belly: 0.93, arm: 0.93, leg: 0.95, head: 1.0 },
  'athlete': { h: 1.01, w: 1.0, chest: 1.02, belly: 0.97, arm: 1.02, leg: 1.02, head: 0.99 },
  'bodybuilder': { h: 0.99, w: 1.08, chest: 1.16, belly: 0.96, arm: 1.25, leg: 1.15, head: 0.95 },
  'striker': { h: 1.04, w: 0.97, chest: 1.0, belly: 0.95, arm: 0.98, leg: 1.05, head: 0.98 },
  'brawler': { h: 0.99, w: 1.07, chest: 1.08, belly: 1.2, arm: 1.12, leg: 1.1, head: 1.0 },
  'tank': { h: 0.94, w: 1.18, chest: 1.18, belly: 1.3, arm: 1.22, leg: 1.22, head: 1.0 },
  'heavyweight': { h: 1.04, w: 1.1, chest: 1.12, belly: 1.25, arm: 1.15, leg: 1.18, head: 0.97 },
  'super heavy': { h: 1.05, w: 1.2, chest: 1.15, belly: 1.55, arm: 1.25, leg: 1.32, head: 0.97 },
  'big man': { h: 1.13, w: 1.1, chest: 1.12, belly: 1.12, arm: 1.12, leg: 1.1, head: 0.93 },
  'giant': { h: 1.2, w: 1.18, chest: 1.14, belly: 1.3, arm: 1.2, leg: 1.18, head: 0.92 },
};

// Offsets on the head: width, jaw, chin, nose, brow, cheeks, length
// the last factor sets how far apart the faces are
const face = (...n) => {
  const [width, jaw, chin, nose, brow, cheek, length] = n.map((v) => v * 1.6);
  return { width, jaw, chin, nose, brow, cheek, length };
};
export const FACES = [
  face(0, 0, 0, 0, 0, 0, 0), face(0.02, 0.16, 0.006, 0, 0.004, 0, 0), face(-0.06, -0.08, 0.004, 0.006, 0, -0.003, 0.07),
  face(0.08, 0.1, -0.004, -0.003, 0, 0.007, -0.05), face(0, -0.1, 0.01, 0.003, -0.002, 0.004, 0.02), face(0.03, 0.2, 0, 0.008, 0.007, 0, 0),
  face(-0.03, 0.06, -0.006, -0.005, -0.003, 0.006, -0.03), face(0.05, -0.04, 0, 0.01, 0.002, -0.002, -0.02), face(-0.05, 0.1, 0.012, 0, 0.006, -0.004, 0.04),
  face(0.1, 0.18, -0.002, 0.004, 0.005, 0.004, -0.06), face(-0.02, -0.14, -0.008, -0.006, -0.004, 0.002, 0), face(0.04, 0.02, 0.008, 0.012, 0.008, -0.003, 0.03),
  face(-0.08, -0.02, 0, -0.002, 0.002, 0, 0.1), face(0.07, -0.06, -0.008, 0.006, -0.002, 0.009, -0.07), face(0, 0.24, 0.008, -0.004, 0.003, -0.004, -0.02),
  face(-0.04, -0.12, 0.014, 0.004, 0.004, 0.005, 0.05), face(0.06, 0.08, 0, -0.008, 0.009, 0, 0), face(-0.07, 0.04, -0.004, 0.009, -0.003, -0.002, 0.05),
  face(0.02, -0.08, 0.004, 0.002, 0, 0.011, -0.04), face(0.09, 0.14, 0.01, 0.01, 0.006, -0.002, -0.03), face(-0.01, 0.12, -0.01, -0.007, 0.001, 0.003, 0.02),
  face(0.03, -0.16, -0.004, 0.005, 0.007, -0.004, 0.06), face(-0.05, 0.18, 0.004, -0.003, -0.004, 0.006, -0.01), face(0.05, 0.04, 0.012, -0.006, -0.002, 0.008, 0.01),
];

export const SKINS = [[1.3, 1.38, 1.42], [1.14, 1.12, 1.1], [1.0, 0.98, 0.95], [0.92, 0.82, 0.72], [0.74, 0.62, 0.54], [0.56, 0.45, 0.38], [0.4, 0.31, 0.26]];
export const HAIRS = ['parted', 'long', 'buzzed', 'buns', 'cropped', 'none'];
export const HAIR_COLORS = [0x15130f, 0x2b1a0e, 0x5a3416, 0x15130f, 0x2b1a0e, 0xd8b45a, 0x8a2a14, 0x15130f];
export const GEAR = [0xc8102e, 0x1d4ed8, 0x0f9d58, 0x111111, 0xd4a017, 0x7c3aed, 0xea580c, 0xf2f2f2, 0x0891b2, 0xdb2777];

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomLook(rng, build = pick(Object.keys(BUILDS), rng)) {
  const gear = pick(GEAR, rng);
  return {
    build,
    face: Math.floor(rng() * FACES.length),
    skin: Math.floor(rng() * SKINS.length),
    hair: pick(HAIRS, rng),
    hairColor: pick(HAIR_COLORS, rng),
    beard: rng() < 0.4,
    tights: rng() < 0.45,
    gear,
    trim: pick(GEAR.filter((c) => c !== gear), rng),
    boots: rng() < 0.65 ? 0x101010 : gear,
    kneepads: rng() < 0.7,
    elbowpad: rng() < 0.35,
  };
}
