import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { MoveCatalogue, matchSpec, resultOf } from '../src/data/moveFile/catalogue';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { rig } from './support/rig';
import { readMove } from '../src/data/moveFile/check';
import { whyNot } from '../src/systems/moveRules';
import bodySlam from '../moves/body_slam.json';

const checked = readMove({ ...bodySlam, status: 'ready', id: 'owner_slam', name: 'Owner Slam' });
if (!checked.ok) throw Error(checked.problems.join('; '));
const move = checked.move;

describe('moves shipped or imported into a match', () => {
  it('loads the actual folder by id, including hidden legacy drafts, not the schema', () => {
    const catalogue = new MoveCatalogue();
    for (const f of readdirSync('moves').filter((f) => f.endsWith('.json') && f !== 'move.schema.json')) {
      const read = catalogue.put(JSON.parse(readFileSync('moves/' + f, 'utf8')), f);
      expect(read.ok ? [] : read.problems, f).toEqual([]);
    }
    expect(catalogue.get('two_by_four_plank')?.status).toBe('draft');
    expect(catalogue.get('moonsault')?.results).toEqual([]);
    expect(catalogue.ready().some((m) => m.id === 'moonsault')).toBe(false);
  });
  it('imports ready moves by id, replaces them with drafts and keeps prior state if invalid', () => {
    const c = new MoveCatalogue();
    expect(c.put(move).ok).toBe(true);
    expect(c.ready().map((m) => m.name)).toEqual(['Owner Slam']);
    expect(c.put({ ...move, results: [] }).ok).toBe(false);
    expect(c.put(move, 'different.json').ok).toBe(false);
    expect(c.ready()).toEqual([move]);
    expect(c.put({ ...move, status: 'draft' }).ok).toBe(true);
    expect(c.ready()).toHaveLength(0);
  });
  it('takes name, price, conditions, category, power and ending from the file', () => {
    const m = matchSpec(move);
    expect(m.name).toBe(move.name);
    expect(m.keys).toEqual([]);
    expect(m.rules.power).toBe(move.rules.power);
    expect(
      whyNot(
        m,
        { sta: 0, maxSta: 100, momentum: 0, onTop: false, injury: null },
        { stance: 'up', staRatio: 0, hpRatio: 0 }
      )
    ).not.toBe(null);
  });
  for (const outcome of ['land', 'dodge', 'block'] as const)
    it('poses both skeletons from the ' + outcome + ' result at its own times', () => {
      const r = resultOf(move, outcome);
      if (!r) throw Error('Missing result');
      const adapt = () => filePlayback({ attacker: rig(), defender: rig() }, move, r);
      const forward = adapt();
      const mid = forward.length * 0.433;
      forward.draw(0);
      forward.draw(mid / 2);
      expect(forward.draw(mid)).toEqual(adapt().draw(mid));
      expect(forward.draw(0)).toEqual(adapt().draw(0));
      expect(forward.length).toBe(r.poses.at(-1)!.seconds * 1000);
      expect(forward.impact).toBe(r.impact ? r.poses.find((p) => p.id === r.impact?.pose)!.seconds * 1000 : undefined);
      expect(forward.draw(forward.length)).not.toEqual(forward.draw(0));
    });
});
