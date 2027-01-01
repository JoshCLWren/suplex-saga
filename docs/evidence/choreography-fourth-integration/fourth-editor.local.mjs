import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { stageFileEditor } from './scripts/stage-file-editor.mjs';

const root = process.cwd(), output = path.join(root, 'editor-tree-stage.local');
const three = path.resolve(root, 'node_modules/three');
const proof = path.join(root, 'fourth-proof.local/editor');
fs.mkdirSync(proof, { recursive: true });
await stageFileEditor(root, output);
if (!fs.existsSync(path.join(output, 'assets'))) fs.symlinkSync(path.join(root, 'assets'), path.join(output, 'assets'), 'dir');
const types = { '.js': 'application/javascript', '.html': 'text/html', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = http.createServer((request, response) => {
  try {
    const uri = new URL(request.url, 'http://local').pathname;
    const fromThree = uri.startsWith('/__three/');
    const parent = fromThree ? three : output;
    const file = path.resolve(parent, '.' + (fromThree ? uri.slice(8) : uri.endsWith('/') ? uri + 'index.html' : uri));
    if (!file.startsWith(parent + path.sep)) return response.writeHead(404).end();
    let bytes = fs.readFileSync(file);
    if (fromThree && file.endsWith('.js')) bytes = Buffer.from(String(bytes).replace(/from\s+['"]three['"]/g, "from '/__three/build/three.module.js'"));
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream' }).end(bytes);
  } catch { response.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: '/tmp/chromium', headless: true, ignoreDefaultArgs: ['--disable-dev-shm-usage'], args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const source = JSON.parse(fs.readFileSync('move-trees/examples/camel_clutch.tree.json', 'utf8'));
const library = JSON.parse(fs.readFileSync('move-trees/examples/camel_clutch.library.json', 'utf8'));
const original = JSON.parse(fs.readFileSync('moves/camel_clutch.json', 'utf8'));
const bodySlam = JSON.parse(fs.readFileSync('moves/body_slam.json', 'utf8'));
const reports = [];
const geometry = process.env.TREE_VIEWPORT;
const viewports=[[390,844]];
function upload(name, value) { return { name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)) }; }
async function download(page) {
  const pending = page.waitForEvent('download');
  await page.locator('#export').click();
  return JSON.parse(fs.readFileSync(await (await pending).path(), 'utf8'));
}
async function openInspector(page) {
  const files = page.locator('#menu-files');
  if (!(await files.getAttribute('open') !== null)) await files.locator('summary').first().click();
  await page.locator('#move-trees').click();
}
try {
  for (const [width, height] of viewports) {
    const mobile = width < 1000;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, acceptDownloads: true });
    const page = await context.newPage();
    const session = await page.context().newCDPSession(page);
    const errors = [], failed = [];
    page.setDefaultTimeout(60000);
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('response', (r) => { if (r.status() >= 400) failed.push(r.url()); });
    await page.route('https://cdn.jsdelivr.net/npm/**', (route) => {
      const url = route.request().url();
      if (!url.includes('/three@0.170.0/')) return route.abort();
      const part = url.split('/three@0.170.0/')[1];
      const file = part === '+esm' ? 'build/three.module.js' : part.replace(/\/\+esm$/, '');
      return route.fulfill({ contentType: 'application/javascript', body: `export * from ${JSON.stringify(base + '/__three/' + file)};` });
    });
    await page.goto(base + '/editor/');
    await page.waitForFunction(() => [...document.querySelector('#attacker').options].some((o) => o.value === 'kojiro-sakamoto'));
    await page.selectOption('#attacker', 'kojiro-sakamoto');
    await page.selectOption('#defender', 'tane-whakatau');
    await page.locator('#view-first .marker').first().waitFor();
    await page.waitForFunction(() => document.querySelector('#status')?.textContent.includes('Ready;'));
    assert.equal(await page.locator('#move').inputValue(), 'body_slam');
    assert.deepEqual(await download(page), bodySlam);
    await openInspector(page);
    await page.locator('#tree-source-file').setInputFiles(upload('camel_clutch.tree.json',source));
    await page.locator('#tree-library-files').setInputFiles(upload('camel_clutch.library.json',library));
    await page.locator('#tree-validate').click();
    await page.waitForFunction(()=>document.querySelector('#tree-status')?.textContent.includes('Physical fit not checked'));
    assert.match(await page.locator('#tree-output').textContent(),/hit: 6 resolved keys/);
    await page.locator('#tree-source-panel summary').click();
    const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export tree JSON',exact:true}).click();
    assert.deepEqual(JSON.parse(fs.readFileSync(await (await pending).path(),'utf8')),source);
    const tracked=JSON.parse(fs.readFileSync('fourth-proof.local/tracked-tree.json','utf8'));
    await page.locator('#tree-source-file').setInputFiles(upload('tracked-scratch.tree.json',tracked));
    await page.locator('#tree-library-files').setInputFiles([]);
    await page.locator('#tree-validate').click();
    await page.waitForFunction(()=>document.querySelector('#tree-status')?.textContent.includes('Physical fit not checked'));
    await page.locator('#tree-draft-id').fill('head_track_scratch');
    await page.getByRole('button',{name:'Open editable draft'}).click();
    await page.waitForFunction(()=>document.querySelector('#tree-problems')?.textContent.includes('Independent head tracks'));
    const message=await page.locator('#tree-problems').innerText();
    assert.equal(await page.locator('#move').inputValue(),'body_slam');
    assert.equal(await page.locator('#move option[value=head_track_scratch]').count(),0);
    const png=await session.send('Page.captureScreenshot',{format:'png',fromSurface:false});fs.writeFileSync(path.join(proof,'tracked-refusal.png'),Buffer.from(png.data,'base64'));
    // The source session remains useful: export exactly the tracked tree instead of silently dropping the scalar channel.
    const exportButton=page.getByRole('button',{name:'Export tree JSON',exact:true});
    if(!(await exportButton.isVisible()))await page.locator('#tree-source-panel summary').click();
    const next=page.waitForEvent('download');await exportButton.click();
    const exported=JSON.parse(fs.readFileSync(await (await next).path(),'utf8'));
    assert.deepEqual(exported,tracked);assert.deepEqual(exported.results[0].headTracks,tracked.results[0].headTracks);
    assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
    reports.push({width,height,legacyTreeExact:true,trackedTreeExact:true,trackedDraftAbsent:true,refusal:message,tracks:exported.results[0].headTracks,active:await page.locator('#move').inputValue(),errors,failed});
    console.log(JSON.stringify(reports.at(-1)));
    await context.close();
  }
}finally{fs.writeFileSync(path.join(proof,'receipt.json'),JSON.stringify(reports,null,2));await browser.close();server.close();}
