{
'use strict';
/* 版本：改網站才要換，和 package.json、package-lock.json、version.json、index.html 的 ?v= 一致（檢查會擋）。只加新聞不用換 */
const VERSION = '1.2.0';
const PAGE = 40;
const CATS = { earnings: ['財報與營收', 'Earnings'], deals: ['融資與併購', 'Deals & funding'], products: ['產品與合作', 'Products'], chips: ['晶片與算力', 'Chips & compute'], policy: ['政策法規', 'Policy & law'], market: ['股價與評等', 'Stock & ratings'] };
const star = f => `<svg viewBox="0 0 24 24" ${f ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2"'} aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>`;
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const safeUrl = u => /^https:\/\//.test(String(u || '')) ? String(u) : '';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 存不了就只在這次有效 */ } };

let items = [], updated = '', failed = false, ready = false, shown = PAGE;
const marks = load('ainews-marks', {});
const ui = Object.assign({ cat: 'all', nv: false, hideRead: false }, load('ainews-ui', {}));
if (location.hash === '#nvidia') ui.nv = true;
/* 語言：選過就照選的；沒選過時，裝置的語言清單裡有中文就用中文，其他用英文 */
let lang = load('ainews-lang', null);
if (lang !== 'zh' && lang !== 'en') lang = (navigator.languages || [navigator.language]).some(l => /^zh/i.test(l)) ? 'zh' : 'en';
const _ = (zh, en) => lang === 'en' ? en : zh;
const catName = k => CATS[k] ? _(...CATS[k]) : k;

function fmtDay(d) {
  const [y, m, n] = String(d).split('-').map(Number); if (!y) return d;
  const w = new Date(y, m - 1, n);
  return _(`${m} 月 ${n} 日（週${'日一二三四五六'[w.getDay()]}）`, w.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }));
}
const fmtShort = d => { const [y, m, n] = d.split('-').map(Number); return _(`${m} 月 ${n} 日`, new Date(y, m - 1, n).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })); };
function fmtStamp(s) { const m = /^(\d+)-(\d+)-(\d+)T(\d+:\d+)/.exec(s); return m ? `${m[1]}/${+m[2]}/${+m[3]} ${m[4]}` : s; }
const inScope = i => !ui.nv || i.nvidia;
const mk = i => marks[i.id] || {};

function chrome() {
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
  document.title = _('AI 商業新聞', 'AI Business News');
  $('h1').textContent = document.title;
  $('ver').textContent = 'v' + VERSION; $('ver').setAttribute('aria-label', _('網站版本 ', 'Site version ') + VERSION);
  $('meta').textContent = updated ? _(`新聞更新：${fmtStamp(updated)}（台北時間）`, `News updated ${fmtStamp(updated)} (Taipei time)`) : '';
  $('lang').textContent = _('English', '中文'); $('lang').setAttribute('lang', _('en', 'zh-Hant'));
  $('chips').setAttribute('aria-label', _('依類別篩選', 'Filter by category'));
  $('hideText').textContent = _('隱藏已讀', 'Hide read');
  $('foot').textContent = _('每則重點由 AI 讀過原文後改寫，數字以原始報導為準。點標題或來源可開啟原文。已讀和收藏只存在這台裝置的瀏覽器。內容是新聞整理，不是投資建議。', 'Summaries are written by AI after reading the original article; the original report is authoritative. Tap a headline or source to open it. Read and saved marks stay in this browser. This is a news digest, not investment advice.');
  $('newtext').textContent = _('網站有新版本。', 'A new version of this site is available.'); $('renew').textContent = _('更新', 'Update');
}
/* 每則的 added 是加入網站的日期（add.mjs 自動寫）。這裡算最近有新聞加入的那天共幾則；日期寫明，隔天沒更新也不會看錯 */
function addedLine() {
  const last = items.reduce((m, i) => i.added > m ? i.added : m, ''), a = items.filter(i => last && i.added === last), nv = a.filter(i => i.nvidia).length;
  $('added').hidden = !a.length; if (!a.length) return;
  const d = esc(fmtShort(last));
  $('added').innerHTML = _(`${d}新上架 <b>${a.length}</b> 則（NVIDIA ${nv} 則），依原文發布日期排列`, `<b>${a.length}</b> ${a.length === 1 ? 'story' : 'stories'} added ${d} (${nv} NVIDIA), listed by original publication date`);
}
function render() {
  chrome(); if (!ready) { if (failed) $('list').innerHTML = `<p class="empty">${_('新聞資料暫時讀不到，請稍後重新整理。', 'The news could not be loaded. Please refresh in a moment.')}</p>`; return; }
  const scope = items.filter(inScope), nvN = items.filter(i => i.nvidia).length, n = {}; addedLine();
  let unread = 0, fav = 0;
  for (const i of scope) { n[i.category] = (n[i.category] || 0) + 1; if (mk(i).fav) fav++; if (!mk(i).read) unread++; }
  $('stats').innerHTML = [[scope.length, _(ui.nv ? '則 NVIDIA 新聞' : '則新聞', ui.nv ? 'NVIDIA stories' : 'stories')], [unread, _('則未讀', 'unread')], [fav, _('則收藏', 'saved')]].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('');
  $('nv').setAttribute('aria-pressed', ui.nv);
  $('nv').innerHTML = `${ui.nv ? _('只看 NVIDIA 中 ✕', 'NVIDIA only ✕') : _('只看 NVIDIA', 'NVIDIA only')} <span>${ui.nv ? '' : nvN}</span>`;
  const cats = ['all', ...Object.keys(CATS).filter(k => n[k] || k === ui.cat), 'fav']; if (!cats.includes(ui.cat)) ui.cat = 'all';
  $('chips').innerHTML = cats.map(k => `<button type="button" class="chip" data-cat="${k}" aria-pressed="${k === ui.cat}">${k === 'all' ? _('全部', 'All') : k === 'fav' ? '★ ' + _('收藏', 'Saved') : esc(catName(k))}<span>${k === 'all' ? scope.length : k === 'fav' ? fav : n[k] || 0}</span></button>`).join('');
  $('hideRead').checked = !!ui.hideRead;
  const list = scope.filter(i => (ui.cat === 'all' || (ui.cat === 'fav' ? mk(i).fav : i.category === ui.cat)) && !(ui.hideRead && mk(i).read));
  if (!list.length) { $('list').innerHTML = `<p class="empty">${ui.cat === 'fav' ? _('還沒有收藏的新聞，按每則下方的「收藏」就會出現在這裡。', 'Nothing saved yet. Tap Save under a story to keep it here.') : _('這個篩選目前沒有新聞。', 'No stories match this filter.')}</p>`; return; }
  const perDay = {}; for (const i of list) perDay[i.date] = (perDay[i.date] || 0) + 1; // 跟著目前的篩選算，包含還沒展開的
  let html = '', day = '';
  for (const i of list.slice(0, shown)) {
    if (i.date !== day) { day = i.date; const c = perDay[day]; html += `<div class="day">${esc(fmtDay(day))} <span>· ${_(`共 ${c} 則`, `${c} ${c === 1 ? 'story' : 'stories'}`)}</span></div>`; }
    const m = mk(i), u = safeUrl(i.url), t = esc(i.title[lang]), s = esc(i.source[lang]), a = x => u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${x}</a>` : x;
    html += `<article class="${m.read ? 'read' : ''}" data-id="${esc(i.id)}">
      <span class="tag">${esc(catName(i.category))}</span>${i.nvidia ? '<span class="tag n">NVIDIA</span>' : ''}
      <h2>${a(t)}</h2>
      <p>${esc(i.summary[lang])}</p>
      <div class="row">
        <span class="src">${_('來源：', 'Source: ')}${a(s + ' ↗')}${i.added ? `<span class="when">${esc(_(`${fmtShort(i.added)}加入本站`, `Added to this site ${fmtShort(i.added)}`))}</span>` : ''}</span>
        <button type="button" class="btn read${m.read ? ' on' : ''}" data-act="read" aria-pressed="${!!m.read}">${CHECK}${m.read ? _('已讀', 'Read') : _('標記已讀', 'Mark read')}</button>
        <button type="button" class="btn fav${m.fav ? ' on' : ''}" data-act="fav" aria-pressed="${!!m.fav}">${star(m.fav)}${m.fav ? _('已收藏', 'Saved') : _('收藏', 'Save')}</button>
      </div></article>`;
  }
  if (list.length > shown) html += `<button type="button" class="more" id="more">${_(`再看 ${Math.min(PAGE, list.length - shown)} 則（還有 ${list.length - shown} 則）`, `Show ${Math.min(PAGE, list.length - shown)} more (${list.length - shown} left)`)}</button>`;
  $('list').innerHTML = html;
}
const save = () => store('ainews-marks', marks), filter = () => { shown = PAGE; store('ainews-ui', ui); render(); };
function toggle(id, key) { marks[id] = { ...marks[id], [key]: !(marks[id] || {})[key] }; save(); render(); document.querySelector(`article[data-id="${CSS.escape(id)}"] [data-act=${key}]`)?.focus({ preventScroll: true }); }

$('lang').addEventListener('click', () => { lang = lang === 'en' ? 'zh' : 'en'; store('ainews-lang', lang); render(); });
$('nv').addEventListener('click', () => { ui.nv = !ui.nv; history.replaceState(null, '', location.pathname + location.search + (ui.nv ? '#nvidia' : '')); filter(); });
addEventListener('hashchange', () => { if (location.hash === '#nvidia' && !ui.nv) { ui.nv = true; filter(); } });
$('chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; ui.cat = b.dataset.cat; filter(); document.querySelector(`.chip[data-cat="${ui.cat}"]`)?.focus({ preventScroll: true }); });
$('hideRead').addEventListener('change', e => { ui.hideRead = e.target.checked; filter(); });
$('list').addEventListener('click', e => {
  if (e.target.closest('#more')) { const n = shown; shown += PAGE; render(); document.querySelectorAll('article h2 a')[n]?.focus({ preventScroll: true }); return; }
  const id = e.target.closest('article')?.dataset.id, b = e.target.closest('button[data-act]'); if (!id) return;
  if (b) toggle(id, b.dataset.act);
  else if (e.target.closest('a') && !(marks[id] || {}).read) { marks[id] = { ...marks[id], read: true }; save(); setTimeout(render, 150); }
});

/* 新聞：每次打開或切回來都重新抓，網址帶時間，不吃快取 */
let last = 0;
async function news() {
  if (Date.now() - last < 60000) return; last = Date.now();
  try {
    const r = await fetch('news.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0;
    const d = await r.json(); if (!Array.isArray(d.items)) throw 0;
    if (ready && d.updated === updated) return;
    updated = d.updated || ''; items = d.items.filter(i => i && i.id && i.title && i.summary && i.source); ready = true; render();
  } catch { last = 0; if (!ready) { failed = true; render(); } }
}
/* 網站：有新版就自動換上，同一版最多試兩次，免得一直重新載入 */
let newer = '';
async function renew() { try { await fetch(location.pathname, { cache: 'reload' }); } catch { /* 照樣重新載入 */ } const u = new URL(location.href); u.searchParams.set('v', newer); if (u.href === location.href) location.reload(); else location.replace(u); }
async function fresh() {
  try {
    const { version } = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json();
    if (!/^\d+\.\d+\.\d+$/.test(version) || version === VERSION) { $('newver').hidden = true; return; }
    newer = version; const k = 'ainews-try-' + version; let n = 9;
    try { n = +(sessionStorage.getItem(k) || 0); sessionStorage.setItem(k, n + 1); } catch { /* 記不住次數就不自動換，只顯示按鈕 */ }
    if (n < 2) await renew(); else $('newver').hidden = false;
  } catch { /* 沒網路就照常用 */ }
}
$('renew').addEventListener('click', renew);
const wake = () => { news(); fresh(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
addEventListener('pageshow', e => { if (e.persisted) wake(); });
render(); wake();
}
