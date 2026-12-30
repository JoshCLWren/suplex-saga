import assert from 'node:assert/strict';
import { openMenu, closeMenu } from './workspace.mjs';

export async function checkSpanRetention(page, original, download) {
  const move = { ...original, id: 'acceptance_span_retention', name: 'Acceptance Span Retention', status: 'draft' };
  const hit = move.results.find((r) => r.id === 'hit');
  const [first, second, third] = hit.poses.map((p) => p.id);
  const control = (name) => page.getByLabel(name, { exact: true });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const saved = () =>
    page.waitForFunction(() => document.querySelector('#save-state').textContent.includes('Draft saved'));
  const scene = async () => {
    await openMenu(page, 'scene');
    for (const id of ['prop-spans', 'contact-spans']) {
      const d = page.locator('#' + id);
      if ((await d.getAttribute('open')) === null) await d.locator(':scope > summary').click();
    }
  };
  const close = () => closeMenu(page, 'scene');
  await page.setViewportSize({ width: 1280, height: 800 });
  await openMenu(page, 'files');
  await page.locator('#file').setInputFiles({
    name: move.id + '.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(move)),
  });
  await page.waitForFunction(() => document.querySelector('#move').value === 'acceptance_span_retention');
  await saved();
  await page.selectOption('#outcome', 'hit');
  await closeMenu(page, 'files');
  await scene();
  await control('Prop ID').fill('retained_prop');
  await control('Prop item').selectOption('folding_chair');
  await control('Prop to pose').selectOption(third);
  await control('Angle at pose').selectOption(first);
  await button('Add angle').click();
  await control(first + ' right').fill('0.37');
  await control('Contact ID').fill('retained_contact');
  await control('Against').selectOption('body');
  await control('Offset forward m').fill('0.42');
  await control('To pose').selectOption(second);
  await close();
  await page.locator('#timeline').evaluate((e, t) => {
    e.value = String(t);
    e.dispatchEvent(new Event('input', { bubbles: true }));
  }, 0.15);
  await openMenu(page, 'files');
  await button('Add step here').click();
  await closeMenu(page, 'files');
  await saved();
  await scene();
  assert.equal(await control('Prop ID').inputValue(), 'retained_prop');
  assert.equal(await control(first + ' right').inputValue(), '0.37');
  assert.equal(await control('Prop to pose').inputValue(), third);
  assert.equal(await control('Contact ID').inputValue(), 'retained_contact');
  assert.equal(await control('Offset forward m').inputValue(), '0.42');
  assert.equal(await control('To pose').inputValue(), second);
  await button('Add contact').click();
  await saved();
  await button('Add prop').click();
  await saved();
  await close();
  const committed = await download('span-retention-committed.json');
  const result = committed.results.find((r) => r.id === 'hit');
  assert.equal(result.props.find((p) => p.id === 'retained_prop').angles[0].points.right, 0.37);
  assert.equal(result.contacts.find((c) => c.id === 'retained_contact').against.offset.forward, 0.42);
  // A changed/deleted saved target must not be recreated or overwrite another span.
  await scene();
  await control('Prop ID').fill('stale_prop');
  await control(first + ' right').fill('0.71');
  await close();
  await button('Undo').click();
  await saved();
  await scene();
  assert.equal(await control('Prop ID').inputValue(), 'stale_prop');
  assert.equal(await control(first + ' right').inputValue(), '0.71');
  assert.match(await control('Prop status').textContent(), /Saved prop changed/);
  await button('Save prop').click();
  assert.match(await control('Prop status').textContent(), /Reset the form/);
  await close();
  const rejected = await download('span-retention-rejected.json');
  assert.ok(
    !rejected.results.find((r) => r.id === 'hit').props.some((p) => ['stale_prop', 'retained_prop'].includes(p.id))
  );
  await scene();
  await button('Reset prop form').click();
  assert.notEqual(await control('Prop ID').inputValue(), 'stale_prop');
  await close();
  // Contact form must also survive edits and refuse to overwrite its own deleted baseline.
  await scene();
  await control('Contact span').selectOption(String(hit.contacts.length));
  await control('Contact ID').fill('stale_contact');
  await close();
  await button('Undo').click();
  await saved();
  await scene();
  assert.equal(await control('Contact ID').inputValue(), 'stale_contact');
  assert.match(await control('Contact status').textContent(), /Saved contact changed/);
  await button('Save contact').click();
  assert.match(await control('Contact status').textContent(), /Reset the form/);
  await button('Reset contact form').click();
  assert.notEqual(await control('Contact ID').inputValue(), 'stale_contact');
  await close();
  const inserted = result.poses.find((p) => !hit.poses.some((old) => old.id === p.id));
  assert.ok(inserted);
  await scene();
  await control('Prop ID').fill('missing_key_prop');
  await control('Prop from pose').selectOption(inserted.id);
  await close();
  await button('Undo').click();
  await saved();
  await scene();
  assert.equal(await control('Prop from pose').inputValue(), inserted.id);
  assert.match(await control('Prop from pose').locator('option:checked').textContent(), /missing/);
  await button('Add prop').click();
  assert.match(await control('Prop status').textContent(), /pose/i);
  await button('Reset prop form').click();
  await close();
  await scene();
  await control('Prop ID').fill('discarded_prop');
  await close();
  await page.selectOption('#outcome', 'miss');
  await scene();
  assert.match(await control('Prop status').textContent(), /discarded when changing move or outcome/);
  assert.notEqual(await control('Prop ID').inputValue(), 'discarded_prop');
  await close();
  console.log(
    'PASS prop/contact typed forms retained across unrelated step and span changes, conflicts blocked, explicit reset and outcome-switch warning'
  );
}
