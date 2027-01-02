// node tools/poses/guard-render.mjs <guard-report.json> <out.png>
// Draws the control and the worst failures from a `pnpm guard:check --out` report on the real models, in headless Chrome.
// The picture is generated proof: keep it out of git (see docs/evidence/ARCHIVE.md).
import { chromium } from 'playwright-core';
import * as esbuild from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const [reportPath, outPath = 'guard-render.png'] = process.argv.slice(2);
if (!reportPath) throw new Error('Pass a report from pnpm guard:check --out');
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const models = JSON.parse(fs.readFileSync(path.join(root, 'src/data/sourceQualityModels.json'), 'utf8'));
const COLUMNS = ['idle', 'fixture-normal-guard', 'fixture-chicken-wing', 'getup_foot', 'getup_crouch'];
const cells = [];
for (const id of new Set(report.map((r) => r.model))) {
  for (const name of COLUMNS) {
    const row = report.find((r) => r.model === id && r.frame === name);
    if (!row) continue;
    const note = row.worst
      ? `${row.status}: ${row.worst.side} ${row.worst.axis} ${row.worst.value} (${row.worst.min}..${row.worst.max})`
      : row.status;
    cells.push({
      model: id,
      url: '/' + models.find((m) => m.id === id).model,
      frame: name,
      label: `${id} ${name}`,
      note,
    });
  }
}
const built = await esbuild.build({
  entryPoints: [path.join(import.meta.dirname, 'guard-render-entry.ts')],
  bundle: true,
  write: false,
  charset: 'utf8',
  logLevel: 'error',
});
const script = built.outputFiles[0].text;
const server = http.createServer((q, r) => {
  const url = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<script src="/entry.js"></script>');
  if (url === '/entry.js') return r.writeHead(200, { 'content-type': 'text/javascript' }).end(script);
  fs.readFile(path.join(root, url), (e, b) => (e ? r.writeHead(404).end() : r.writeHead(200).end(b)));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.evaluate(
  ([c, n]) => window.sheet(c, n),
  [cells, COLUMNS.filter((n) => report.some((r) => r.frame === n)).length]
);
await page.locator('#sheet').screenshot({ path: outPath });
console.log(`${cells.length} cells -> ${outPath}`);
await browser.close();
server.close();
