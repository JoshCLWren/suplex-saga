import assert from 'node:assert/strict';
import { openMenu, closeMenu } from './workspace.mjs';

export async function checkContactSpans(page, original, download) {
  const move = { ...original, id: 'acceptance_contact_spans', name: 'Acceptance Contact Spans', status: 'draft' };
  const hit = move.results.find((r) => r.id === 'hit');
  assert(hit);
  const [first, second] = hit.poses.map((p) => p.id);
  const control = (name) => page.getByLabel(name, { exact: true });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const waitSaved = () =>
    page.waitForFunction(() => [...document.querySelectorAll('output')].some((o) => o.textContent === 'Draft saved'));
  async function contacts() {
    await openMenu(page, 'scene');
    const details = page.locator('#contact-spans');
    if ((await details.getAttribute('open')) === null) await details.locator(':scope > summary').click();
  }
  async function closeScene() {
    await closeMenu(page, 'scene');
  }
  async function dump(name) {
    await closeScene();
    return download(name);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page, 'files');
  await page.locator('#file').setInputFiles({
    name: 'acceptance_contact_spans.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(move)),
  });
  await page.waitForFunction(() => document.querySelector('#move').value === 'acceptance_contact_spans');
  await waitSaved();
  await page.selectOption('#outcome', 'hit');
  await contacts();
  await control('Contact span').selectOption('');
  await control('Contact ID').fill('editor_contact_test');
  await control('Contact type').selectOption('grip');
  await control('Contact actor').selectOption('defender');
  await control('Contact body part').selectOption('right_hand');
  await control('From pose').selectOption(first);
  await control('To pose').selectOption(second);
  await control('Against').selectOption('body');
  await control('Touched wrestler').selectOption('attacker');
  await control('Touched body part').selectOption('left_knee');
  await control('Offset forward m').fill('0.05');
  await control('Offset up m').fill('0.1');
  await control('Offset right m').fill('-0.02');
  await button('Add contact').click();
  await waitSaved();
  const added = await dump('contact-added.json');
  const choose = (m) => m.results.find((r) => r.id === 'hit').contacts.find((c) => c.id === 'editor_contact_test');
  assert.deepEqual(choose(added), {
    id: 'editor_contact_test',
    hold: 'grip',
    who: 'defender',
    part: 'right_hand',
    against: { kind: 'body', who: 'attacker', part: 'left_knee', offset: { forward: 0.05, up: 0.1, right: -0.02 } },
    fromPose: first,
    toPose: second,
  });
  assert.deepEqual(added.results.find((r) => r.id === 'hit').poses, hit.poses);
  await contacts();
  await control('From pose').selectOption(second);
  await control('To pose').selectOption(first);
  await button('Save contact').click();
  assert.match(await control('Contact status').textContent(), /end pose must not come before/);
  assert.deepEqual(await dump('contact-invalid.json'), added);
  await contacts();
  await control('From pose').selectOption(first);
  await control('To pose').selectOption(second);
  await control('Against').selectOption('ring');
  await control('Touched ring part').selectOption('near_top_rope');
  await control('Contact type').selectOption('support');
  await button('Save contact').click();
  await waitSaved();
  const changed = await dump('contact-edited.json');
  assert.equal(choose(changed).against.kind, 'ring');
  await contacts();
  await button('Delete contact').click();
  await waitSaved();
  assert.equal(choose(await dump('contact-deleted.json')), undefined);
  await button('Undo').click();
  await waitSaved();
  assert.deepEqual(await dump('contact-undo.json'), changed);
  await page.reload();
  await page.waitForSelector('.marker');
  await page.selectOption('#move', move.id);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Acceptance Contact Spans'));
  assert.deepEqual(await dump('contact-reloaded.json'), changed);
  await page.selectOption('#outcome', 'miss');
  await contacts();
  assert.equal(await control('Contact span').locator('option').filter({ hasText: 'editor_contact_test' }).count(), 0);
  await closeScene();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.selectOption('#outcome', 'hit');
  const stage = await page.locator('#stage').boundingBox();
  await contacts();
  const layout = await page.locator('#menu-scene .workspace-popup').evaluate((el) => ({
    width: el.clientWidth,
    scrollWidth: el.scrollWidth,
    docWidth: document.documentElement.scrollWidth,
  }));
  assert.ok(layout.scrollWidth <= layout.width + 1 && layout.docWidth <= 390, JSON.stringify(layout));
  await control('To pose').scrollIntoViewIfNeeded();
  assert.ok(await control('To pose').isVisible());
  assert.equal((await page.locator('#stage').boundingBox()).height, stage.height);
  await closeScene();
  console.log('PASS contact create/edit/delete, rejected range, one Undo, reload and outcome isolation');
}
