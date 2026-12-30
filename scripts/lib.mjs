// 新聞資料的規則：檢查、合併、刪舊。check.mjs 和 add.mjs 共用
export const CATS = ['earnings', 'deals', 'products', 'chips', 'policy', 'market'];
export const KEEP = { days: 14, max: 60, nvidiaDays: 60 }; // 一般新聞留 14 天、最多 60 則；NVIDIA 新聞留 60 天、不限則數，也不占那 60 則
const HAN = /\p{Script=Han}/u, NV = /nvidia|輝達|黃仁勳|jensen huang/i;
const BAD_HOST = /(^|\.)(news\.google\.com|t\.co|bit\.ly|lnkd\.in|tinyurl\.com|archive\.(org|is|ph|today)|webcache\.googleusercontent\.com)$/;
const day = s => Date.parse(s + 'T00:00:00Z') / 864e5;
const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(day(s)) && new Date(day(s) * 864e5).toISOString().slice(0, 10) === s;
export const normUrl = u => { const x = new URL(u); return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, '') + (/[?&](id|pid|news_id|idxno)=/.test(x.search) ? x.search : '')).toLowerCase(); };
export const today = (d = new Date()) => new Date(+d + 8 * 36e5).toISOString().slice(0, 10); // 台北日期
export const stamp = (d = new Date()) => new Date(+d + 8 * 36e5).toISOString().slice(0, 16) + '+08:00';

// stored：已經在 news.json 裡的要有 added（加入網站的日期）；new.json 不能自己填，由 add 自動寫
export function checkItem(i, now = today(), stored = false) {
  const e = [], bad = m => e.push(`${i?.id ?? '(沒有 id)'}：${m}`);
  if (!i || typeof i !== 'object') return ['有一則不是物件'];
  const extra = Object.keys(i).filter(k => !['id', 'date', ...(stored ? ['added'] : []), 'category', 'nvidia', 'title', 'summary', 'source', 'url'].includes(k));
  if (extra.length) bad('多了欄位 ' + extra.join('、'));
  if (!/^\d{8}-[a-z0-9]+(-[a-z0-9]+)*$/.test(i.id || '')) bad('id 要是「日期-英文代稱」，例如 20261214-oracle-q2');
  if (!isDay(i.date)) bad('date 要是存在的 YYYY-MM-DD');
  else if (day(i.date) > day(now)) bad('date 在未來');
  if (stored && !(isDay(i.added) && i.added >= i.date && i.added <= now)) bad('added 要是加入網站的日期，不能早於 date 或在未來，由 npm run add 自動寫');
  if (!CATS.includes(i.category)) bad('category 只能是 ' + CATS.join('、'));
  if (typeof i.nvidia !== 'boolean') bad('nvidia 要是 true 或 false');
  for (const [k, min, max] of [['title', 5, 160], ['summary', 40, 900], ['source', 2, 120]]) for (const l of ['zh', 'en']) {
    const s = i[k]?.[l];
    if (typeof s !== 'string' || s.trim() !== s || s.length < min || s.length > max) { bad(`${k}.${l} 要有 ${min} 到 ${max} 個字，前後不能有空白`); continue; }
    if (/[<>]|https?:\/\/|\n/.test(s)) bad(`${k}.${l} 不能有網址、換行或 HTML`);
    if (/[\w.+-]+@[\w-]+\.\w+/.test(s)) bad(`${k}.${l} 不能有電子郵件`);
    if (l === 'en' && HAN.test(s)) bad(`${k}.en 裡有中文字`);
    if (l === 'zh' && k !== 'source' && !HAN.test(s)) bad(`${k}.zh 沒有中文字`);
  }
  try { const u = new URL(i.url); if (u.protocol !== 'https:' || u.username || BAD_HOST.test(u.hostname)) bad('url 要是 https 的原文頁，不能是轉址、短網址或存檔'); } catch { bad('url 不是網址'); }
  if (i.nvidia === true && !['zh', 'en'].every(l => NV.test(i.title?.[l] + i.summary?.[l]))) bad('標成 NVIDIA 的新聞，中英文都要寫出和 Nvidia 的關係');
  return e;
}

export function check(data, now = today()) {
  const errors = [], warnings = [];
  if (!data || !Array.isArray(data.items)) return { errors: ['news.json 要是 {"updated":…,"items":[…]}'], warnings };
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}\+08:00$/.test(data.updated || '')) errors.push('updated 要是台北時間，例如 2026-12-29T07:20+08:00');
  else if (data.updated.slice(0, 10) > now) errors.push('updated 在未來');
  if (data.items.length < 10) errors.push(`只有 ${data.items.length} 則，太少了，可能弄丟資料`);
  if ('added' in data) errors.push('不要在最外層放 added，每則自己的 added 就夠了');
  const ids = new Set(), urls = new Map(); let last = '9999';
  for (const i of data.items) {
    errors.push(...checkItem(i, now, true));
    if (i?.added > String(data.updated).slice(0, 10)) errors.push(i.id + '：added 比 updated 晚');
    if (ids.has(i?.id)) errors.push(i.id + '：id 重複'); ids.add(i?.id);
    try { const u = normUrl(i.url); if (urls.has(u)) errors.push(`${i.id}：和 ${urls.get(u)} 用同一篇原文`); urls.set(u, i.id); } catch { /* 上面已經報過 */ }
    if (i?.date > last) errors.push(i.id + '：順序不對，最新的要在最上面'); last = i?.date;
    if (i?.nvidia === false && NV.test(JSON.stringify([i.title, i.summary]))) warnings.push(i.id + '：提到 Nvidia 但沒有標成 NVIDIA，確認只是順帶提到');
  }
  return { errors, warnings };
}

export function merge(old, fresh, when = new Date()) {
  const now = today(when), errors = [], skipped = [];
  if (!Array.isArray(fresh) || !fresh.length) return { errors: ['新的新聞要是陣列，而且至少一則'] };
  for (const i of fresh) errors.push(...checkItem(i, now));
  if (errors.length) return { errors };
  const ids = new Set(old.items.map(i => i.id)), urls = new Set(old.items.map(i => normUrl(i.url))), add = [];
  for (const i of fresh) {
    if (ids.has(i.id) || urls.has(normUrl(i.url))) { skipped.push(i.id); continue; }
    ids.add(i.id); urls.add(normUrl(i.url)); const { id, date, ...rest } = i; add.push({ id, date, added: now, ...rest });
  }
  let n = 0; const age = i => day(now) - day(i.date);
  const sorted = [...add, ...old.items].sort((a, b) => b.date.localeCompare(a.date));
  const items = sorted.filter(i => i.nvidia ? age(i) <= KEEP.nvidiaDays : age(i) <= KEEP.days && ++n <= KEEP.max);
  const added = add.filter(i => items.includes(i)).map(i => i.id);
  if (!added.length) return { errors: [], warnings: [], data: old, added, skipped, removed: [] };
  const data = { updated: stamp(when), items };
  return { ...check(data, now), data, added, skipped, removed: sorted.filter(i => !items.includes(i)).map(i => i.id) };
}
