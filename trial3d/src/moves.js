// Every move: two tracks of poses (seconds), plus the grips that keep hands and boots on the other man.
// The attacker starts facing +x (yaw 90).
// Timing checked against New Japan's technique clips: German suplex youtube.com/shorts/ifvy91UAAFI (Master Wato),
// lariat youtube.com/shorts/yl2mMRA5Ubo (Satoshi Kojima). The dropkick was matched earlier.

const PAIRED = ['thigh', 'apart', 'knee', 'foot', 'lower', 'swing', 'elbow'];
export const BASE = {
  x: 0, z: 0, h: 0.95, yaw: 90, pitch: 0, roll: 0, spine: 0, twist: 0, lean: 0, head: 0, look: 0, ground: 1, run: 0, fist: 34,
  ...Object.fromEntries(PAIRED.flatMap((k) => [[`${k}L`, 0], [`${k}R`, 0]])),
};
const spread = (key) => {
  const out = {};
  for (const [name, value] of Object.entries(key)) {
    if (PAIRED.includes(name)) {
      out[`${name}L`] = value;
      out[`${name}R`] = value;
    }
  }
  for (const [name, value] of Object.entries(key)) if (!PAIRED.includes(name)) out[name] = value;
  return out;
};
/** Each key keeps whatever it does not name from the key before. */
function track(start, keys) {
  let last = { ...BASE, ...spread(start) };
  return keys.map((k) => (last = { ...last, e: 'smooth', ...spread(k) }));
}

const EASE = { steady: (u) => u, smooth: (u) => u * u * (3 - 2 * u), up: (u) => 1 - (1 - u) ** 2, down: (u) => u * u };
export function sample(keys, t) {
  const n = keys.findIndex((k) => k.t >= t);
  if (n <= 0) return { ...(n === 0 ? keys[0] : keys[keys.length - 1]) };
  const a = keys[n - 1], b = keys[n];
  const u = (t - a.t) / (b.t - a.t);
  const out = {};
  for (const key of Object.keys(BASE)) {
    // only height is thrown upwards or dropped; everything else eases, unless the whole key is steady
    const shape = key === 'h' || b.e === 'steady' ? EASE[b.e] : EASE.smooth;
    out[key] = a[key] + (b[key] - a[key]) * shape(u);
  }
  return out;
}

const READY = { h: 0.9, thighL: -36, thighR: -8, knee: 32, apart: 7, spine: 24, head: -16, lower: 55, swing: -38, elbow: 85 };
const TALL = { thigh: -4, knee: 8, apart: 4, spine: 4, head: 0, lower: 74, swing: -8, elbow: 18 };
const FLAT = { pitch: -90, thigh: -6, knee: 14, apart: 12, spine: 0, head: 6, lower: 40, swing: -10, elbow: 20 };

/* ---------- Dropkick ---------- */
function dropkick() {
  const HIT = 1.2;
  return {
    name: 'Dropkick',
    hits: [{ t: HIT, hard: 0.8 }, { t: 1.64, hard: 0.6 }, { t: 1.72, hard: 0.9 }],
    length: 3.4,
    a: track({ ...TALL, x: -3.1, run: 1 }, [
      { t: 0 },
      { t: 0.66, x: -1.55, e: 'steady' },
      { t: 0.82, x: -1.25, run: 0, h: 0.74, pitch: 8, thigh: -55, knee: 90, spine: 22, lower: 70, swing: 45, elbow: 50 },
      { t: 1.04, x: -0.82, h: 1.5, ground: 0, pitch: -30, roll: 35, thigh: -100, knee: 125, spine: 10, lower: 45, swing: -70, elbow: 70, apart: 8, e: 'up' },
      { t: HIT, x: -0.42, h: 1.4, pitch: -86, roll: 78, thigh: -6, knee: 4, spine: -6, lower: 20, swing: -35, elbow: 40, apart: 3, e: 'steady' },
      { t: 1.34, x: -0.52, h: 1.22, pitch: -90, roll: 105, thigh: -22, knee: 35, swing: -60, elbow: 60 },
      { t: 1.64, x: -0.72, h: 0.22, ground: 1, pitch: -90, roll: 180, thigh: 2, knee: 35, spine: -8, lower: 55, swing: -80, elbow: 100, apart: 10, e: 'down' },
      { t: 1.82, knee: 65, spine: -16 },
      { t: 2.05, knee: 20, spine: -8 },
      { t: 2.6, pitch: -40, roll: 180, x: -0.8, h: 0.6, knee: 90, thigh: -70, lower: 70, swing: -60, elbow: 40, spine: 30 },
      { t: 3.4 },
    ]),
    d: track({ ...READY, x: 0.75, yaw: -90 }, [
      { t: 0 },
      { t: 0.8, spine: 20 },
      { t: HIT, ...TALL, lower: 62, swing: -30, elbow: 90, spine: 6 },
      { t: 1.34, x: 1.12, h: 1.08, ground: 0, pitch: -32, thigh: -30, knee: 30, spine: -18, lower: 5, swing: -40, elbow: 35, apart: 14, e: 'up' },
      { t: 1.54, x: 1.7, h: 0.66, pitch: -68, thigh: -55, knee: 45, spine: -6, lower: 20, e: 'steady' },
      { t: 1.72, x: 2.05, h: 0.15, ground: 1, pitch: -90, thigh: -25, knee: 40, spine: 8, lower: 35, swing: 0, elbow: 10, e: 'down' },
      { t: 1.9, thigh: -75, knee: 50, apart: 12, e: 'up' },
      { t: 2.2, x: 2.18, ...FLAT, e: 'down' },
      { t: 3.4 },
    ]),
    grips: [-1, 1].map((s) => ({
      who: 'a', on: 'd', limb: 'leg', side: s > 0 ? 'l' : 'r', at: ['spine_03', -s * 0.09, 0, 0.19], pole: [s * 0.3, 1, 0.2],
      from: 1.04, full: HIT, hold: HIT + 0.02, to: HIT + 0.14,
    })),
  };
}

/* ---------- German suplex into the bridge ---------- */
function german() {
  const waist = (s) => ({
    who: 'a', on: 'd', limb: 'arm', side: s > 0 ? 'l' : 'r', at: ['spine_01', -s * 0.05, s > 0 ? 0.02 : -0.01, 0.17],
    pole: [s, -0.5, -0.1], from: 0.75, full: 1.0, hold: 9, to: 9,
  });
  return {
    name: 'German suplex',
    hits: [{ t: 2.56, hard: 1.3 }],
    length: 4.4,
    a: track({ ...READY, x: -1.5, run: 0 }, [
      { t: 0 },
      { t: 0.45, x: -0.9, thighL: -5, thighR: -40, e: 'steady' },
      { t: 0.85, x: -0.36, ...READY, spine: 30, head: -6, look: 40, swing: -70, elbow: 40 },
      { t: 1.35, h: 0.72, thigh: -62, apart: 16, knee: 100, spine: 38, head: -10, look: 50, pitch: 4 },
      { t: 1.55 },
      // deadlift, then the hang with hips through, then the arch
      { t: 1.85, x: -0.3, h: 1.0, thigh: -10, knee: 22, spine: -16, head: -14, pitch: -12, e: 'up' },
      { t: 2.15, spine: -22, pitch: -14 },
      { t: 2.34, x: -0.45, h: 0.95, ground: 0.4, thigh: 6, knee: 60, spine: -34, pitch: -48, head: -26, look: 20, e: 'steady' },
      { t: 2.56, x: -0.72, h: 0.62, ground: 1, pitch: -76, thigh: 30, knee: 98, apart: 18, spine: -48, head: -40, look: 0, foot: -10, e: 'down' },
      { t: 2.74, spine: -40, knee: 104 },
      { t: 2.96, spine: -50, knee: 96 },
      { t: 4.4 },
    ]),
    d: track({ ...READY, x: 0.1, yaw: 90 }, [
      { t: 0 },
      { t: 0.85, ...TALL, spine: 14, swing: -30, elbow: 70, lower: 50 },
      // feels the lock and fights it: elbows back, knees dipping
      { t: 1.1, twist: 26, look: -35, swing: 20, elbow: 80, lower: 40, knee: 30, thigh: -20 },
      { t: 1.35, twist: -16, look: 20, swing: -40, knee: 45, thigh: -30 },
      { t: 1.55, twist: 0, look: 0, spine: 20 },
      { t: 1.85, x: -0.1, h: 1.4, ground: 0, pitch: -12, thigh: -55, knee: 85, spine: -8, lower: 20, swing: -100, elbow: 30, apart: 10, e: 'up' },
      { t: 2.15, h: 1.45, pitch: -26, thigh: -70, knee: 70, swing: -60, elbow: 60 },
      { t: 2.34, x: -0.6, h: 1.42, pitch: -100, thigh: -62, knee: 40, spine: 10, head: 24, swing: -130, elbow: 30, e: 'steady' },
      { t: 2.56, x: -1.35, h: 0.62, ground: 1, pitch: -168, thigh: -70, knee: 55, spine: 22, head: 40, lower: 0, swing: -150, elbow: 20, apart: 18, e: 'down' },
      { t: 2.79, pitch: -184, thigh: -98, knee: 70 },
      { t: 3.09, pitch: -172, thigh: -84, knee: 80 },
      { t: 4.4 },
    ]),
    grips: [waist(1), waist(-1)],
  };
}

/* ---------- Lariat off the ropes ---------- */
function lariat() {
  const HIT = 2.12;
  const arm = { apartR: 4 };
  return {
    name: 'Lariat off the ropes',
    length: 4.4,
    ropes: (t) => (t > 0.62 && t < 1.12 ? Math.sin(((t - 0.62) / 0.5) * Math.PI) * 0.45 : 0),
    a: track({ ...READY, x: -0.6, yaw: -90, ...arm }, [
      { t: 0 },
      { t: 0.14, ...TALL, run: 1 },
      { t: 0.68, x: -2.9, yaw: -90, e: 'steady' },
      // turns as he meets the ropes and leans his back into them
      { t: 0.86, x: -3.42, yaw: 90, run: 0, pitch: -16, knee: 34, thigh: -22, lower: 25, swing: 10, elbow: 20, spine: -6, e: 'up' },
      { t: 1.06, x: -3.0, run: 1, pitch: 8, ...TALL, spine: 14, e: 'down' },
      { t: 1.86, x: -0.4, z: -0.34, e: 'steady' },
      { t: 2.0, x: -0.02, run: 0.6, lowerR: 6, swingR: 42, elbowR: 8, twist: -30, spine: 6 },
      { t: HIT, x: 0.42, run: 0.5, lowerR: -4, swingR: -30, elbowR: 4, twist: 16, spine: 14, e: 'steady' },
      { t: 2.32, x: 1.05, run: 0.45, swingR: -96, twist: 46, spine: 26, e: 'steady' },
      { t: 2.8, x: 1.75, run: 0, ...READY, twist: 0, spine: 30, e: 'up' },
      { t: 3.2, yaw: 180 },
      { t: 3.6, yaw: 270, ...TALL, spine: -14, head: -16, lower: -10, swing: -20, elbow: 100, apart: 14 },
      { t: 4.4 },
    ]),
    d: track({ ...READY, x: 0.75, yaw: -90 }, [
      { t: 0 },
      { t: 1.6 },
      { t: HIT, ...TALL, spine: 8, lower: 50, swing: -40, elbow: 90 },
      { t: 2.27, x: 1.18, h: 1.2, ground: 0, pitch: -62, thigh: -44, knee: 26, spine: -16, head: 20, lower: 8, swing: -60, elbow: 30, apart: 14, e: 'up' },
      { t: 2.44, x: 1.5, h: 1.05, pitch: -124, thigh: -55, knee: 50, spine: 0, e: 'steady' },
      { t: 2.66, x: 1.7, h: 0.16, ground: 1, pitch: -100, thigh: -40, knee: 60, spine: 14, head: 30, lower: 30, swing: -20, e: 'down' },
      { t: 2.86, pitch: -86, thigh: -66, knee: 30, e: 'up' },
      { t: 3.15, ...FLAT, e: 'down' },
      { t: 4.4 },
    ]),
    // the arm finds his neck whatever size the two of them are
    grips: [{ who: 'a', on: 'd', limb: 'arm', side: 'r', at: ['neck_01', -0.3, -0.04, 0.1], pole: [-0.2, -1, -0.2], from: 1.95, full: HIT, hold: HIT + 0.04, to: HIT + 0.2 }],
    hits: [{ t: HIT, hard: 0.7 }, { t: 2.66, hard: 1 }],
  };
}

export const MOVES = [dropkick(), german(), lariat()];
