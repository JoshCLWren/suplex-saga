// Escape and X close the open modal; the double-cross popup declines its match instead of reopening.
import { sound } from '../systems/audio';
import type { UIManager } from './UIManager';

export type EscapeUI = Pick<UIManager, 'activeModal' | 'closeModal'>;

export function handleModalEscape(ui: EscapeUI): void {
  if (ui.activeModal === 'double_cross') {
    document.getElementById('btn-decline-double-cross')?.click();
    return;
  }
  if (ui.activeModal !== 'none') {
    sound.playSfx('sfx_menu_move');
    ui.closeModal();
  }
}
