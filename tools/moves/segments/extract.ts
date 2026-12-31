import { requireSharedPoseClock } from '../../../src/data/moveFile/headTracks';
import { isDeepStrictEqual as equal } from 'node:util';
import type { Move, Pose } from '../../../src/data/moveFile/move';
import { manFields, type Man } from '../../../src/data/moveFile/body';
import type { MoveLibrary, MoveTree, NamedPose, TimelineEntry } from '../treeSpec';
import { phases } from './phases';
import { inheritOneRole } from './actorReuse';

function patch(base: Man, source: Man) {
  const changed: Partial<Man> = {};
  function field(key: string): key is keyof Man {
    return Object.hasOwn(manFields, key);
  }
  function copy<K extends keyof Man>(k: K) {
    if (!equal(base[k], source[k])) changed[k] = source[k];
  }
  for (const key of Object.keys(manFields)) if (field(key)) copy(key);
  return changed;
}
function definition(id: string, p: Pose, base?: { id: string; p: Pose }): NamedPose {
  if (!base) return { kind: 'pose', id, attacker: p.attacker, defender: p.defender };
  return {
    kind: 'inherit',
    id,
    base: base.id,
    attacker: patch(base.p.attacker, p.attacker),
    defender: patch(base.p.defender, p.defender),
  };
}
function key(p: Pose, pose: string): TimelineEntry {
  return { kind: 'key', id: p.id, seconds: p.seconds, ease: p.ease, pose };
}
type Source = {
  lib: MoveLibrary;
  bindings: Map<string, { base: string; slot: string; p: Pose }>;
  refs: Map<string, string>;
};
/** 2 authored reusable families. Template slots take exact per-move overrides; no similar-looking pose is substituted. */
function family(m: Move, moves: readonly Move[]): Source | undefined {
  const guard = m.id === 'quick_jabs' || m.id === 'headbutt';
  const aerial = m.id === 'moonsault' || m.id === 'top_rope_shooting_star_press';
  if (!guard && !aerial) return;
  const prototype = guard ? 'quick_jabs' : 'top_rope_shooting_star_press';
  const source = moves.find((a) => a.id === prototype)?.results.find((r) => r.id === 'hit');
  const target = m.results.find((r) => r.id === 'hit');
  if (!source || !target) return;
  requireSharedPoseClock(source);
  requireSharedPoseClock(target);
  const lib: MoveLibrary = { format: 'move-library/1', poses: [], segments: [] };
  const bindings: Source['bindings'] = new Map(),
    refs: Source['refs'] = new Map();
  // Key equality includes ordering, time and easing. Divergent sections remain separate rather than retimed.
  const prefix = guard ? 'guard' : 'aerial';
  const groups = guard ? [{ name: 'entry', keys: source.poses.slice(0, 1) }] : phases(prototype, source);
  for (const g of groups) {
    const t = guard ? target.poses.slice(0, 1) : phases(m.id, target).find((p) => p.name === g.name)?.keys;
    if (!t || t.length !== g.keys.length || t.some((k, i) => !equal(key(k, 'slot'), key(g.keys[i], 'slot')))) continue;
    const id = 'template_' + prefix + '_' + g.name;
    const timeline = g.keys.map((p) => {
      const base = 'base_' + prefix + '_' + p.id,
        slot = 'joint_' + prefix + '_' + p.id;
      bindings.set(p.id, { base, slot, p });
      lib.poses.push(definition(base, p));
      return key(p, slot);
    });
    lib.segments.push({ id, timeline });
    refs.set(g.keys[0].id, id);
  }
  return { lib, bindings, refs };
}
export function decompose(m: Move, corpus: readonly Move[]) {
  for (const result of m.results) requireSharedPoseClock(result);
  const { format: _format, results, ...meta } = m;
  const tree: MoveTree = { ...meta, format: 'move-tree/1', poses: [], segments: [], results: [] };
  const shared = family(m, corpus);
  const known: { id: string; p: Pose }[] = [];
  const hitKeys = new Map<string, { id: string; p: Pose }>();
  // Index the hit first regardless of serialized result ordering; restore that ordering for flat export.
  const processing = [...results.filter((r) => r.id === 'hit'), ...results.filter((r) => r.id !== 'hit')];
  for (const r of processing) {
    const { poses: _poses, ...details } = r;
    const timeline: TimelineEntry[] = [];
    for (const group of phases(m.id, r)) {
      // guard challenge: the common opening key may be followed by move-specific setup inside the entry.
      const sharedId = r.id === 'hit' ? shared?.refs.get(group.keys[0].id) : undefined;
      const section = shared?.lib.segments.find((s) => s.id === sharedId);
      const skip = section?.timeline.length ?? 0;
      if (section && shared) {
        timeline.push({ kind: 'segment', ref: section.id });
        for (const p of group.keys.slice(0, skip)) {
          const b = shared.bindings.get(p.id);
          if (!b) throw Error('Missing template binding: ' + p.id);
          tree.poses.push(definition(b.slot, p, { id: b.base, p: b.p }));
          known.push({ id: b.slot, p });
          hitKeys.set(p.id, { id: b.slot, p });
        }
      }
      const tail = group.keys.slice(skip);
      if (!tail.length) continue;
      const items: TimelineEntry[] = [];
      for (const p of tail) {
        let same = known.find((v) => equal(v.p.attacker, p.attacker) && equal(v.p.defender, p.defender));
        if (!same) {
          const id = 'pose_' + r.id + '_' + p.id;
          const child = r.id === 'hit' ? undefined : inheritOneRole(id, p, hitKeys.get(p.id));
          tree.poses.push(child ?? definition(id, p));
          same = { id, p };
          known.push(same);
        }
        if (r.id === 'hit') hitKeys.set(p.id, { id: same.id, p });
        items.push(key(p, same.id));
      }
      const prior = tree.segments.find((s) => equal(s.timeline, items));
      const id = prior?.id ?? 'phase_' + r.id + '_' + group.name + '_' + tail[0].id;
      if (!prior) tree.segments.push({ id, timeline: items });
      timeline.push({ kind: 'segment', ref: id });
    }
    tree.results.push({ ...details, timeline });
  }
  tree.results.sort((a, b) => results.findIndex((r) => r.id === a.id) - results.findIndex((r) => r.id === b.id));
  return { tree, libraries: shared ? [shared.lib] : [] };
}
