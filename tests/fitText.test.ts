import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitText, SMALLEST_TEXT } from '../src/ui/fitText';

/** A span whose width grows with its letters and their size. */
const span = (letters: number, room: number) => {
  const style = { fontSize: '14px' };
  return {
    style,
    clientWidth: room,
    get scrollWidth() {
      return letters * parseFloat(style.fontSize) * 0.5;
    },
  };
};
const root = (...spans: object[]) => ({ querySelectorAll: () => spans }) as unknown as ParentNode;

describe('fitting menu text on one line', () => {
  vi.stubGlobal('getComputedStyle', (el: { style: { fontSize: string } }) => el.style);
  afterEach(() => vi.clearAllMocks());

  it('leaves text that fits as it is', () => {
    const short = span(10, 100);
    fitText(root(short), 'span');
    expect(short.style.fontSize).toBe('14px');
  });

  it('shrinks text only as far as it needs', () => {
    const long = span(25, 150);
    fitText(root(long), 'span');
    expect(long.style.fontSize).toBe('12px');
    expect(long.scrollWidth).toBeLessThanOrEqual(long.clientWidth);
  });

  it('stops at the smallest size a phone can still read', () => {
    const endless = span(200, 100);
    fitText(root(endless), 'span');
    expect(parseFloat(endless.style.fontSize)).toBe(SMALLEST_TEXT);
  });
});
