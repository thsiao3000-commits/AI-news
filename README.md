# AI 商業新聞

每天更新的 AI 產業商業新聞，加上 NVIDIA 相關新聞，中文和英文都有。

網站：https://thsiao3000-commits.github.io/AI-news/ （只看 NVIDIA：網址後面加 `#nvidia`）

純靜態網頁，沒有建置步驟。

- `site/news.json`：新聞資料，每天只改這個檔案
- `site/app.js`、`site/style.css`、`site/index.html`：畫面和互動
- `scripts/lib.mjs`：資料規則、合併和刪舊；`scripts/check.mjs` 檢查；`scripts/add.mjs` 加新聞
- [`docs/UPDATE.md`](docs/UPDATE.md)：每日更新的步驟

## 預覽和測試

```
npm run check
npm run test:data
npm run dev
npm ci && npx playwright install chromium webkit && npm test
```

## 上線

推到 `main` 會先檢查資料、用瀏覽器測試，通過才發佈到 GitHub Pages。沒通過就不會上線，網站停在前一版。Settings > Pages 的 Source 要選 GitHub Actions。

- 只加新聞：不用換版本號，頁面每次打開都會重新抓新聞。
- 改了網站本身：`package.json`、`package-lock.json`、`site/version.json`、`site/app.js` 的 `VERSION`、`site/index.html` 的版本號和 `?v=` 都要一起換，讀者才會自動換到新版。漏改會檢查失敗。

重點由 AI 讀過原文後改寫，數字以原始報導為準。內容是新聞整理，不是投資建議。
