import { renderWrestlerFaceCanvas } from '../systems/characterRenderer';
import type { WrestlerAppearance, WrestlerTemplate } from '../types';

interface Talk {
  who: WrestlerTemplate;
  /** Shown instead of the template's own name, for cops who borrow a look. */
  name?: string;
  /** A second man in the picture, facing the first. */
  and?: WrestlerTemplate;
  /** A painted picture to show in place of the faces. */
  stage?: string;
  about: string;
  says: string;
  /** What the game needs you to know that he wouldn't say out loud. */
  note?: string;
  mood?: 'hurt';
  buttons: string;
}

const LETTERS_PER_SECOND = 48;
/** Faces in the current picture, first speaker first. */
let faces: WrestlerAppearance[] = [];
let lastSaid = '';
let typing = 0;

/** A man's face, large, saying one short thing to you, with your answers under it. */
export function talkHtml(t: Talk): string {
  faces = [t.who, ...(t.and ? [t.and] : [])].map((w) => w.appearance);
  const face = (index: number, cls: string) =>
    `<canvas class="talk-face ${cls}" width="780" height="520" data-face="${index}" data-mood="${t.mood ?? ''}"></canvas>`;
  return `
    <div class="modal-backdrop talk-backdrop">
      <div class="talk" role="dialog" aria-label="${t.name ?? t.who.name} is talking to you">
        <div class="talk-stage ${t.and ? 'two' : ''}">${t.stage ?? `${face(0, 'speaker')}${t.and ? face(1, 'other') : ''}`}</div>
        <div class="talk-words">
          <div class="talk-name">${t.name ?? t.who.name}<span>${t.about}</span></div>
          <div class="talk-bubble" aria-label="${t.says.replace(/"/g, '&quot;')}"><p>${t.says}</p></div>
          ${t.note ? `<div class="talk-note">${t.note}</div>` : ''}
          <div class="talk-answers">${t.buttons}</div>
        </div>
      </div>
    </div>
  `;
}

/** Paints the faces and types the line out. A redraw of the same line does not start it over. */
export function startTalking(root: HTMLElement): void {
  cancelAnimationFrame(typing);
  const line = root.querySelector<HTMLElement>('.talk-bubble p');
  if (!line) {
    lastSaid = '';
    return;
  }
  root.querySelectorAll<HTMLCanvasElement>('canvas[data-face]').forEach((c) => {
    const look = faces[Number(c.dataset.face)];
    if (look) renderWrestlerFaceCanvas(c, look, c.dataset.mood === 'hurt');
  });

  const text = line.textContent ?? '';
  const speaker = root.querySelector<HTMLElement>('.talk-face.speaker');
  if (text === lastSaid) return;
  lastSaid = text;
  // The unsaid part stays in place but invisible, so the bubble never changes size
  const said = document.createElement('span');
  const unsaid = document.createElement('span');
  unsaid.style.visibility = 'hidden';
  line.replaceChildren(said, unsaid);
  speaker?.classList.add('talking');
  const start = performance.now();
  const finish = () => {
    cancelAnimationFrame(typing);
    line.textContent = text;
    speaker?.classList.remove('talking');
  };
  const step = (now: number) => {
    const n = Math.floor(((now - start) / 1000) * LETTERS_PER_SECOND);
    if (n >= text.length) return finish();
    said.textContent = text.slice(0, Math.max(0, n));
    unsaid.textContent = text.slice(Math.max(0, n));
    typing = requestAnimationFrame(step);
  };
  step(start);
  line.parentElement?.addEventListener('click', finish);
}
