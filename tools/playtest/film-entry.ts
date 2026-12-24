/** Draws moves as filmstrips, using the same data and art the match does. See film.mjs. */
import { MOVES, moveLength, sampleMove, type RingAnchors } from '../../src/data/moves';
import { WRESTLER_TEMPLATES } from '../../src/data/roster';
import { DOLL_ASSETS, registerDollImage } from '../../src/systems/paperDoll';
import { drawHeldWeapon } from '../../src/systems/weaponArt';
import { drawFrame, makePuppet } from '../move-editor/puppets';

const RING: RingAnchors = { nearRope: -2.3, farRope: 1.5, post: -2.45, postY: 0.62 };
const W = 400, H = 330, COLUMNS = 4;

async function film(ids: string[]): Promise<void> {
  await Promise.all([...DOLL_ASSETS, ['doll_weapons', 'assets/sprites/doll/weapons.webp'] as const].map(async ([key, url]) => {
    const i = new Image();
    i.src = '/' + url;
    await i.decode();
    registerDollImage(key, i);
  }));
  const men = Object.values(WRESTLER_TEMPLATES).filter((w) => w.appearance.build === 'average');
  const a = makePuppet({ ...men[0].appearance, primaryColor: '#d62828' });
  const d = makePuppet({ ...men[1].appearance, primaryColor: '#1d4ed8' });
  for (const id of ids) {
    const move = MOVES.get(id);
    if (!move) throw new Error(`No move ${id}`);
    // every key, and the middle of every gap long enough to show travel
    const times = [...new Set(move.keys.flatMap((k, i) => {
      const next = move.keys[i + 1];
      return next && next.t - k.t > 60 ? [k.t, Math.round((k.t + next.t) / 2)] : [k.t];
    }))];
    const c = document.createElement('canvas');
    c.id = id;
    c.width = W * COLUMNS;
    c.height = H * Math.ceil(times.length / COLUMNS);
    document.body.append(c);
    const x = c.getContext('2d')!;
    times.forEach((t, n) => {
      const ox = (n % COLUMNS) * W, oy = Math.floor(n / COLUMNS) * H;
      const frame = sampleMove(move.keys, t, RING);
      const centre = (frame.a.x + frame.d.x) / 2;
      const stage = { x: ox + W / 2 - centre * 110, y: oy + H - 40, unit: 110 };
      x.save();
      x.beginPath();
      x.rect(ox, oy, W, H);
      x.clip();
      x.fillStyle = '#1b2036';
      x.fillRect(ox, oy, W, H);
      x.fillStyle = '#cfd5e2';
      x.fillRect(ox, stage.y, W, H);
      drawFrame(x, a, d, frame, stage, () => {
        if (move.group === 'weapon') drawHeldWeapon(x, move.name, frame.a, frame.w, 1, stage);
      });
      x.fillStyle = '#fff';
      x.font = '16px sans-serif';
      x.fillText(`${id}  ${t}/${moveLength(move.keys)}ms  a:${frame.a.p} d:${frame.d.p}`, ox + 6, oy + 18);
      x.strokeStyle = '#000';
      x.strokeRect(ox, oy, W, H);
      x.restore();
    });
  }
}
(window as unknown as { film: typeof film }).film = film;
