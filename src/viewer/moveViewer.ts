import type Phaser from 'phaser';
import { MOVES } from '../data/moves';
import { gameState } from '../systems/gameState';
import type { BodyBuild } from '../types';
import { hasBefore, performMove, type Version } from './performMove';

const BUILDS: BodyBuild[] = ['lean', 'average', 'heavyweight', 'giant'];
type Vote = Partial<Record<BodyBuild, string>> & { note?: string };

/** The page behind `#moves`: every move, live in the ring, with a vote on each body. */
export async function openMoveViewer(game: Phaser.Game, startMatch: () => void): Promise<void> {
  // nothing done here may reach the owner's saved game
  gameState.saveNow = async () => {};
  document.getElementById('title-overlay')!.classList.add('hidden');
  startMatch();
  const scene = () => game.scene.getScene('BattleScene') as any;
  const until = async (done: () => boolean) => {
    while (!done()) await new Promise((r) => setTimeout(r, 100));
  };
  await until(() => scene()?.phase === 'intro');
  scene().ringBell();
  await until(() => scene().phase === 'player_menu');
  document.getElementById('ui-root')!.style.display = 'none';

  // the repainted moves first: those are the ones with something to choose between
  const moves = [...MOVES.values()].sort((a, b) => Number(hasBefore(b.id)) - Number(hasBefore(a.id)));
  const votes: Record<string, Vote> = {};
  try {
    Object.assign(votes, JSON.parse(localStorage.getItem('move_votes') || '{}'));
  } catch {}
  let db: any = null;
  let status = '';
  const voted = (i: number) => BUILDS.every((b) => votes[moves[i].id]?.[b]);
  const firstOpen = () => Math.max(0, moves.findIndex((_, i) => !voted(i)));
  let at = firstOpen();
  /** Set while he is being asked about one body at a time. */
  let only: number | null = null;

  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;flex-direction:column;gap:8px;background:#0f1226;color:#eef1ff;border-top:2px solid #323a6b;padding:12px 14px calc(12px + env(safe-area-inset-bottom));font:16px/1.3 system-ui,sans-serif';
  const caption = document.createElement('div');
  caption.style.cssText =
    'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:50;background:#000c;color:#ffd447;border-radius:8px;padding:6px 14px;font:800 20px system-ui,sans-serif;text-transform:uppercase;white-space:nowrap';
  document.body.append(panel, caption);

  const el = (tag: string, text: string, css: string) => {
    const e = document.createElement(tag);
    e.textContent = text;
    e.style.cssText = css;
    return e;
  };
  const choice = (text: string, click: () => void, on = false) => {
    const b = el('button', text, `font:700 17px system-ui;padding:14px;border-radius:10px;border:1px solid #323a6b;cursor:pointer;text-align:left;background:${on ? '#ffd447' : '#283060'};color:${on ? '#1b1500' : '#eef1ff'}`);
    b.onclick = click;
    return b;
  };

  // The ring plays by itself, round and round: nothing to press to see a move
  let round = 0;
  const loop = async () => {
    for (let n = 0; ; n++) {
      const mine = round;
      const m = moves[at];
      const builds = only === null ? BUILDS : [BUILDS[only]];
      const versions: Version[] = hasBefore(m.id) ? ['today', 'before'] : ['today'];
      const shots = builds.flatMap((b) => versions.map((v) => [b, v] as const));
      const [body, version] = shots[n % shots.length];
      caption.textContent = versions.length > 1 ? `${version === 'today' ? 'A' : 'B'} · ${body}` : body;
      await performMove(scene(), m.id, [body, body], version);
      await new Promise((r) => setTimeout(r, 700));
      if (mine !== round) n = -1;
    }
  };

  let queue = Promise.resolve();
  const save = (id: string) => {
    const data = JSON.parse(JSON.stringify(votes[id]));
    try {
      localStorage.setItem('move_votes', JSON.stringify(votes));
    } catch {}
    queue = queue.then(async () => {
      try {
        if (!db) throw new Error('no database');
        await db.doc('votes/' + id).set(data);
        status = '';
      } catch {
        status = 'Not saved where Claude can read it.';
      }
      draw();
    });
  };

  const move_to = (i: number) => {
    at = (i + moves.length) % moves.length;
    only = null;
    round++;
    draw();
  };

  const answer = (value: string) => {
    const id = moves[at].id;
    votes[id] ??= {};
    for (const b of only === null ? BUILDS : [BUILDS[only]]) votes[id][b] = value;
    save(id);
    if (only !== null && only < BUILDS.length - 1) {
      only++;
      round++;
      draw();
    } else move_to(at + 1);
  };

  function draw(): void {
    const m = moves[at];
    const v = votes[m.id] ?? {};
    const both = hasBefore(m.id);
    const options: [string, string][] = both
      ? [['today', 'A: keep what is there now'], ['before', 'B: go back to the old one'], ['bad', 'Both are bad']]
      : [['today', 'Keep it'], ['bad', 'It is bad, fix it']];
    const shown = only === null ? BUILDS : [BUILDS[only]];
    const head = el('div', '', 'display:flex;justify-content:space-between;align-items:center;color:#a9b0d6;font-size:14px');
    const back = el('button', '‹ Back', 'background:none;border:0;color:#a9b0d6;font:14px system-ui;cursor:pointer;padding:4px 0');
    back.onclick = () => move_to(at - 1);
    head.append(back, el('span', `${at + 1} of ${moves.length}${status ? ' · ' + status : ''}`, ''));
    const question = `${m.name}${only === null ? '' : ` (${BUILDS[only]})`}: ${both ? 'which one?' : 'keep it?'}`;
    panel.replaceChildren(
      head,
      el('div', question, 'font-weight:800;font-size:19px'),
      ...options.map(([key, label]) => choice(label, () => answer(key), shown.every((b) => v[b] === key))),
      ...(only === null
        ? [choice('Depends on the body', () => {
            only = 0;
            round++;
            draw();
          })]
        : [])
    );
  }

  draw();
  void loop();

  db = await (window as any).claude?.use('db');
  if (!db) return;
  try {
    const snap = await db.collection('votes').get();
    for (const d of snap.docs) votes[d.id] = { ...d.data() };
    move_to(firstOpen());
  } catch {
    status = 'Could not load saved votes.';
    draw();
  }
}
