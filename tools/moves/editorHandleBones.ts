import type { partAt } from '../../src/scenes/three/fromFile/parts';
import type { Handle } from './editorEdit';

export const bones: Record<Handle, Parameters<typeof partAt>[1]> = {
  hips: 'hips',
  leftHand: 'left_hand',
  rightHand: 'right_hand',
  leftFoot: 'left_foot',
  rightFoot: 'right_foot',
};
