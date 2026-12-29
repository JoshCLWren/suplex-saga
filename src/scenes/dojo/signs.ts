// Keeping the room signs readable: inside the screen at the sides, and never cut in half by the bar at the top.
import type Phaser from 'phaser';
import type { RoomsDojo } from './rooms';
import { SIGN_MARGIN } from './types';

type SignScene = Pick<Phaser.Scene, 'game' | 'scale' | 'cameras'> & Pick<RoomsDojo, 'signs'>;

/** How far a sign may drop to get out from under the top bar before it is put away instead. */
export const SIGN_NUDGE = 72;

/** Where a sign at `y` goes so the bar ending at `hudBottom` does not cover it; null puts it away. */
export function signBelowHud(y: number, height: number, hudBottom: number): number | null {
  const need = hudBottom + SIGN_MARGIN - (y - height / 2);
  if (need <= 0) return y;
  return need <= SIGN_NUDGE ? y + need : null;
}

/** A sign's place on screen, in room coordinates. */
export interface SignBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Pushes signs down so no two visible signs overlap; null keeps a sign hidden. */
export function stackSigns(boxes: Array<SignBox | null>, gap = SIGN_MARGIN): Array<number | null> {
  const placed: Array<{ left: number; right: number; top: number; bottom: number }> = [];
  const out: Array<number | null> = boxes.map(() => null);
  const order = boxes
    .map((box, i) => ({ box, i }))
    .filter((entry): entry is { box: SignBox; i: number } => entry.box !== null)
    .sort((a, b) => a.box.y - b.box.y);
  for (const { box, i } of order) {
    const left = box.x - box.width / 2;
    const right = box.x + box.width / 2;
    let y = box.y;
    let moved = true;
    while (moved) {
      moved = false;
      const top = y - box.height / 2;
      const bottom = y + box.height / 2;
      for (const p of placed) {
        if (left < p.right + gap && right > p.left - gap && top < p.bottom + gap && bottom > p.top - gap) {
          y = p.bottom + gap + box.height / 2;
          moved = true;
          break;
        }
      }
    }
    out[i] = y;
    placed.push({ left, right, top: y - box.height / 2, bottom: y + box.height / 2 });
  }
  return out;
}

/** The lower edge of the top bar, in room coordinates. */
function hudBottomInRoom(dojo: SignScene): number {
  const hud = document.querySelector('.ow-top-stack');
  if (!hud) return -Infinity;
  const canvas = dojo.game.canvas.getBoundingClientRect();
  const cam = dojo.cameras.main;
  const pixels = ((hud.getBoundingClientRect().bottom - canvas.top) * dojo.scale.height) / canvas.height;
  return cam.worldView.top + pixels / cam.zoom;
}

/** The room-coordinate top of the touch controls. They can cover the bottom of the map. */
function controlsTopInRoom(dojo: SignScene): number {
  const controls = [...document.querySelectorAll<HTMLElement>('.touch-action-pad, #thumb-zone:not([hidden])')];
  const canvas = dojo.game.canvas.getBoundingClientRect();
  const cam = dojo.cameras.main;
  return controls.reduce((limit, control) => {
    const box = control.getBoundingClientRect();
    if (!box.height || !box.width) return limit;
    const pixels = ((box.top - canvas.top) * dojo.scale.height) / canvas.height;
    return Math.min(limit, cam.worldView.top + pixels / cam.zoom);
  }, Infinity);
}
/** Lift bottom-edge signs above controls; hide them if no readable spot remains. */
export function signBetweenBars(y: number, height: number, hudBottom: number, controlsTop: number): number | null {
  const top = signBelowHud(y, height, hudBottom);
  if (top === null) return null;
  const clearY = Math.min(top, controlsTop - SIGN_MARGIN - height / 2);
  return clearY - height / 2 >= hudBottom + SIGN_MARGIN ? clearY : null;
}

/** A sign whose place is off the side of the screen waits at that edge with an arrow. */
export function keepSignsInView(dojo: SignScene): void {
  const { left, right } = dojo.cameras.main.worldView;
  const hudBottom = hudBottomInRoom(dojo);
  const controlsTop = controlsTopInRoom(dojo);
  const live: Array<{ text: Phaser.GameObjects.Text; x: number; y: number }> = [];
  const boxes: Array<SignBox | null> = [];
  for (const { text, words, x, y } of dojo.signs) {
    if (!text.active) continue;
    const side = x < left ? -1 : x > right ? 1 : 0;
    text.setText(side < 0 ? `◀ ${words}` : side > 0 ? `${words} ▶` : words);
    const half = text.width / 2 + SIGN_MARGIN;
    const cx = Math.max(Math.min(left + half, right - half), Math.min(x, Math.max(left + half, right - half)));
    const clearY = signBetweenBars(y, text.height, hudBottom, controlsTop);
    live.push({ text, x: cx, y });
    boxes.push(clearY === null ? null : { x: cx, y: clearY, width: text.width, height: text.height });
  }
  const ys = stackSigns(boxes);
  live.forEach(({ text, x, y }, i) => {
    const clearY = ys[i];
    const fits = clearY !== null && clearY + text.height / 2 + SIGN_MARGIN <= controlsTop;
    text
      .setX(x)
      .setVisible(fits)
      .setY(clearY ?? y);
  });
}
