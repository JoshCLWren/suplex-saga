// Drives the Move editor in headless Chrome and writes pictures to docs/evidence/move-editor/.
//   node tools/move-editor/shots.mjs [port|desk|both]
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const out = path.join(root, 'docs/evidence/move-editor');
const port = 8124;
fs.mkdirSync(out, { recursive: true });
const server = spawn('node', [path.join(root, 'tools/move-editor/serve.mjs')], {
  env: { ...process.env, PORT: String(port) },
  stdio: 'ignore',
});
await new Promise((resolve) => setTimeout(resolve, 800));
const SIZES = { port: [390, 844], desk: [1280, 800] };
const wanted = process.argv[2] ?? 'both';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });

for (const [name, [width, height]] of Object.entries(SIZES)) {
  if (wanted !== 'both' && wanted !== name) continue;
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: name === 'port',
    hasTouch: name === 'port',
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log('ERR', String(error.message).slice(0, 300)));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => /built 3D moves/.test(document.querySelector('#status').textContent), null, {
    timeout: 30000,
  });
  await page.screenshot({ path: path.join(out, `${name}-open.png`) });
  await page.selectOption('#move', 'snap_suplex');
  await page.waitForTimeout(300);
  await page.evaluate(() => globalThis.__moveEditor.setFrame(24));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(out, `${name}-scrub.png`) });
  await context.close();
}
await browser.close();
server.kill();
