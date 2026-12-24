/** Measures where two men fail to touch, float or sink, in every move. See contact.mjs. */
import { MOVES, moveLength, sampleMove, type BodyPose, type RingAnchors } from '../../src/data/moves';
import { WRESTLER_TEMPLATES } from '../../src/data/roster';
import { DOLL_ASSETS, registerDollImage } from '../../src/systems/paperDoll';
import { drawHeldWeapon } from '../../src/systems/weaponArt';
import { drawBody, makePuppet, type Puppet, type Stage } from '../move-editor/puppets';

const RING: RingAnchors = { nearRope: -2.3, farRope: 1.5, post: -2.45, postY: 0.62 };
const UNIT = 100, W = 900, H = 560, FLOOR = 440, CELL = 3, STEP = 30;

async function audit(ids: string[]): Promise<string[]> {
  await Promise.all([...DOLL_ASSETS, ['doll_weapons', 'assets/sprites/doll/weapons.webp'] as const].map(async ([key, url]) => {
    const i = new Image();
    i.src = '/' + url;
    await i.decode();
    registerDollImage(key, i);
  }));
  const man = Object.values(WRESTLER_TEMPLATES).find((w) => w.appearance.build === 'average')!;
  const puppet = makePuppet(man.appearance);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  const stage: Stage = { x: W / 2, y: FLOOR, unit: UNIT };
  const mask = (draw: () => void) => {
    x.clearRect(0, 0, W, H);
    draw();
    const data = x.getImageData(0, 0, W, H).data;
    const cells = new Set<number>();
    let low = -Infinity;
    for (let py = 0; py < H; py += CELL) {
      for (let px = 0; px < W; px += CELL) {
        if (data[(py * W + px) * 4 + 3] < 128) continue;
        cells.add((py / CELL) * 1000 + px / CELL);
        low = Math.max(low, py);
      }
    }
    return { cells, height: (FLOOR - low) / UNIT };
  };
  /** Nearest distance between two silhouettes, in body heights; 0 when they overlap. */
  const gap = (a: Set<number>, b: Set<number>) => {
    for (let r = 0; r <= 12; r++) {
      for (const v of a) {
        for (let dy = -r; dy <= r; dy++) {
          const dx = r - Math.abs(dy);
          if (b.has(v + dy * 1000 + dx) || b.has(v + dy * 1000 - dx)) return (r * CELL) / UNIT;
        }
      }
    }
    return 1;
  };
  const out: string[] = [];
  for (const id of ids.length ? ids : [...MOVES.keys()]) {
    const move = MOVES.get(id)!;
    const bad = new Map<string, { from: number; to: number; worst: number }[]>();
    const note = (what: string, t: number, size: number) => {
      const spans = bad.get(what) ?? [];
      const last = spans[spans.length - 1];
      if (last && t - last.to <= STEP) Object.assign(last, { to: t, worst: Math.max(last.worst, size) });
      else spans.push({ from: t, to: t, worst: size });
      bad.set(what, spans);
    };
    const look = (t: number) => {
      const f = sampleMove(move.keys, t, RING);
      const body = (b: BodyPose, side: 1 | -1) => () => drawBody(x, puppet, b, side, stage);
      const a = mask(body(f.a, 1));
      const d = mask(body(f.d, -1));
      const weapon = move.group === 'weapon' ? mask(() => drawHeldWeapon(x, move.name, f.a, f.w, 1, stage)) : null;
      return { f, a, d, apart: gap(a.cells, d.cells), reach: weapon ? gap(weapon.cells, d.cells) : 1 };
    };
    const onPost = (t: number) => move.keys.some((k) => k.a.at === 'post' && Math.abs(k.t - t) < 320);
    for (let t = 0; t <= moveLength(move.keys); t += STEP) {
      const s = look(t);
      for (const who of ['a', 'd'] as const) {
        const me = s[who];
        if (me.height < -0.12) note(`${who} sinks into the mat`, t, -me.height);
        if (me.height > 0.15 && s.apart > 0.06 && !(who === 'a' && onPost(t))) note(`${who} floats, touching nothing`, t, me.height);
      }
      if (/grip|headlock|sitpull/.test(s.f.a.p) && s.apart > 0.05) note('a grips thin air', t, s.apart);
    }
    for (const k of move.keys) {
      if (k.fx !== 'hit' && k.fx !== 'slam') continue;
      const s = look(k.t);
      if (k.fx === 'hit' && Math.min(s.apart, s.reach) > 0.05) note('blow misses', k.t, Math.min(s.apart, s.reach));
      if (k.fx === 'slam' && s.d.height > 0.15 && s.a.height > 0.15) note('slam lands in the air', k.t, s.d.height);
    }
    const lines = [...bad].flatMap(([what, spans]) => spans
      // a throw or a jump leaves a man in the air for a moment; only a long one reads as floating
      .filter((s) => !what.includes('floats') || s.to - s.from >= 210)
      .map((s) => `${what} ${s.from}-${s.to}ms (${s.worst.toFixed(2)})`));
    if (lines.length) out.push(`${move.group} ${id}: ${lines.join('; ')}`);
  }
  return out;
}
(window as unknown as { audit: typeof audit }).audit = audit;
