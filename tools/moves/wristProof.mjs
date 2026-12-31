// Run from repo root: CHROMIUM_PATH=/path/to/chrome node tools/moves/wristProof.mjs
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { createServer } from 'node:http';
const root = resolve('assets/3d') + sep;
const code = (await build({ entryPoints: ['tools/moves/wristProof.entry.ts'], bundle: true, write: false }))
  .outputFiles[0].text;
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<html></html>');
  const file = resolve('.' + path);
  if (!file.startsWith(root)) return res.writeHead(404).end();
  try {
    res
      .writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' })
      .end(await readFile(file));
  } catch {
    res.destroy();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch(
    process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }
  );
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  await page.addScriptTag({ content: code });
  const rows = await page.evaluate(() => window.wristProof());
  console.log(JSON.stringify(rows, null, 2));
  for (let i = 0; i < rows.length; i += 2) {
    const [base, bent] = rows.slice(i, i + 2);
    if (
      !Number.isFinite(bent.gapMm) ||
      bent.gapMm > base.gapMm + 2 ||
      JSON.stringify(base.hand) === JSON.stringify(bent.hand)
    )
      throw Error('Articulated hand did not turn or lost more than 2 mm of support vs original');
  }
} finally {
  try {
    await browser?.close();
  } finally {
    server.close();
  }
}
