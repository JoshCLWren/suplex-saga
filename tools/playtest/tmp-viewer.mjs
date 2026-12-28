// temporary: opens `pnpm moves` in the runner's Chrome and measures the page
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const server = spawn('node', ['scripts/moves.mjs', '--no-open'], { env: { ...process.env, PORT: '8137' } });
await new Promise((done) => server.stdout.once('data', done));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
let failed = false;
for (const [width, height] of [
  [390, 844],
  [844, 390],
]) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${new URL(r.url()).pathname}`));
  await page.goto('http://127.0.0.1:8137/');
  for (const img of await page.$$('img')) await img.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), undefined, { timeout: 60000 });
  const seen = await page.evaluate(() => {
    const imgs = [...document.images];
    return {
      clips: imgs.length,
      broken: imgs.filter((i) => !i.naturalWidth).map((i) => i.alt),
      shown: [...new Set(imgs.map((i) => `${i.clientWidth}x${i.clientHeight}`))],
      natural: [...new Set(imgs.map((i) => `${i.naturalWidth}x${i.naturalHeight}`))],
      perRow: imgs.filter((i) => i.getBoundingClientRect().top === imgs[0].getBoundingClientRect().top).length,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      first: document.querySelector('h2').textContent.trim(),
      pageHeight: document.documentElement.scrollHeight,
    };
  });
  console.log('MOVES', `${width}x${height}`, JSON.stringify({ ...seen, errors }));
  failed ||= seen.broken.length > 0 || seen.overflowX > 0 || errors.some((e) => !e.includes('favicon'));
  await page.close();
}
await browser.close();
server.kill();
process.exit(failed ? 1 : 0);
