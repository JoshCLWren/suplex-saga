import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('painted backgrounds', () => {
  it('are downloaded as the small copies, and every painting has one', () => {
    expect(readFileSync('src/scenes/dojo/worldArt.ts', 'utf8')).not.toMatch(/assets\/backgrounds\/[^'`]*\.png/);
    for (const png of readdirSync('assets/backgrounds').filter((f) => f.endsWith('.png'))) {
      const webp = `assets/backgrounds/${png.replace('.png', '.webp')}`;
      expect(existsSync(webp), webp).toBe(true);
      expect(statSync(webp).size, webp).toBeLessThan(500_000);
    }
  });
});
