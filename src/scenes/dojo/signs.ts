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

/** The lower edge of the top bar, in room coordinates. */
function hudBottomInRoom(dojo: SignScene): number {
  const hud = document.querySelector('.ow-top-stack');
  if (!hud) return -Infinity;
  const canvas = dojo.game.canvas.getBoundingClientRect();
  const cam = dojo.cameras.main;
  const pixels = ((hud.getBoundingClientRect().bottom - canvas.top) * dojo.scale.height) / canvas.height;
  return cam.worldView.top + pixels / cam.zoom;
}

/** A sign whose place is off the side of the screen waits at that edge with an arrow. */
export function keepSignsInView(dojo: SignScene): void {
  const { left, right } = dojo.cameras.main.worldView;
  const hudBottom = hudBottomInRoom(dojo);
  for (const { text, words, x, y } of dojo.signs) {
    if (!text.active) continue;
    const side = x < left ? -1 : x > right ? 1 : 0;
    text.setText(side < 0 ? `◀ ${words}` : side > 0 ? `${words} ▶` : words);
    const half = text.width / 2 + SIGN_MARGIN;
    text.setX(Math.max(Math.min(left + half, right - half), Math.min(x, Math.max(left + half, right - half))));
    const clearY = signBelowHud(y, text.height, hudBottom);
    text.setVisible(clearY !== null).setY(clearY ?? y);
  }
}
