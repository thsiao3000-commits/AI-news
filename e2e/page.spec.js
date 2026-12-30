import { test, expect } from '@playwright/test';
import fs from 'node:fs';
const read = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const V = read('package.json').version, N = read('site/news.json').items, NV = N.filter(i => i.nvidia);
const PAGE = 40, first = n => Math.min(PAGE, n);

test.beforeEach(async ({ page }) => {
  page.on('pageerror', e => { throw e; });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); // 字型載不到也要能用
  page.on('request', r => { const h = new URL(r.url()).hostname; if (!/^(127\.0\.0\.1|fonts\.(googleapis|gstatic)\.com)$/.test(h)) throw new Error('連到外面：' + r.url()); });
});
const fits = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const open = async (page, u = './') => { await page.goto(u); await expect(page.locator('article').first()).toBeVisible(); };

test('首頁：版本號在最上面，新聞都在，不會超出畫面', async ({ page }) => {
  await open(page); await expect(page.locator('#ver')).toHaveText('v' + V); await expect(page.locator('#meta')).toContainText('新聞更新');
  expect((await page.locator('#ver').boundingBox()).y).toBeLessThan(40);
  await expect(page.locator('#stats b').first()).toHaveText(String(N.length)); await expect(page.locator('article')).toHaveCount(first(N.length));
  await expect(page.locator('article h2').first()).toHaveText(N[0].title.zh); await fits(page);
  while (await page.locator('#more').count()) await page.locator('#more').click();
  await expect(page.locator('article')).toHaveCount(N.length); await fits(page);
  const links = await page.locator('article h2 a').evaluateAll(a => a.map(x => [x.href, x.target, x.rel])); expect(links.every(([h, t, r]) => h.startsWith('https://') && t === '_blank' && r === 'noopener')).toBe(true);
});
const zhDay = d => { const [, m, n] = d.split('-').map(Number); return `${m} 月 ${n} 日`; };
const enDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const onDay = (l, d) => l.filter(i => i.date === d).length;
test('每天幾則跟著篩選走，上方寫最近一天上架幾則', async ({ page }) => {
  const last = N.map(i => i.added).sort().at(-1), A = N.filter(i => i.added === last).length, An = NV.filter(i => i.added === last).length, day = page.locator('.day').first(), add = page.locator('#added');
  const en = enDay(last), s = n => n === 1 ? 'story' : 'stories';
  await open(page); await expect(add).toHaveText(`${zhDay(last)}新上架 ${A} 則（NVIDIA ${An} 則），依原文發布日期排列`);
  await expect(day).toContainText(zhDay(N[0].date)); await expect(day).toContainText(`· 共 ${onDay(N, N[0].date)} 則`);
  await page.locator('#nv').click(); await expect(day).toContainText(zhDay(NV[0].date)); await expect(day).toContainText(`· 共 ${onDay(NV, NV[0].date)} 則`); await expect(add).toContainText(`新上架 ${A} 則`);
  await page.locator('#lang').click(); await expect(day).toContainText(`· ${onDay(NV, NV[0].date)} ${s(onDay(NV, NV[0].date))}`); await expect(add).toHaveText(`${A} ${s(A)} added ${en} (${An} NVIDIA), listed by original publication date`); await fits(page);
});
test('每則都寫哪天加入本站', async ({ page }) => {
  await open(page); const w = page.locator('article .when');
  await expect(w).toHaveText(N.slice(0, PAGE).map(i => zhDay(i.added) + '加入本站')); await expect(w.first()).toBeVisible();
  await page.locator('#lang').click(); await expect(w).toHaveText(N.slice(0, PAGE).map(i => 'Added to this site ' + enDay(i.added))); await fits(page);
});
test('中英文切換，會記住', async ({ page }) => {
  await open(page); await page.locator('#lang').click();
  await expect(page.locator('h1')).toHaveText('AI Business News'); await expect(page.locator('article h2').first()).toHaveText(N[0].title.en); await expect(page.locator('html')).toHaveAttribute('lang', 'en'); await fits(page);
  expect(await page.locator('header, .bar, footer').evaluateAll(e => e.map(x => x.innerText).join('').replace('中文', ''))).not.toMatch(/\p{Script=Han}/u);
  await page.reload(); await expect(page.locator('h1')).toHaveText('AI Business News'); await page.locator('#lang').click(); await expect(page.locator('h1')).toHaveText('AI 商業新聞');
});
test('一鍵只看 NVIDIA，可以再疊類別，會記住', async ({ page }) => {
  await open(page); await expect(page.locator('#nv')).toContainText(String(NV.length)); await page.locator('#nv').click();
  await expect(page.locator('#nv')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#stats b').first()).toHaveText(String(NV.length));
  await expect(page.locator('article')).toHaveCount(first(NV.length)); await expect(page.locator('article .tag.n')).toHaveCount(first(NV.length)); await fits(page);
  const c = NV[0].category, n = NV.filter(i => i.category === c).length; await page.locator(`.chip[data-cat=${c}]`).click(); await expect(page.locator('article')).toHaveCount(first(n));
  await page.goto('./'); await expect(page.locator('#nv')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#nv').click(); await page.locator('.chip[data-cat=all]').click(); await expect(page.locator('article')).toHaveCount(first(N.length));
});
test('#nvidia 網址直接打開 NVIDIA', async ({ page }) => { await open(page, './#nvidia'); await expect(page.locator('#stats b').first()).toHaveText(String(NV.length)); });
test('已讀和收藏存在瀏覽器', async ({ page }) => {
  await open(page); await page.locator('[data-act=fav]').first().click(); await page.locator('[data-act=read]').first().click(); await page.reload();
  await expect(page.locator('[data-act=fav]').first()).toHaveAttribute('aria-pressed', 'true'); await page.locator('.chip[data-cat=fav]').click(); await expect(page.locator('article')).toHaveCount(1);
  await page.locator('#hideRead').check(); await expect(page.locator('.empty')).toBeVisible();
});
test('有新版本會自動換上，不會一直重新載入', async ({ page }) => {
  let n = 0; await page.route('**/version.json*', r => r.fulfill({ json: { version: '99.0.0' } })); page.on('framenavigated', () => n++);
  await page.goto('./'); await expect(page.locator('#newver')).toBeVisible(); expect(page.url()).toContain('v=99.0.0'); await page.waitForTimeout(800); expect(n).toBeLessThanOrEqual(4);
});
test('新聞每次都重新抓，讀不到會說', async ({ page }) => {
  const seen = []; page.on('request', r => { if (r.url().includes('news.json')) seen.push(r.url()); }); await open(page); expect(seen[0]).toMatch(/news\.json\?t=\d+/);
  await page.route('**/news.json*', r => r.fulfill({ body: '{壞掉' })); await page.reload(); await expect(page.locator('.empty')).toContainText('讀不到');
});
