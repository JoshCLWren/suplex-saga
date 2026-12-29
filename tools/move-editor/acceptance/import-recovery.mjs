import { openMenu } from './workspace.mjs';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function checkImportRecovery(page, bodySlam, folder) {
  const file = join(folder, 'same-import.json');
  const imported = { ...bodySlam, id: 'acceptance_import', name: 'Imported without editing' };
  const second = { ...imported, name: 'Reimported same file' };
  const history = page.getByLabel('Saved versions');
  async function importValue(value) {
    await writeFile(file, JSON.stringify(value));
    await page.locator('#file').setInputFiles(file);
    await page.waitForFunction(() => document.querySelector('#file').value === '');
  }
  await importValue(imported);
  await page.waitForFunction(() =>
    [...document.querySelectorAll('output')].some(
      (o) => o.textContent === 'Draft saved' || o.textContent === 'Ready version saved'
    )
  );
  // Invalid selection is reset, allowing correction of the same file.
  await writeFile(file, '{');
  await page.locator('#file').setInputFiles(file);
  await page.waitForFunction(() => document.querySelector('#file').value === '');
  await importValue(second);
  await page.waitForFunction(() => document.querySelector('[aria-label="Saved versions"]').options.length >= 2);
  const oldest = await history.locator('option').last().getAttribute('value');
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', imported.id);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Reimported same file'));
  await page.evaluate(async (id) => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('suplex-move-editor-versions', 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('versions', 'readwrite');
      tx.objectStore('versions').add({ doc: { id, name: 'Damaged' }, time: Date.now() });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, imported.id);
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', imported.id);
  await page.waitForFunction(() =>
    [...document.querySelectorAll('output')].some((o) => o.textContent.includes('unreadable saved version'))
  );
  assert.ok(await history.locator('option[disabled]').count());
  await openMenu(page, 'files');
  await history.selectOption(oldest);
  await page.getByRole('button', { name: 'Restore version', exact: true }).click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('output')].some(
      (o) => o.textContent.includes('Draft saved') && o.textContent.includes('unreadable')
    )
  );
  assert.ok(await history.locator('option[disabled]').count());
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON', exact: true }).click(),
  ]);
  const data = JSON.parse(await (await import('node:fs/promises')).readFile(await download.path(), 'utf8'));
  assert.equal(data.name, imported.name);
  console.log(
    'PASS immediate import/reload, same path after invalid file, corrupt history kept and older revision restored'
  );
}
