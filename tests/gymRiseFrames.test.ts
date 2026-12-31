import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { GYM_SHEET_FRAMES } from '../src/scenes/three/gymSheetFrames';
import { settleFrame } from '../src/scenes/stage/settle';
import { DOLL_FRAME_W, DOLL_FRAME_H, POSE, dollFrameOrigin } from '../src/systems/paperDoll';
import { SOURCE_QUALITY_MODELS } from '../src/data/sourceQualityModels';
import { opaquePngPixels } from './support/pngAlpha';

test('every rise and fall support frame is published by the gym sheet', () => {
  for (const share of [0, 0.44, 0.45, 0.69, 0.7, 1]) {
    for (const faceDown of [true, false]) {
      expect(GYM_SHEET_FRAMES).toContain(settleFrame('rise', share, faceDown));
      expect(GYM_SHEET_FRAMES).toContain(settleFrame('fall', share, faceDown));
    }
  }
});

test.each(SOURCE_QUALITY_MODELS)('$name cached gym sheet includes actual seated-rise pixels', ({ gymSheet }) => {
  const [x, y] = dollFrameOrigin(POSE.SIT);
  expect(opaquePngPixels(readFileSync(gymSheet), x, y, DOLL_FRAME_W, DOLL_FRAME_H)).toBeGreaterThan(1000);
});
