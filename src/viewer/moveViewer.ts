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

  const moves = [...MOVES.values()];
  const votes: Record<string, Vote> = {};
  try {
    Object.assign(votes, JSON.parse(localStorage.getItem('move_votes') || '{}'));
  } catch {}
  let at = Math.min(moves.length - 1, Number(localStorage.getItem('move_at')) || 0);
  let body: BodyBuild = 'average';
  let foe: BodyBuild | 'same' = 'same';
  let version: Version = 'today';
  let db: any = null;
  let status = '';

  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:0;right:0;bottom:0;height:44vh;overflow-y:auto;z-index:50;background:#0f1226;color:#eef1ff;border-top:2px solid #323a6b;padding:8px 10px calc(10px + env(safe-area-inset-bottom));font:15px/1.3 system-ui,sans-serif';
  document.body.append(panel);

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', css = '') => {
    const e = document.createElement(tag);
    e.textContent = text;
    e.style.cssText = css;
    return e;
  };
  const button = (text: string, on: boolean, click: () => void) => {
    const b = el('button', text, `font:700 14px system-ui;padding:8px 10px;margin:3px;border-radius:8px;border:1px solid #323a6b;cursor:pointer;background:${on ? '#ffd447' : '#283060'};color:${on ? '#1b1500' : '#eef1ff'}`);
    b.setAttribute('aria-pressed', String(on));
    b.onclick = click;
    return b;
  };
  const row = (label: string, ...children: Node[]) => {
    const r = el('div', '', 'display:flex;flex-wrap:wrap;align-items:center');
    r.append(el('span', label, 'min-width:72px;color:#a9b0d6'), ...children);
    return r;
  };

  // one move at a time: a tap while it is playing waits for it to finish
  let busy = false;
  let again = false;
  const play = async () => {
    if (busy) return void (again = true);
    busy = true;
    do {
      again = false;
      await performMove(scene(), moves[at].id, [body, foe === 'same' ? body : foe], version);
    } while (again);
    busy = false;
  };

  let queue = Promise.resolve();
  const save = (id: string) => {
    const data = JSON.parse(JSON.stringify(votes[id]));
    try {
      localStorage.setItem('move_votes', JSON.stringify(votes));
    } catch {}
    queue = queue.then(async () => {
      if (!db) status = 'Saved in this browser only, so Claude cannot read it.';
      else {
        try {
          await db.doc('votes/' + id).set(data);
          status = 'Saved';
        } catch {
          status = 'That vote did not save. Tap it again.';
        }
      }
      draw();
    });
  };
  const vote = (builds: BodyBuild[], value: string) => {
    const id = moves[at].id;
    votes[id] ??= {};
    for (const b of builds) votes[id][b] = value;
    save(id);
    draw();
  };
  const voted = (i: number) => BUILDS.every((b) => votes[moves[i].id]?.[b]);
  const go = (i: number) => {
    at = (i + moves.length) % moves.length;
    version = 'today';
    status = '';
    try {
      localStorage.setItem('move_at', String(at));
    } catch {}
    draw();
    void play();
  };

  function draw(): void {
    const m = moves[at];
    const v = votes[m.id] ?? {};
    const both = hasBefore(m.id);
    const options: [string, string][] = both
      ? [['today', "Keep today's"], ['before', 'Use the one before'], ['bad', 'Both bad']]
      : [['today', 'Good'], ['bad', 'Bad, fix it']];

    const jump = el('select', '', 'flex:1;font:inherit;padding:8px;background:#1a1f3d;color:#eef1ff;border-radius:8px');
    moves.forEach((x, i) => jump.add(new Option(`${voted(i) ? '✓ ' : ''}${i + 1}. ${x.name}`, String(i))));
    jump.value = String(at);
    jump.onchange = () => go(Number(jump.value));
    const nav = el('div', '', 'display:flex;align-items:center');
    nav.append(button('◀', false, () => go(at - 1)), jump, button('▶', false, () => go(at + 1)));

    const bodyButtons = BUILDS.map((b) =>
      button(`${v[b] ? '✓ ' : ''}${b}`, body === b, () => {
        body = b;
        draw();
        void play();
      })
    );
    const foeButtons = (['same', ...BUILDS] as const).map((b) =>
      button(b, foe === b, () => {
        foe = b;
        draw();
        void play();
      })
    );
    const shows = (['today', 'before'] as const).map((ver) =>
      button(ver === 'today' ? 'Today' : 'Before', version === ver, () => {
        version = ver;
        draw();
        void play();
      })
    );
    const note = el('textarea', '', 'width:100%;box-sizing:border-box;margin-top:6px;font:inherit;background:#1a1f3d;color:#eef1ff;border-radius:8px;padding:8px');
    note.rows = 2;
    note.placeholder = 'What is wrong with this move? (optional)';
    note.value = v.note ?? '';
    note.onchange = () => {
      votes[m.id] ??= {};
      votes[m.id].note = note.value;
      save(m.id);
    };

    panel.replaceChildren(
      nav,
      row('Body', ...bodyButtons),
      row('Against', ...foeButtons),
      row('Show', ...(both ? shows : []), button('↻ Replay', false, () => void play())),
      row(`Vote: ${body}`, ...options.map(([key, label]) => button(label, v[body] === key, () => vote([body], key)))),
      row('All bodies', ...options.map(([key, label]) => button(label, BUILDS.every((b) => v[b] === key), () => vote(BUILDS, key)))),
      note,
      el('div', `${moves.filter((_, i) => voted(i)).length} of ${moves.length} moves fully voted. ${status}`, 'color:#a9b0d6')
    );
  }

  draw();
  void play();

  db = await (window as any).claude?.use('db');
  if (!db) return;
  try {
    const snap = await db.collection('votes').get();
    for (const d of snap.docs) votes[d.id] = { ...d.data() };
    draw();
  } catch {
    status = 'Could not load saved votes.';
    draw();
  }
}
