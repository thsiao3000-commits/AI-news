import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { check, merge, normUrl, KEEP } from '../scripts/lib.mjs';
const NOW = new Date('2026-12-30T00:00:00Z');
const item = (n, o = {}) => ({ id: `20261229-story-${n}`, date: '2026-12-29', category: 'chips', nvidia: false, title: { zh: `測試用的新聞標題 ${n}`, en: `Test headline ${n}` }, summary: { zh: '這是測試用的重點，'.repeat(6), en: 'This is a summary used only in tests, long enough to pass.' }, source: { zh: '測試來源', en: 'Test source' }, url: `https://example.com/story-${n}`, ...o });
const NV = { nvidia: true, title: { zh: 'Nvidia 測試標題', en: 'Nvidia test headline' } };
const base = n => ({ updated: '2026-12-29T07:20+08:00', added: { date: '2026-12-29', ids: ['20261229-story-old-0'] }, items: Array.from({ length: n }, (_, i) => item('old-' + i)) });

test('現在的新聞資料沒有錯誤', () => assert.deepEqual(check(JSON.parse(fs.readFileSync(new URL('../site/news.json', import.meta.url)))).errors, []));
test('合併：新的在最上面，重複的 id 和網址跳過', () => {
  const r = merge(base(12), [item('new', { id: '20261230-new', date: '2026-12-30' }), item('old-1'), item('dup', { url: 'https://www.example.com/story-old-2/?utm_source=x' })], NOW);
  assert.deepEqual(r.errors, []); assert.deepEqual(r.added, ['20261230-new']); assert.equal(r.skipped.length, 2); assert.equal(r.data.items[0].id, '20261230-new'); assert.equal(r.data.updated, '2026-12-30T08:00+08:00');
});
test('NVIDIA 新聞不占 60 則，也不會被擠掉', () => {
  const nv = Array.from({ length: 30 }, (_, i) => item('nv-' + i, { ...NV, id: `20261201-nv-${i}`, date: '2026-12-01' }));
  const r = merge(base(KEEP.max), [item('x', { id: '20261230-x', date: '2026-12-30' }), ...nv], NOW);
  assert.deepEqual(r.errors, []); assert.equal(r.data.items.filter(i => i.nvidia).length, 30); assert.equal(r.data.items.filter(i => !i.nvidia).length, KEEP.max); assert.equal(r.removed.length, 1);
});
test('上架則數：自動記錄，同一天累加，換一天重算，沒加到就不動', () => {
  const a = merge(base(12), [item('n1'), item('n2'), item('old-1')], NOW); assert.deepEqual(a.errors, []); assert.deepEqual(a.data.added, { date: '2026-12-30', ids: ['20261229-story-n1', '20261229-story-n2'] });
  const b = merge(a.data, [item('n3')], new Date('2026-12-30T10:00:00Z')); assert.deepEqual(b.data.added, { date: '2026-12-30', ids: ['20261229-story-n3', '20261229-story-n1', '20261229-story-n2'] });
  const c = merge(b.data, [item('n4')], new Date('2026-12-30T16:30:00Z')); assert.deepEqual(c.data.added, { date: '2026-12-31', ids: ['20261229-story-n4'] }); // 台北已經是 31 日
  assert.deepEqual(merge(c.data, [item('n4')], new Date('2027-01-01T00:00:00Z')).data, c.data);
  for (const x of [undefined, { date: '2026-12-29', ids: [] }, { date: '2026-12-28', ids: ['20261229-story-old-0'] }, { date: '2026-12-29', ids: ['20261229-gone'] }]) assert.ok(check({ ...base(12), added: x }, '2026-12-30').errors.length, JSON.stringify(x));
});
test('過期的會刪掉', () => {
  const r = merge(base(12), [item('a', { id: '20261210-a', date: '2026-12-10' }), item('b', { ...NV, id: '20261020-b', date: '2026-10-20' })], NOW);
  assert.deepEqual(r.added, []); assert.equal(r.data.items.length, 12);
});
test('壞資料會被擋下', () => {
  for (const o of [{ url: 'http://example.com/a' }, { url: 'https://news.google.com/x' }, { category: '晶片' }, { nvidia: 'yes' }, { nvidia: true }, { date: '2026-02-30' }, { date: '2027-01-05' }, { id: 'Bad ID' }, { title: { zh: '只有中文的標題' } }, { title: { zh: '中文標題在這裡', en: 'English 標題' } }, { summary: { zh: '太短', en: 'short' } }, { note: 'x' }])
    assert.ok(merge(base(12), [item('bad', o)], NOW).errors.length, JSON.stringify(o));
  assert.ok(check({ updated: '2026-12-29', items: [] }).errors.length); assert.ok(check(null).errors.length);
});
test('網址帶編號時，不同編號不算重複', () => assert.notEqual(normUrl('https://a.com/news?id=1'), normUrl('https://a.com/news?id=2')));
