import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import * as three from 'three';
import { readMove } from '../src/data/moveFile/check';
import type { Move } from '../src/data/moveFile/move';
import { momentAt } from '../src/data/moveFile/sample';
import { dot, type Vec } from '../src/data/moveFile/vec';
import { poseAt, type Men } from '../src/scenes/three/fromFile/pose';
import { partAt } from '../src/scenes/three/fromFile/parts';
import { dragPoint, selectionAt, type Selection } from '../tools/moves/editorEdit';
import {
  blendPointEdit,
  blendWeights,
  turnEdit,
  type EditScope,
  type PointSelection,
} from '../tools/moves/editorBlend';
import { plantProblems } from '../src/data/moveFile/plants';
import { assembleDraft, copyDraft, hitOf, rowsOf, type Assembly, type Identity } from '../tools/moves/editorCreate';
import { poseLibrary } from '../tools/moves/editorPoseLibrary';
import { propAt } from '../tools/moves/editorStageData';
import { meshMeasure, resultBounds } from '../tools/moves/editorBounds';
import { rig } from './support/rig';

function fixture(): Move {
  const checked = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!checked.ok) throw new Error(checked.problems.join('\n'));
  return checked.move;
}
const scale = { spread: 1, height: 1, corner: -1.5 };
const identity = (move: Move): Identity => ({
  id: 'new_guard_move',
  name: 'New guard move',
  category: move.category,
  rules: { ...move.rules, stamina: 20 },
});
function assembly(move: Move): Assembly {
  const hit = hitOf(move),
    keys = hit.poses;
  return {
    pieces: [
      { source: move, from: keys[0].id, to: keys[2].id },
      { source: move, from: keys[2].id, to: keys.at(-1)!.id },
    ],
    impact: { piece: 1, pose: hit.impact!.pose },
    sound: 'slam',
    held: null,
    attackerEnds: hit.attackerEnds,
    defenderEnds: hit.defenderEnds,
    joinSeconds: 0.3,
  };
}

describe('move loading and playback sampling', () => {
  test('every authored ease and the clamped ends of a result are honoured', () => {
    const move = fixture(),
      hit = hitOf(move);
    const between = (id: string) => {
      const i = hit.poses.findIndex((p) => p.id === id);
      return { from: hit.poses[i - 1], to: hit.poses[i], at: (hit.poses[i - 1].seconds + hit.poses[i].seconds) / 2 };
    };
    const slowed = between('lift'),
      sped = between('impact');
    const slow = momentAt(move, hit, slowed.at, 'medium', 'medium');
    expect(slow.from.attacker).toEqual(slowed.from.attacker);
    expect(slow.to.attacker).toEqual(slowed.to.attacker);
    expect(slow.share).toBeCloseTo(0.75);
    expect(momentAt(move, hit, sped.at, 'medium', 'medium').share).toBeCloseTo(0.25);
    expect(momentAt(move, hit, -1, 'medium', 'medium').share).toBe(0);
    expect(momentAt(move, hit, 30, 'medium', 'medium').share).toBe(1);
    const single = { ...hit, poses: [hit.poses[0]] };
    expect(momentAt(move, single, 5, 'medium', 'medium')).toMatchObject({ share: 0 });
  });

  test('a prop follows the chosen hand and holds its last angle past the span', () => {
    const move = fixture(),
      hit = hitOf(move),
      poses = hit.poses,
      men: Men = { attacker: rig(), defender: rig() };
    poseAt(men, (t) => momentAt(move, hit, t, 'medium', 'medium'), poses[1].seconds, move.category);
    for (const hand of ['left', 'right'] as const) {
      const prop = {
        id: 'prop_' + hand,
        item: 'chair',
        who: 'attacker' as const,
        hand,
        fromPose: poses[1].id,
        toPose: poses[2].id,
        angles: [{ id: poses[1].id, points: { forward: 1, up: 0, right: 0 } }],
      };
      expect(propAt(men, hit, prop, poses[0].seconds)).toBeUndefined();
      expect(propAt(men, hit, prop, poses[2].seconds + 0.001)).toBeUndefined();
      const first = propAt(men, hit, prop, poses[1].seconds);
      const last = propAt(men, hit, prop, poses[2].seconds);
      expect(first?.grip).toEqual(partAt(men.attacker, hand === 'left' ? 'left_hand' : 'right_hand', [0, 0, 0]));
      expect(dot(first!.points, last!.points)).toBeCloseTo(1);
    }
  });

  test('an invalid pose, prop or hold reference is rejected with a named problem', () => {
    const file = fixture(),
      hit = hitOf(file),
      poses = hit.poses;
    hit.heldPose = 'missing_release';
    hit.props.push({
      id: 'span',
      item: 'chair',
      who: 'attacker',
      hand: 'left',
      fromPose: poses[1].id,
      toPose: poses[2].id,
      angles: [{ id: poses[3].id, points: { forward: 1, up: 0, right: 0 } }],
    });
    hit.props.push({
      id: 'backwards',
      item: 'chair',
      who: 'attacker',
      hand: 'left',
      fromPose: poses[2].id,
      toPose: poses[1].id,
      angles: [],
    });
    const found = (readMove(file) as { ok: false; problems: string[] }).problems.join('\n');
    expect(found).toContain('there is no pose called "missing_release"');
    expect(found).toContain('angle pose "' + poses[3].id + '" is not between fromPose and toPose');
    expect(found).toContain('toPose "' + poses[1].id + '" comes before fromPose "' + poses[2].id + '"');

    const splash = readMove(JSON.parse(readFileSync('moves/shove_him_off.json', 'utf8')));
    if (!splash.ok) throw new Error(splash.problems.join('\n'));
    for (const change of [{ category: 'grapple' }, { rules: { ...splash.move.rules, foe: ['standing'] } }]) {
      const wrong = readMove({ ...splash.move, ...change });
      expect(wrong.ok ? '' : wrong.problems.join('\n')).toContain(
        'category "toprope" and foe "on_top_rope" go together'
      );
    }
  });
});

describe('editor drag and blend guards', () => {
  test('dragging a corner-start diver keeps its corner scaling and origin', () => {
    const read = readMove(JSON.parse(readFileSync('moves/top_rope_splash.json', 'utf8')));
    if (!read.ok) throw new Error(read.problems.join('\n'));
    const move = read.move,
      result = move.results[0],
      pose = result.poses[0];
    const s: Selection = {
      result: result.id,
      pose: pose.id,
      who: 'attacker',
      handle: 'hips',
      sizes: ['medium', 'medium'],
      pairingOnly: false,
    };
    const moved = dragPoint(move, s, [-1.5, 2, 0.2], scale, false);
    expect(moved.results[0].poses[0].attacker.hips).toEqual({
      from: 'corner',
      forward: 0,
      up: 2,
      right: 0.2,
    });
    const men = { attacker: rig(), defender: rig() };
    poseAt(men, (t) => momentAt(moved, moved.results[0], t, 'medium', 'medium'), 0, moved.category);
    const pelvis = men.attacker.at('pelvis');
    expect(pelvis[0]).toBeCloseTo(-1.5, 5);
    expect(pelvis[1]).toBeCloseTo(2, 5);
    expect(pelvis[2]).toBeCloseTo(0.2, 5);
  });

  test('repeated pairing-only drags replace their override and never touch the base pose', () => {
    const move = fixture(),
      result = move.results[0],
      pose = result.poses[0];
    const s: Selection = {
      result: result.id,
      pose: pose.id,
      who: 'attacker',
      handle: 'leftHand',
      sizes: ['small', 'huge'],
      pairingOnly: true,
    };
    const first = dragPoint(move, s, [0.4, 1.2, 0.1], scale, true);
    const second = dragPoint(first, s, [0.5, 1.3, 0.2], scale, true);
    expect(second.results).toEqual(move.results);
    const matching = second.sizeOverrides.filter(
      (o) => o.pose === pose.id && o.who === 'attacker' && o.attackerSize === 'small' && o.defenderSize === 'huge'
    );
    expect(matching).toHaveLength(1);
    expect(selectionAt(second, s).man.leftHand.target).toMatchObject({
      kind: 'space',
      forward: 0.5,
      up: 1.3,
      right: 0.2,
    });
    expect(first.sizeOverrides.length).toBe(move.sizeOverrides.length + 1);
    expect(second.sizeOverrides.length).toBe(first.sizeOverrides.length);
    expect(() =>
      selectionAt(move, {
        ...s,
        pose: 'not_a_pose',
        pairingOnly: false,
      })
    ).toThrow('Select a key pose first');
  });

  test('blend limits and turns reject bad values without mutating the input', () => {
    const move = fixture(),
      scope: EditScope = {
        result: 'hit',
        pose: 'lift',
        who: 'attacker',
        sizes: ['medium', 'medium'],
        pairingOnly: false,
      };
    expect(() => blendWeights(move, scope, { before: -1, after: 0 })).toThrow('Invalid blend range');
    expect(() => blendWeights(move, scope, { before: NaN, after: 0 })).toThrow('Invalid blend range');
    expect(turnEdit(move, scope, 'facing', 0, { before: 0, after: 0 })).toBe(move);
    const hot = structuredClone(move);
    hitOf(hot).poses.find((p) => p.id === 'lift')!.attacker.facing = 1070;
    const before = JSON.stringify(hot);
    expect(() => turnEdit(hot, scope, 'facing', 20, { before: 0, after: 0 })).toThrow(/1080/);
    expect(JSON.stringify(hot)).toBe(before);
  });

  test('blending a raised foot downwards never quietly plants a neighbouring foot', () => {
    const old = fixture(),
      hit = hitOf(old),
      poses = hit.poses,
      lift = poses.findIndex((p) => p.id === 'lift');
    for (const p of poses) {
      p.attacker.leftFoot.target = { kind: 'space', from: 'start', forward: 0, up: 0.02, right: 0 };
      p.attacker.leftFoot.slides = 'yes';
    }
    poses[lift].attacker.leftFoot.target = { kind: 'space', from: 'start', forward: 0, up: 0.2, right: 0 };
    const changed = structuredClone(old);
    changed.results[0].poses[lift].attacker.leftFoot.target = {
      kind: 'space',
      from: 'start',
      forward: 0.1,
      up: 0,
      right: 0,
    };
    const point: PointSelection = {
      result: 'hit',
      pose: 'lift',
      who: 'attacker',
      handle: 'leftFoot',
      sizes: ['medium', 'medium'],
      pairingOnly: false,
    };
    const blended = blendPointEdit(old, changed, point, { before: 0.45, after: 0.45 });
    const apex = blended.results[0].poses[poses.findIndex((p) => p.id === 'apex')].attacker.leftFoot.target;
    expect(apex).toEqual({ kind: 'space', from: 'start', forward: 0, up: 0.02, right: 0 });
  });
});

test('a planted foot may roll to a new part but not creep away', () => {
  const move = fixture(),
    hit = hitOf(move),
    poses = hit.poses;
  const set = (index: number, forward: number, touches: 'sole' | 'toes' | 'heel' | 'instep') => {
    poses[index].attacker.leftFoot.target = { kind: 'space', from: 'start', forward, up: 0, right: 0 };
    poses[index].attacker.leftFoot.touches = touches;
    poses[index].attacker.leftFoot.slides = 'no';
  };
  for (const p of poses) {
    p.attacker.leftFoot.target = { kind: 'space', from: 'start', forward: 0, up: 0, right: 0 };
    p.attacker.leftFoot.touches = 'sole';
    p.attacker.leftFoot.slides = 'no';
  }
  set(2, 0.2, 'toes');
  set(3, 0.2, 'toes');
  expect(plantProblems(move).filter((line) => line.includes('attacker.leftFoot'))).toEqual([]);

  const lifted = structuredClone(move);
  lifted.results[0].poses[2].attacker.leftFoot.target = {
    kind: 'space',
    from: 'start',
    forward: 0.9,
    up: 0.4,
    right: 0,
  };
  expect(plantProblems(lifted).filter((line) => line.includes('attacker.leftFoot'))).toEqual([]);

  const creeping = structuredClone(move);
  creeping.results[0].poses[3].attacker.leftFoot.target = {
    kind: 'space',
    from: 'start',
    forward: 0.26,
    up: 0,
    right: 0,
  };
  expect(plantProblems(creeping).join('\n')).toContain('attacker.leftFoot slides');
});

describe('editor authoring and framing guards', () => {
  test('impossible assemblies, backwards ranges and unnamed copies are named errors', () => {
    const move = fixture(),
      base = assembly(move);
    expect(() => assembleDraft(identity(move), { ...base, pieces: [] })).toThrow('Add a move piece');
    expect(() => assembleDraft(identity(move), { ...base, joinSeconds: 0 })).toThrow('positive time');
    expect(() => assembleDraft(identity(move), { ...base, joinSeconds: NaN })).toThrow('positive time');
    expect(() => rowsOf({ source: move, from: 'impact', to: 'lift' })).toThrow('forward time');
    expect(() => copyDraft(move, { ...identity(move), name: '   ' })).toThrow('Give the new move a name');
    const built = assembleDraft(identity(move), base);
    expect(readMove(built).ok).toBe(true);
    expect(built.status).toBe('draft');
  });

  test('pose library search matches words across underscores and ignores duplicates by source id', () => {
    const move = fixture();
    expect(poseLibrary([move, move], 'body slam lift').map((p) => p.from)).toEqual(['lift']);
    expect(poseLibrary([move], 'step in').map((p) => p.from)).toEqual(['step_in']);
    expect(poseLibrary([move], 'LIFT')).toHaveLength(1);
  });

  test('the framing envelope samples between keys, and mesh measuring uses real box corners', () => {
    const move = fixture(),
      hit = hitOf(move),
      men = { attacker: rig(), defender: rig() };
    const samples: Vec[] = [];
    const bounds = resultBounds(men, move, hit, ['medium', 'medium'], (posed) => {
      const point = posed.attacker.at('pelvis');
      samples.push(point);
      return [point];
    });
    expect(samples).toHaveLength(hit.poses.length + (hit.poses.length - 1) * 3);
    expect(bounds.every((p) => p.every(Number.isFinite))).toBe(true);

    const holder = new three.Group();
    holder.add(new three.Mesh(new three.BoxGeometry(1, 2, 3), new three.MeshBasicMaterial()));
    const modelled = { attacker: { holder }, defender: { holder: new three.Group() } } as unknown as Men;
    const points = meshMeasure(three)(modelled);
    expect(points).toHaveLength(8);
    expect(Math.min(...points.map((p) => p[0]))).toBeCloseTo(-0.5, 5);
    expect(Math.max(...points.map((p) => p[1]))).toBeCloseTo(1, 5);
    expect(Math.max(...points.map((p) => p[2]))).toBeCloseTo(1.5, 5);
    expect(() => meshMeasure({})).toThrow('Three could not measure rendered models');
  });
});
