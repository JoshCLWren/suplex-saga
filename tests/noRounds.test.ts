import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// game-design.md, "No rounds": the game never shows or mentions them. Sides take turns.
const root = join(__dirname, '..');
const files = [
  'index.html',
  ...readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(ts|json)$/.test(f))
    .map((f) => join('src', f)),
];

/** "Round 2", "Round ${n}", "roundNumber", "final round". Not Math.round, and not "round" meaning around. */
const aRound = /\brounds?[\s_-]*(#|\d|\$\{|number|count)|\b(next|final|last|first|new|this|\d+) rounds?\b/i;

describe('no rounds', () => {
  it('has none in the game', () => {
    const found = files.flatMap((file) =>
      readFileSync(join(root, file), 'utf8')
        .split('\n')
        .flatMap((line, i) => (aRound.test(line) ? [`${file}:${i + 1}`] : []))
    );
    expect(found).toEqual([]);
  });

  it('would notice one', () => {
    for (const text of ['ROUND 3', 'Round ${n} begins', 'this.roundNumber++', 'The final round!']) expect(text).toMatch(aRound);
    for (const text of ['Math.round(x)', 'arms round the waist', 'tries to turn it round', 'round-trip']) expect(text).not.toMatch(aRound);
  });
});
