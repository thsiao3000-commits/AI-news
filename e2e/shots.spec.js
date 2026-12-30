import { test } from '@playwright/test';
test('畫面截圖', async ({ page }, info) => {
  const shot = n => page.screenshot({ path: `shots/${info.project.name}-${n}.png` });
  await page.goto('./'); await page.locator('article').first().waitFor(); await page.waitForTimeout(1500); await shot('zh');
  await page.locator('.day').nth(1).scrollIntoViewIfNeeded(); await page.locator('.day').nth(1).evaluate(e => scrollBy(0, e.getBoundingClientRect().top - 250)); await shot('zh-day2');
  await page.evaluate(() => scrollTo(0, 0)); await page.locator('#nv').click(); await shot('zh-nv'); await page.locator('#nv').click();
  await page.locator('#lang').click(); await page.waitForTimeout(500); await page.evaluate(() => scrollTo(0, 0)); await shot('en');
  await page.locator('.day').nth(1).evaluate(e => scrollBy(0, e.getBoundingClientRect().top - 250)); await shot('en-day2');
  console.log('文字', info.project.name, JSON.stringify(await page.locator('.day, #added').allInnerTexts()));
});
