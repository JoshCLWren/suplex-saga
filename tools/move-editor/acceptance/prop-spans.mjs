import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { openMenu, closeMenu } from './workspace.mjs';

export async function checkPropSpans(page, original, download) {
  const move = { ...original, id: 'acceptance_prop_spans', name: 'Acceptance Prop Spans', status: 'draft' };
  const hit = move.results.find((r) => r.id === 'hit');
  assert(hit);
  const [first, second, third] = hit.poses.map((p) => p.id);
  const control = (name) => page.getByLabel(name, { exact: true });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const waitSaved = () =>
    page.waitForFunction(() => [...document.querySelectorAll('output')].some((o) => o.textContent === 'Draft saved'));
  async function props() {
    await openMenu(page, 'scene');
    const details = page.locator('#prop-spans');
    if ((await details.getAttribute('open')) === null) await details.locator(':scope > summary').click();
  }
  const closeScene = () => closeMenu(page, 'scene');
  async function dump(name) {
    await closeScene();
    return download(name);
  }
  const captures = () =>
    Promise.all(
      ['view-first', 'view-second'].map(async (id) =>
        createHash('sha256')
          .update(await page.locator('#' + id).screenshot())
          .digest('hex')
      )
    );
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page, 'files');
  await page.locator('#file').setInputFiles({
    name: 'acceptance_prop_spans.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(move)),
  });
  await page.waitForFunction(() => document.querySelector('#move').value === 'acceptance_prop_spans');
  await waitSaved();
  await page.selectOption('#outcome', 'hit');
  await page.selectOption('#key', first);
  await closeMenu(page, 'files');
  const before = await captures();
  await props();
  await control('Prop span').selectOption('');
  await control('Prop ID').fill('editor_prop_test');
  await control('Prop item').selectOption('folding_chair');
  await control('Prop holder').selectOption('attacker');
  await control('Prop hand').selectOption('left');
  await control('Prop from pose').selectOption(first);
  await control('Prop to pose').selectOption(third);
  await control('Angle at pose').selectOption(first);
  await button('Add angle').click();
  await control(first + ' forward').fill('1');
  await control(first + ' up').fill('0');
  await control('Angle at pose').selectOption(second);
  await button('Add angle').click();
  await control(second + ' up').fill('0');
  await control(second + ' right').fill('1');
  await button('Add prop').click();
  await waitSaved();
  const added = await dump('prop-span-added.json'),
    after = await captures();
  after.forEach((hash, i) => assert.notEqual(hash, before[i], 'prop presentation must change in both visible views'));
  const get = (m) => m.results.find((r) => r.id === 'hit').props.find((p) => p.id === 'editor_prop_test');
  assert.deepEqual(get(added), {
    id: 'editor_prop_test',
    item: 'folding_chair',
    who: 'attacker',
    hand: 'left',
    fromPose: first,
    toPose: third,
    angles: [
      { id: first, points: { forward: 1, up: 0, right: 0 } },
      { id: second, points: { forward: 0, up: 0, right: 1 } },
    ],
  });
  assert.deepEqual(added.results.find((r) => r.id === 'hit').poses, hit.poses);
  assert.deepEqual(added.results.find((r) => r.id === 'hit').contacts, hit.contacts);
  await props();
  await control('Prop to pose').selectOption(first);
  await button('Save prop').click();
  assert.match(await control('Prop status').textContent(), /inside the prop span/);
  assert.deepEqual(await dump('prop-span-invalid.json'), added);
  await props();
  await button('Remove angle ' + second).click();
  await control('Prop item').selectOption('kendo_stick');
  await control('Prop hand').selectOption('both');
  await control(first + ' forward').fill('0');
  await control(first + ' up').fill('1');
  await button('Save prop').click();
  await waitSaved();
  const edited = await dump('prop-span-edited.json');
  assert.deepEqual(get(edited), {
    id: 'editor_prop_test',
    item: 'kendo_stick',
    who: 'attacker',
    hand: 'both',
    fromPose: first,
    toPose: first,
    angles: [{ id: first, points: { forward: 0, up: 1, right: 0 } }],
  });
  await props();
  await button('Delete prop').click();
  await waitSaved();
  assert.equal(get(await dump('prop-span-deleted.json')), undefined);
  await button('Undo').click();
  await waitSaved();
  assert.deepEqual(await dump('prop-span-undo.json'), edited);
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', move.id);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Acceptance Prop Spans'));
  assert.deepEqual(await dump('prop-span-reloaded.json'), edited);
  await page.selectOption('#outcome', 'miss');
  await props();
  assert.equal(await control('Prop span').locator('option').filter({ hasText: 'editor_prop_test' }).count(), 0);
  await closeScene();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.selectOption('#outcome', 'hit');
  const stage = await page.locator('#stage').boundingBox();
  await props();
  await control('Prop span').selectOption(String(hit.props.length));
  const layout = await page.locator('#menu-scene .workspace-popup').evaluate((el) => ({
    width: el.clientWidth,
    scrollWidth: el.scrollWidth,
    docWidth: document.documentElement.scrollWidth,
  }));
  assert.ok(layout.scrollWidth <= layout.width + 1 && layout.docWidth <= 390, JSON.stringify(layout));
  await control(first + ' up').scrollIntoViewIfNeeded();
  assert.equal((await page.locator('#stage').boundingBox()).height, stage.height);
  await closeScene();
  console.log(
    'PASS held prop span/angle create and edit, invalid range, delete, Undo, exact reload, both view changes and phone disclosure'
  );
}
