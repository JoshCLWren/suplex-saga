import { expect, test, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { writeRealStrip } from '../tools/moves/stripReal.mjs';

vi.mock('esbuild', () => ({ build: vi.fn() }));
vi.mock('playwright-core', () => ({ chromium: { launch: vi.fn() } }));

test('real strip uses its bundled entry without any game HTML, CDN or legacy clip library', async () => {
  const root = fs.mkdtempSync(path.join(tmpdir(), 'real-strip-'));
  let requested;
  const browser = {
    close: vi.fn(),
    newPage: async () => ({
      on() {},
      goto: async (url) => {
        const p = await fetch(url);
        expect(p.status).toBe(200);
        expect(await p.text()).toBe('<!doctype html><meta charset="utf-8"><body></body>');
        expect((await fetch(new URL('/assets/3d/fighter.glb', url))).status).toBe(200);
        expect((await fetch(new URL('/index.html', url))).status).toBe(404);
        expect((await fetch(new URL('/assets/3d/%2e%2e%2f..%2f.git%2fconfig', url))).status).toBe(404);
        expect((await fetch(new URL('/assets/3d/%ZZ', url))).status).toBe(400);
        expect((await fetch(new URL('/assets/3d/%00', url))).status).toBe(400);
        expect((await fetch(new URL('/assets/3d/%5c..%5c.git%5cconfig', url))).status).toBe(400);
      },
      addScriptTag: ({ content }) => expect(content).toBe('the bundled entry'),
      evaluate: (_evaluate, request) => {
        requested = request;
        return 'data:image/png;base64,AQID';
      },
    }),
  };
  vi.mocked(build).mockResolvedValue({ outputFiles: [{ text: 'the bundled entry' }] });
  vi.mocked(chromium.launch).mockResolvedValue(browser);
  try {
    for (const folder of ['moves', 'src/data', 'assets/3d', '.git'])
      fs.mkdirSync(path.join(root, folder), { recursive: true });
    fs.writeFileSync(path.join(root, 'moves/test.json'), JSON.stringify({ id: 'test' }));
    fs.writeFileSync(
      path.join(root, 'src/data/sourceQualityModels.json'),
      JSON.stringify([
        { id: 'candidate', gymRole: 'candidate' },
        { id: 'first', gymRole: 'starter' },
        { id: 'second', gymRole: 'starter' },
      ])
    );
    fs.writeFileSync(path.join(root, 'assets/3d/fighter.glb'), 'fixture');
    fs.writeFileSync(path.join(root, '.git/config'), 'fixture not public');
    const out = await writeRealStrip(root, ['test']);
    expect(fs.readFileSync(out)).toEqual(Buffer.from([1, 2, 3]));
    expect(requested).toMatchObject({ attacker: 'first', defender: 'second', outcome: 'hit', count: 12 });
    await writeRealStrip(root, ['test', 'blocked', 'second', 'first', 'small', 'huge']);
    expect(requested).toMatchObject({
      attacker: 'second',
      defender: 'first',
      outcome: 'blocked',
      attackerSize: 'small',
      defenderSize: 'huge',
    });
    expect(browser.close).toHaveBeenCalledTimes(2);
    expect(build).toHaveBeenCalledWith({
      entryPoints: [expect.stringMatching(/strip\.entry\.ts$/)],
      bundle: true,
      write: false,
    });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
