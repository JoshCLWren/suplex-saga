import { describe, expect, it } from 'vitest';
import { builtMoves, renderPage, type Catalog } from '../tools/move-viewer/moves';

const at = { A: 'standing', B: 'standing', relation: 'facing' };
const move = (clip?: string) => ({ version: clip ? 2 : null, clip, start: at, end: at });
const catalog: Catalog = {
  big_boot: move('docs/evidence/blender/big_boot_v2.gif'),
  elbow_drop: move(),
  snap_suplex: move('docs/evidence/blender/snap_suplex_v2.gif'),
};
const times = new Map([
  ['docs/evidence/blender/big_boot_v2.gif', 100],
  ['docs/evidence/blender/snap_suplex_v2.gif', 200],
]);

describe('3D move viewer', () => {
  it('lists the moves that have a clip, newest first', () => {
    expect(builtMoves(catalog, times).map((m) => m.id)).toEqual(['snap_suplex', 'big_boot']);
  });

  it('shows each clip and names the moves not built yet', () => {
    const page = renderPage(catalog, times);
    expect(page).toContain('src="/docs/evidence/blender/snap_suplex_v2.gif"');
    expect(page.indexOf('Snap suplex')).toBeLessThan(page.indexOf('Big boot'));
    expect(page).toContain('Not built yet: Elbow drop');
  });
});
