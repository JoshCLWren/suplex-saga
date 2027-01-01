import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { retainedEvidence, trackedGeneratedArtifacts } from '../scripts/check-generated-artifacts.mjs';

describe('generated output remains out of Git', () => {
  it('rejects builds and generated media without rejecting receipt text, original art or runtime assets', () => {
    const outputs = [
      'dist/bundle.js',
      'vercel-output/index.html',
      'tools/move-editor/dist/index.html',
      'tools/playtest/shots/phone.png',
      'docs/evidence/new/after.GIF',
      'docs/evidence/new/clip.mp4',
      'docs/evidence/new/model.glb',
      'docs/evidence/move-review-gifs/review.html',
    ];
    expect(
      trackedGeneratedArtifacts([
        ...outputs,
        'docs/evidence/new/README.md',
        'docs/evidence/new/receipt.json',
        'assets/3d/source-quality/wrestler.glb',
        'assets/sprites/parts/original.png',
        ...retainedEvidence,
      ])
    ).toEqual(outputs);
  });
  it('keeps legacy playback fixtures and only explicitly retained visual/source inputs', () => {
    const positions = JSON.parse(readFileSync(new URL('../tools/blender/positions.json', import.meta.url), 'utf8'));
    const pieces = JSON.parse(readFileSync(new URL('../tools/move-chain/pieces.json', import.meta.url), 'utf8'));
    const clips = [...Object.values(positions), ...Object.values(pieces.moves)].flatMap((entry) =>
      entry.clip ? [entry.clip] : []
    );
    expect(clips.every((clip) => retainedEvidence.includes(clip))).toBe(true);
    expect(clips.every((clip) => existsSync(new URL('../' + clip, import.meta.url)))).toBe(true);
    expect(trackedGeneratedArtifacts(['docs/evidence/blender/future-render.gif'])).toEqual([
      'docs/evidence/blender/future-render.gif',
    ]);
  });
});
