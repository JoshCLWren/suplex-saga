/** One row of seven frames per move, so many moves can be judged at a glance. See sheet.mjs. */
import { MOVES, sampleMove, type BodyPose, type RingAnchors } from '../../src/data/moves';
import { WRESTLER_TEMPLATES } from '../../src/data/roster';
import { DOLL_ASSETS, registerDollImage } from '../../src/systems/paperDoll';
import { drawHeldWeapon } from '../../src/systems/weaponArt';
import { drawBody, makePuppet } from '../move-editor/puppets';

const RING: RingAnchors = { nearRope: -2.3, farRope: 1.5, post: -2.45, postY: 0.62 };
const W = 250, H = 230, UNIT = 92, N = 7;

async function sheet(ids: string[]): Promise<void> {
  await Promise.all([...DOLL_ASSETS, ['doll_weapons', 'assets/sprites/doll/weapons.webp'] as const].map(async ([key, url]) => {
    const i = new Image();
    i.src = '/' + url;
    await i.decode();
    registerDollImage(key, i);
  }));
  const men = Object.values(WRESTLER_TEMPLATES).filter((w) => w.appearance.build === 'average');
  const a = makePuppet({ ...men[0].appearance, primaryColor: '#d62828' });
  const d = makePuppet({ ...men[1].appearance, primaryColor: '#1d4ed8' });
  const c = document.createElement('canvas');
  c.id = 'sheet';
  c.width = W * N;
  c.height = H * ids.length;
  document.body.append(c);
  const x = c.getContext('2d')!;
  ids.forEach((id, row) => {
    const move = MOVES.get(id)!;
    const hits = move.keys.filter((k) => k.fx === 'hit' || k.fx === 'slam').map((k) => k.t);
    const from = move.keys[1]?.t ?? 0;
    const to = Math.min(move.keys[move.keys.length - 1].t, (hits.length ? hits[hits.length - 1] : 1200) + 120);
    for (let n = 0; n < N; n++) {
      // the last column is always the moment of the biggest hit
      const t = n === N - 1 && hits.length ? hits[hits.length - 1] : Math.round(from + ((to - from) * n) / (N - 1));
      const f = sampleMove(move.keys, t, RING);
      const stage = { x: n * W + W / 2 - ((f.a.x + f.d.x) / 2) * UNIT, y: (row + 1) * H - 24, unit: UNIT };
      x.save();
      x.beginPath();
      x.rect(n * W, row * H, W, H);
      x.clip();
      x.fillStyle = '#1b2036';
      x.fillRect(n * W, row * H, W, H);
      x.fillStyle = '#cfd5e2';
      x.fillRect(n * W, stage.y, W, H);
      const order: Array<[typeof a, BodyPose, 1 | -1]> = [[a, f.a, 1], [d, f.d, -1]];
      if (f.front === 'a') order.reverse();
      for (const [p, body, side] of order) {
        drawBody(x, p, body, side, stage);
        if (p === a && move.group === 'weapon') drawHeldWeapon(x, move.name, f.a, f.w, 1, stage);
      }
      x.fillStyle = '#fff';
      x.font = '13px sans-serif';
      x.fillText(n ? `${t}` : `${id} ${t}`, n * W + 4, row * H + 14);
      x.strokeRect(n * W, row * H, W, H);
      x.restore();
    }
  });
}
(window as unknown as { sheet: typeof sheet }).sheet = sheet;
(window as unknown as { ids: () => string[] }).ids = () => [...MOVES.keys()];
