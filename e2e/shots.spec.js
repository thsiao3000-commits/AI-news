import { test } from '@playwright/test';
test('畫面截圖', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop');
  const shot = async n => { const b = (await page.screenshot({ type: 'jpeg', quality: 45, scale: 'css' })).toString('base64'); for (let i = 0; i < b.length; i += 4000) console.log(`IMG ${info.project.name}-${n} ${b.slice(i, i + 4000)}`); };
  const second = () => page.locator('.day').nth(1).evaluate(e => scrollBy(0, e.getBoundingClientRect().top - 250));
  await page.goto('./'); await page.locator('article').first().waitFor(); await page.waitForTimeout(1200); await shot('zh');
  await second(); await shot('zh2');
  await page.evaluate(() => scrollTo(0, 0)); await page.locator('#lang').click(); await page.waitForTimeout(500); await shot('en');
  await second(); await shot('en2');
  await page.evaluate(() => scrollTo(0, 0)); await page.locator('#lang').click(); await page.locator('#nv').click();
  console.log('文字', info.project.name, JSON.stringify(await page.locator('.day, #added').allInnerTexts()));
});
