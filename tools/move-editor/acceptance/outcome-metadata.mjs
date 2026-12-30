import assert from 'node:assert/strict';
import { openMenu, closeMenu } from './workspace.mjs';

export async function checkOutcomeMetadata(page, original, download) {
  const move = { ...original, id: 'acceptance_outcome_metadata', name: 'Acceptance Outcome Metadata', status: 'draft' };
  const hit = move.results.find((r) => r.id === 'hit');
  const control = (name) => page.getByLabel(name, { exact: true });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const saved = () =>
    page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  async function metadata() {
    await openMenu(page, 'files');
    const d = page.locator('#outcome-metadata');
    if ((await d.getAttribute('open')) === null) await d.locator(':scope > summary').click();
  }
  const close = () => closeMenu(page, 'files');
  const dump = async (name) => {
    await close();
    return download(name);
  };
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page, 'files');
  await page.locator('#file').setInputFiles({
    name: move.id + '.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(move)),
  });
  await page.waitForFunction(() => document.querySelector('#move').value === 'acceptance_outcome_metadata');
  await saved();
  await page.selectOption('#outcome', 'hit');
  await metadata();
  const step = hit.poses[1].id,
    last = hit.poses.at(-1).id;
  await control('Outcome held pose').selectOption(last);
  assert.match(await control('Outcome metadata status').textContent(), /release poses/);
  assert.equal(await control('Outcome held pose').inputValue(), '');
  await control('Outcome held pose').selectOption(step);
  await saved();
  await page.selectOption('#key', step);
  await button('Delete step').click();
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('hold or pin'));
  assert.equal(await control('Outcome held pose').inputValue(), step);
  await control('Outcome held pose').selectOption('');
  await saved();
  await button('Delete step').click();
  await saved();
  const removed = await dump('outcome-step-deleted.json');
  assert.equal(removed.results[0].poses.length, hit.poses.length - 1);
  assert.equal(removed.results[0].heldPose, null);
  await button('Undo').click();
  await saved();
  assert.deepEqual(await dump('outcome-step-undo.json'), move);
  await metadata();
  await control('Outcome impact sound').selectOption('rope');
  await saved();
  await page.selectOption('#key', step);
  await button('Set impact').click();
  await saved();
  assert.equal(await control('Outcome impact pose').inputValue(), step);
  assert.equal(await control('Outcome impact sound').inputValue(), 'rope');
  await control('Outcome attacker ends').selectOption('turned_away');
  await saved();
  await control('Outcome defender ends').selectOption('standing');
  await saved();
  const edited = await dump('outcome-edited.json');
  assert.deepEqual(edited.results[0], {
    ...hit,
    impact: { pose: step, sound: 'rope' },
    attackerEnds: 'turned_away',
    defenderEnds: 'standing',
  });
  assert.deepEqual(edited.results.slice(1), move.results.slice(1));
  assert.deepEqual(edited.sizeOverrides, move.sizeOverrides);
  await button('Undo').click();
  await saved();
  const undone = await dump('outcome-end-undo.json');
  assert.deepEqual(undone.results[0], { ...edited.results[0], defenderEnds: hit.defenderEnds });
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', move.id);
  await page.waitForFunction(() =>
    document.querySelector('#status').textContent.includes('Acceptance Outcome Metadata')
  );
  assert.deepEqual(await dump('outcome-reloaded.json'), undone);
  for (const id of ['miss', 'blocked']) {
    const r = move.results.find((v) => v.id === id);
    await page.selectOption('#outcome', id);
    await metadata();
    await control('Outcome impact pose').selectOption(r.poses[1].id);
    await saved();
    await control('Outcome impact sound').selectOption('whoosh');
    await control('Outcome impact pose').selectOption('');
    await saved();
    assert.equal(await control('Outcome impact sound').isDisabled(), true);
    const cleared = await dump('outcome-' + id + '-clear.json');
    assert.equal(cleared.results.find((v) => v.id === id).impact, null);
    assert.deepEqual(cleared.results[0], undone.results[0]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const stage = await page.locator('#stage').boundingBox();
  await metadata();
  const popup = await page.locator('#menu-files .workspace-popup').evaluate((e) => ({
    width: e.clientWidth,
    scrollWidth: e.scrollWidth,
    docWidth: document.documentElement.scrollWidth,
  }));
  assert.ok(popup.scrollWidth <= popup.width + 1 && popup.docWidth <= 390, JSON.stringify(popup));
  await control('Outcome defender ends').scrollIntoViewIfNeeded();
  assert.equal((await page.locator('#stage').boundingBox()).height, stage.height);
  await close();
  console.log(
    'PASS outcome hold clear and actual deletion, final-hold refusal, sound/impact/end edits, Undo/reload, miss/block clear and phone layout'
  );
}
