import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('index.html', 'utf8');
const rule = (selector: string): string => html.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? '';

describe('layout guards from #522', () => {
  it('keeps the rankings table from being squashed to nothing by the scrolling hub', () => {
    expect(rule('.table-scroll')).toMatch(/flex-shrink:\s*0/);
  });

  it('keeps the talk name bar in the flow so a wrapped name pushes the bubble down', () => {
    expect(rule('.talk-name')).not.toMatch(/position:\s*absolute/);
  });
});

describe('first-gym phone match composition (#596)', () => {
  const portrait = html.slice(html.indexOf('@media (max-width: 600px) and (orientation: portrait)'));

  it('keeps the portrait command panel compact with a 3-column, 44px-target grid', () => {
    expect(portrait).toMatch(/\.cmd-panel \{ height: clamp\(228px, 30dvh, 262px\)/);
    expect(portrait).toMatch(/\.cmd-grid \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
    expect(portrait).toMatch(/\.cmd-btn \{ min-height: 44px/);
  });

  it('lets portrait singles reach the painted-man height instead of the width cap', () => {
    const placement = readFileSync('src/scenes/battle/placement.ts', 'utf8');
    expect(placement).toMatch(/portraitSingles \? 225 : 290/);
    const arena = readFileSync('src/scenes/battle/arena.ts', 'utf8');
    expect(arena).toMatch(/PORTRAIT_RING_ZOOM = 1\.58/);
  });
});
