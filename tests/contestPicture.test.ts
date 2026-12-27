import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DOLL_ASSETS } from '../src/systems/paperDoll';
import { CONTEST_HANDS, CONTEST_NECKS, contestShot, manCell } from '../src/ui/contestPicture';

const BUILDS = ['lean', 'average', 'heavyweight', 'giant'] as const;

describe('the painted contest pictures', () => {
  it('has a head and a hand for every cell an arm wrestle shows', () => {
    for (const won of [true, false]) {
      const shot = contestShot('arm_wrestle', won)!;
      expect(shot.table).toBe(true);
      for (const cell of [shot.fan, ...BUILDS.map((b) => manCell(b, shot.man as number))]) {
        expect(CONTEST_NECKS[cell]).toBeDefined();
        expect(CONTEST_HANDS[cell]).toBeDefined();
      }
    }
  });

  it('shows him standing after a punch he takes, and flat after one he does not', () => {
    const won = contestShot('punch', true)!;
    for (const b of BUILDS) expect(CONTEST_NECKS[manCell(b, won.man as number)]).toBeDefined();
    expect(CONTEST_NECKS[won.fan]).toBeDefined();
    const lost = contestShot('punch', false)!;
    expect(lost.man).toBe('down');
    expect(CONTEST_NECKS[lost.fan]).toBeDefined();
  });

  it('leaves the other contests on the fan’s face', () => {
    expect(contestShot('strength', true)).toBeNull();
    expect(contestShot('talk', false)).toBeNull();
  });

  it('loads the sheet and its mask', () => {
    for (const key of ['doll_contest', 'doll_mask_contest']) {
      const url = DOLL_ASSETS.find(([k]) => k === key)?.[1];
      expect(url && existsSync(url)).toBe(true);
    }
  });
});
