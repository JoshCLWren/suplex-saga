import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const port = 8126;
const server = spawn('node', [path.join(root, 'tools/move-editor/serve.mjs')], {
  env: { ...process.env, PORT: String(port) },
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => console.log('ERR', String(e.message).slice(0, 300)));
await page.goto(`http://127.0.0.1:${port}/`);
await page.waitForFunction(() => /built 3D moves/.test(document.querySelector('#status').textContent), null, {
  timeout: 30000,
});
const id = process.argv[2] ?? 'snap_suplex';
await page.selectOption('#move', id);
await page.waitForTimeout(300);
const sheet = await page.evaluate(() => globalThis.__moveEditor.exportSheet());
fs.writeFileSync(`/tmp/${id}.sheet.json`, JSON.stringify(sheet, null, 1));
console.log('keys', sheet.keys.length, 'bytes', JSON.stringify(sheet).length);
const sample = sheet.keys[3];
console.log('key', sample.frame, 'A root', sample.A.root, 'bones', Object.keys(sample.A.bones).length);
const proj = await page.evaluate(() => globalThis.__moveEditor.state.draft.keys.map((k) => k.frame));
console.log('draft frames', proj.length);
await browser.close();
server.kill();
