import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * No source file grows past LIMIT lines. Files that were already bigger (December 26, 2026) may only shrink:
 * when one does, lower its number here to its new size, and delete it once it is under the limit.
 */
const LIMIT = 800;
const SHRINK_ONLY: Record<string, number> = {
  'src/scenes/BattleScene.ts': 3859,
  'src/systems/gameState.ts': 3285,
  'src/ui/UIManager.ts': 3080,
  'src/scenes/DojoScene.ts': 2165,
  'src/data/roster.ts': 1733,
  'src/systems/worldSimulation.ts': 1194,
};

const root = join(__dirname, '..');
const files = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.ts'))
  .map((f) => join('src', f).replaceAll('\\', '/'));

describe('file size', () => {
  it(`keeps every source file under ${LIMIT} lines, or no bigger than it was`, () => {
    const tooBig = files.flatMap((file) => {
      const lines = readFileSync(join(root, file), 'utf8').split('\n').length - 1;
      const max = SHRINK_ONLY[file] ?? LIMIT;
      return lines > max ? [`${file}: ${lines} lines, max ${max}`] : [];
    });
    expect(tooBig).toEqual([]);
  });
});
