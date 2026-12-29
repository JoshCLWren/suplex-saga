/* Sends one message to the Capy desktop app. Start it first: capy --remote-debugging-port=9222
   node tools/agents/capy.cjs "Thread name" "Message" */
const { chromium } = require('playwright-core');
(async () => {
  const [thread, message] = process.argv.slice(2);
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const page = browser.contexts()[0].pages().find((x) => x.url().startsWith('capy://'));
  await page.getByText(thread).first().click();
  if (message) {
    await page.locator('[contenteditable="true"], textarea').last().click();
    await page.keyboard.type(message);
    await page.keyboard.press('Enter');
  }
  await page.waitForTimeout(5000);
  console.log((await page.evaluate(() => document.body.innerText)).slice(-2000));
  await browser.close();
})();
