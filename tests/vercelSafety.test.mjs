import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { verifyImmutableAssets } from '../scripts/verify-vercel-cache.mjs';
import { planRetention } from '../scripts/plan-vercel-retention.mjs';

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
const id = 'prj_game';
const project = {
  id,
  name: 'suplex-saga',
  targets: { production: { id: 'dpl_live' } },
};
const row = (uid, created, readyState = 'READY', target = 'production', projectId = id) => ({
  uid,
  created,
  readyState,
  target,
  projectId,
});
const inventory = [
  row('dpl_live', 5),
  row('dpl_previous', 4),
  row('dpl_old', 3),
  row('dpl_error', 6, 'ERROR'),
  row('dpl_preview', 7, 'READY', 'preview'),
  row('dpl_building', 8, 'BUILDING', 'preview'),
];

describe('Vercel retention safety', () => {
  it('keeps live, latest other READY production and all in-progress while selecting only terminal rows', () => {
    const plan = planRetention(id, project, inventory);
    expect(plan.mode).toBe('dry-run');
    expect(plan.rollback).toBe('dpl_previous');
    expect(plan.keep).toEqual(['dpl_building', 'dpl_live', 'dpl_previous']);
    expect(plan.candidates).toEqual(['dpl_old', 'dpl_error', 'dpl_preview']);
  });
  it('keeps every READY production during an unsettled rollout, even if alias points to incoming build', () => {
    const rollout = {
      ...project,
      targets: { production: { id: 'dpl_incoming' } },
    };
    const plan = planRetention(id, rollout, [...inventory, row('dpl_incoming', 9, 'QUEUED')]);
    expect(plan.settled).toBe(false);
    expect(plan.keep).toContain('dpl_old');
    expect(plan.keep).toContain('dpl_live');
    expect(plan.keep).toContain('dpl_previous');
  });
  it('protects unknown states or targets and rejects other project, missing alias/row, duplicate or mixed inventory', () => {
    expect(planRetention(id, project, [...inventory, row('dpl_unknown', 9, 'UNKNOWN')]).keep).toContain('dpl_unknown');
    expect(planRetention(id, project, [...inventory, row('dpl_unknown', 9, 'READY', 'custom')]).keep).toContain(
      'dpl_unknown'
    );
    expect(() => planRetention(id, { ...project, name: 'comic-pile' }, inventory)).toThrow();
    expect(() => planRetention(id, { ...project, id: 'prj_other' }, inventory)).toThrow();
    expect(() => planRetention(id, project, inventory.slice(1))).toThrow();
    expect(() => planRetention(id, project, [...inventory, inventory[0]])).toThrow();
    expect(() => planRetention(id, project, [...inventory, row('dpl_mixed', 0, 'ERROR', null, 'prj_other')])).toThrow();
  });
});

describe('Vercel immutable asset safety', () => {
  it('keeps production-only deploy configuration and proves all current versioned bytes', () => {
    expect(config.git.deploymentEnabled).toEqual({ '**': false, main: true });
    const root = new URL('..', import.meta.url).pathname;
    const verified = verifyImmutableAssets(root, config);
    expect(verified.length).toBeGreaterThanOrEqual(12);
    expect(verified.every((path) => !path.endsWith('.webp'))).toBe(true);
  });
  it('never silently treats a model-keyed portrait, old pack/font or mutable move as immutable', () => {
    const rules = config.headers.filter(({ headers }) => headers.some(({ value }) => value.includes('immutable')));
    const matches = (path) =>
      rules.some(({ source }) => new RegExp('^' + source.replace(':asset(', '(') + '$').test(path));
    for (const path of [
      '/',
      '/index.html',
      '/editor/',
      '/editor/file-editor.js',
      '/dist/bundle.js',
      '/file-moves.json',
      '/moves/body_slam.json',
      '/assets/3d/packs/men0.bin',
      '/assets/fonts/Silkscreen-Regular.ttf',
      '/assets/3d/source-quality/kojiro-sakamoto.9991fdf3.webp',
    ])
      expect(matches(path)).toBe(false);
    for (const path of [
      '/assets/3d/source-quality/kojiro-sakamoto.9991fdf3.glb',
      '/assets/3d/source-quality/kojiro-sakamoto.9991fdf3.gym-564596c7.png',
      '/assets/3d/source-quality/darius-mistry.8996d1cb.referee-c0b470c8.png',
      '/assets/3d/ring/gym-ring-base-7bb35f59.png',
    ])
      expect(matches(path)).toBe(true);
  });
  it('rejects changing bytes under an old immutable path', () => {
    const root = mkdtempSync(join(tmpdir(), 'vercel-cache-'));
    try {
      const dir = join(root, 'assets/3d/source-quality');
      mkdirSync(dir, { recursive: true });
      mkdirSync(join(root, 'assets/3d/ring'), { recursive: true });
      const hash = createHash('sha256').update('first').digest('hex').slice(0, 8);
      const path = join(dir, 'wrestler.' + hash + '.glb');
      writeFileSync(path, 'first');
      expect(verifyImmutableAssets(root, config)).toHaveLength(1);
      writeFileSync(path, 'changed');
      expect(() => verifyImmutableAssets(root, config)).toThrow('Immutable asset bytes');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
