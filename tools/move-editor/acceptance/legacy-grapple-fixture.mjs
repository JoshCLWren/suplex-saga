import { readFile } from 'node:fs/promises';

export async function legacyGrappleFixture() {
  return JSON.parse(
    await readFile(new URL('../../../tests/fixtures/legacy-grapple-ready.json', import.meta.url), 'utf8')
  );
}

/** Preserve existing pose/time expectations in disposable browser sessions without bundling the retired move. */
export async function routeLegacyGrappleFixture(browser) {
  const fixture = await legacyGrappleFixture();
  await browser.route('**/file-moves.json', async (route) => {
    const response = await route.fetch();
    const ids = await response.json();
    await route.fulfill({ response, json: [fixture.id, ...ids.filter((id) => id !== 'snap_suplex')] });
  });
  await browser.route('**/moves/legacy_grapple_ready.json', (route) => route.fulfill({ json: fixture }));
}
