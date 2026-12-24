// Screenshots of the trial: node shots.mjs <name> <move index> <seconds...> | node shots.mjs <name> roster
// WIDTH, HEIGHT, SEED and VIEW change the window, the wrestlers and the camera angle.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../package.json', import.meta.url))('playwright-core');
const dir = new URL('site/', import.meta.url).pathname, out = new URL('shots/', import.meta.url).pathname;
const types = { html: 'text/html', js: 'text/javascript', webp: 'image/webp' };
const server = http.createServer(async (q, r) => {
  const f = q.url === '/' ? 'index.html' : q.url.slice(1);
  try { const body = await readFile(dir + f); r.writeHead(200, { 'content-type': types[f.split('.').pop()] }); r.end(body); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.WIDTH ?? 640), height: Number(process.env.HEIGHT ?? 420) } });
page.on('pageerror', (e) => console.log('page error:', e.message));
page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && console.log('console:', m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.seek, null, { timeout: 60000 });
if (process.env.SEED) await page.evaluate((s) => window.trial.newPair(s), Number(process.env.SEED));
if (process.env.VIEW) await page.evaluate((v) => (document.getElementById('view').value = v), process.env.VIEW);
const [name, what, ...times] = process.argv.slice(2);
await page.waitForTimeout(500);
if (what === 'roster') {
  await page.evaluate(() => { window.trial.roster(); window.seek(0); });
  await page.screenshot({ path: `${out}${name}.png` });
} else {
  for (const [i, t] of times.entries()) {
    await page.evaluate(([t, m]) => window.seek(t, m), [Number(t), Number(what)]);
    await page.screenshot({ path: `${out}${name}_${String(i).padStart(2, '0')}.png` });
  }
}
await browser.close();
server.close();
