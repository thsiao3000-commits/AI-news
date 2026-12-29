// 把新的新聞併進 site/news.json：node scripts/add.mjs new.json
// 會去掉重複的、排好順序、刪掉過期的、更新時間。有任何錯誤就完全不寫入
import fs from 'node:fs';
import { merge } from './lib.mjs';
const file = new URL('../site/news.json', import.meta.url), src = process.argv[2];
if (!src) { console.error('用法：node scripts/add.mjs new.json'); process.exit(1); }
const r = merge(JSON.parse(fs.readFileSync(file, 'utf8')), JSON.parse(fs.readFileSync(src, 'utf8')));
(r.warnings || []).forEach(w => console.log('注意 ' + w));
if (r.errors.length) { r.errors.forEach(e => console.error('錯誤 ' + e)); console.error('沒有寫入任何東西'); process.exit(1); }
if (r.skipped.length) console.log('已經有了，跳過：' + r.skipped.join('、'));
if (!r.added.length) { console.log('沒有新的新聞可以加'); process.exit(0); }
fs.writeFileSync(file, JSON.stringify(r.data, null, 1) + '\n');
console.log(`加了 ${r.added.length} 則，刪掉過期的 ${r.removed.length} 則，現在共 ${r.data.items.length} 則`);
