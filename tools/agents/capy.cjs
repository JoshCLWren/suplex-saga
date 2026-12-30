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
    const fs = require('fs');
    const stateDir = `${process.env.XDG_STATE_HOME || process.env.HOME + '/.local/state'}/agent-loop`;
    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(
      `${stateDir}/capy.status`,
      `status=sent\nlast_epoch=${Math.floor(Date.now() / 1000)}\ntask=${message.replace(/\n/g, ' ')}\n`
    );
  }
  await page.waitForTimeout(5000);
  console.log((await page.evaluate(() => document.body.innerText)).slice(-2000));
  await browser.close();
})();
