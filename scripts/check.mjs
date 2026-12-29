// 檢查 site/news.json 和版本號。有錯就用結束碼 1 停下來，網站不會上線
import fs from 'node:fs';
import { check } from './lib.mjs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let data, errors = [], warnings = [];
try { data = JSON.parse(read('site/news.json')); } catch (e) { errors.push('site/news.json 不是有效的 JSON：' + e.message); }
if (data) ({ errors, warnings } = check(data));
const v = JSON.parse(read('package.json')).version, places = {
  'package-lock.json': JSON.parse(read('package-lock.json')).version, 'site/version.json': JSON.parse(read('site/version.json')).version,
  'site/app.js': read('site/app.js').match(/VERSION = '([^']+)'/)?.[1], ...Object.fromEntries([...read('site/index.html').matchAll(/([\w.]+)\?v=([\d.]+)/g)].map(m => ['site/index.html 的 ' + m[1], m[2]])),
};
for (const [k, x] of Object.entries(places)) if (x !== v) errors.push(`版本號不一致：package.json 是 ${v}，${k} 是 ${x}`);
warnings.forEach(w => console.log('注意 ' + w)); errors.forEach(e => console.error('錯誤 ' + e));
if (errors.length) { console.error(`共 ${errors.length} 個錯誤，不能上線`); process.exit(1); }
console.log(`沒問題：${data.items.length} 則，其中 NVIDIA ${data.items.filter(i => i.nvidia).length} 則，更新時間 ${data.updated}，網站 v${v}`);
