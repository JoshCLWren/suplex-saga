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
