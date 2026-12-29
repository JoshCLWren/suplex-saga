import { openMenu } from './workspace.mjs';
import assert from 'node:assert/strict';

export async function checkHistoryOutcomes(page, bodySlam) {
  const hitOnly = {
    ...bodySlam,
    id: 'acceptance_history',
    name: 'Acceptance History',
    status: 'draft',
    results: bodySlam.results.filter((r) => r.id === 'hit'),
  };
  await page.locator('#file').setInputFiles({
    name: 'acceptance_history.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(hitOnly)),
  });
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Acceptance History'));
  await openMenu(page, 'files');
  await page.getByRole('button', { name: 'Draft miss', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#outcome').value === 'miss');
  const history = page.getByLabel('Saved versions');
  await page.waitForFunction(() => document.querySelector('[aria-label="Saved versions"]').options.length >= 2);
  const [latest, oldest] = await history.locator('option').evaluateAll((opts) => [opts[0].value, opts.at(-1).value]);
  await history.selectOption(oldest);
  await page.getByRole('button', { name: 'Restore version', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#outcome').options.length === 1, undefined, {
    timeout: 4000,
  });
  assert.equal(await page.locator('#outcome').inputValue(), 'hit');
  assert.ok(await page.locator('#key option').count());
  await page.waitForFunction(() => document.querySelector('[aria-label="Saved versions"]').options.length >= 3);
  await history.selectOption(latest);
  await page.getByRole('button', { name: 'Restore version', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#outcome').options.length === 2);
  assert.equal(await page.locator('#outcome').inputValue(), 'hit');
  await page.selectOption('#outcome', 'miss');
  assert.ok(await page.locator('#key option').count());
  console.log('PASS restore revisions which remove and reintroduce outcomes');
}
