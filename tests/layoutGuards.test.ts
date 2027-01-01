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
});

describe('pre-match choices (#957)', () => {
  it('keeps the intro in the HUD flow with independently scrolling details and fixed actions', () => {
    expect(html).toMatch(/\.battle-bottom \{[^}]*flex-shrink:\s*0/);
    expect(rule('.battle-intro-copy')).toMatch(/min-height:\s*0/);
    expect(rule('.battle-intro-copy')).toMatch(/overflow-y:\s*auto/);
    expect(rule('\\.cmd-grid\\.battle-phase-actions')).toMatch(/flex:\s*none/);
    expect(html).not.toContain('.cmd-panel:has(> .battle-log)');
  });

  it('rings the bell only from explicit buttons, not from clicking to read the dialogue', () => {
    const hud = readFileSync('src/ui/screens/battleHud.ts', 'utf8');
    expect(hud).toContain("getElementById('btn-ring-bell')?.addEventListener('click'");
    expect(hud).not.toContain("getElementById('battle-win-card')?.addEventListener('click'");
  });
});

describe('post-match result panel (#958)', () => {
  it('fits the reserved panel without a scrolling result area', () => {
    expect(rule('.battle-result-copy')).toMatch(/overflow:\s*hidden/);
    expect(rule('.battle-result-copy')).not.toMatch(/overflow-y:\s*auto/);
    expect(rule('.result-rating')).toMatch(/display:\s*flex/);
    expect(rule('.result-stars')).toMatch(/font-size:\s*24px/);
    const hud = readFileSync('src/ui/screens/battleHud.ts', 'utf8');
    expect(hud).toContain('class="result-rating"');
    expect(hud).toContain('CONTINUE TO GYM');
  });
});
