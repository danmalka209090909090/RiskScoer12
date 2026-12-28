// Signs in to the live site and leaves it open long enough for it to settle finished games.
const { chromium } = require('playwright');

const SITE = 'https://danmalka209090909090.github.io/RiskScoer12/';

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
    await page.goto(SITE, { waitUntil: 'load', timeout: 90000 });
    await page.fill('#auth-email', process.env.RS_BOT_EMAIL);
    await page.fill('#auth-pass', process.env.RS_BOT_PASSWORD);
    await page.press('#auth-pass', 'Enter');
    await page.waitForFunction('ui.currentUser && !ui.currentUser.isLocal && ui.cloudHydrated', null, { timeout: 60000 });
    const status = await page.evaluate('(state.members.find(m => m.uid === ui.currentUser.uid) || {}).status');
    if (status !== 'approved') throw new Error('The cashier account is not approved in the league yet (status: ' + status + ')');
    await page.waitForTimeout(150000);
    console.log('Settlement pass finished.');
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
