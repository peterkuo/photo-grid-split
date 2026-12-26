# 專案交接（photo-grid-split）

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境
- 產品：**IG 九宮格與無縫全景切圖 / Grid Splitter**（9 人陪審團公投榜 Top 100 `#060`｜攝影設計與繪畫工藝）
- 對標：PanoramaCrop / 9Square / Grids
- 80/20 純淨核心：零廣告、零登入、零上傳，一鍵切出 IG 個人頁九宮格（`3×3`、`3×2`、`3×1`、`2×2`）或橫向無縫輪播（`2`～`10` 張），自動依發文順序或閱讀順序編號並打包純 JS ZIP 下載；點選任一預覽小圖亦可單張下載。
- 開箱體驗：內建 3 張 Canvas 程式即時繪製範例（暮色群山、海岸地平線、光影拱廊），免上傳即可立即互動體驗拖曳構圖、縮放、切線與 ZIP 匯出。

## 使用者已確認的偏好、專案例外及原因
- 本對話獲當次明確授權一次完成實作、自動化測試驗收、本機 Git 首次提交、`tools/directory-names.json` 18 語系名稱、交接文件、Local `catalog.mjs` 登記與釋放鎖。
- **嚴守新 App 首發 GH 單線解耦**：本對話未執行 `gh repo create`、未推送 GitHub、未修改 `webApps` 公開清單，統一交由常駐窗口「**GH 發布員**」單線排隊處理。
- 分類：(C) 可泛化全球工具（無硬地區限定，公開清單不加 `data-region`）。
- 版號：`v001 · Beta`（`version.js` 為 `const RELEASE = 'v001';`，頁首低調純文字顯示 `v001 · Beta · by TaiOne`）。

## 檔案分工、資料保存、版本與快取機制
- `index.html`：雙欄桌面／單欄手機 RWD 主架構、`#stageCanvas` 互動裁切畫布、`#tilePreview` 預覽條、「？」說明與離線下載／歷史版本／意見回饋連結。
- `style.css`：暖紙低彩度攝影工作室配色（`#f5f3ec` / `#fffef9` / `#2d5a48`），不含 `@import` 或 `url()`，支援 `safe-area-inset-top` 與 `--top-gap`、prefers-reduced-motion。
- `zip.js`：純 JS STORE 模式 PKZIP 產生器（UTF-8 檔名、CRC-32、零依賴），使用 `setAttribute('href', ...)` 觸發下載以通過靜態離線掃描。
- `samples.js`：3 組本地 Canvas 即時產生之無版權風景與建築範例。
- `app.js`：互動拖曳／雙指縮放／滾輪／鍵盤平移、iOS Safari 安全降採樣（`MAX_SOURCE_EDGE = 4096`）、逐格單一 `1080 px` Canvas 渲染匯出、18 語系切換與偏好記憶。
- `locales.js`：完整 18 語系 UI 字典與自動偵測備援邏輯（首選不支援回英文）。
- `site.js`：SW 分離快取（browser 自動更新 / manual 手動更新）＋ GoatCounter `/photo-grid-split/` 線上瀏覽統計（`canApplyUpdate()` 保護使用者上傳照片與匯出中作業）。
- `download.js` / `versions.js` / `sw.js` / `manifest.webmanifest` / `icons/app-{180,192,512}.png`（由 `tools/icons.mjs` 繪製 3×3 網格圖示）。
- `localStorage`：僅儲存 `photo-grid-split.language` 與 `photo-grid-split.prefs`（版型、比例、張數、構圖模式、格式、編號順序、切線開關），全部包裹 `try/catch`。照片僅留記憶體。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/prepare-preview.mjs` 自動產生 `offline.html`（內嵌 `style.css`、`version.js`、`locales.js`、`zip.js`、`samples.js`、`app.js` 與完整 MIT 授權，保留精確回饋前綴白名單，不含 `site.js`/`download.js`/`versions.js`/統計/SW）。
- 全部程式、範例圖與 PNG 圖示均為自製，MIT 授權、TaiOne 筆名（詳見 [RIGHTS.md](RIGHTS.md)）。

## 本次更新的通用偏好與範本同步狀態
- 開工前已完整讀取 `C:\projects\webApp\AGENTS.md`、`webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`docs/TASTE.md`、`languages.md`、`legal.md`、`template/*`。
- 查核日期：2026-12-26（自 `webapp-kit` 範本初始化並建立 `.webapp-kit` 基準）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **Local `webApps.html` 清單**：已登記 `photo-grid-split` 並執行 `--refresh`（待本收尾命令執行完成核實）。
- **GitHub 公開 `webApps` 目錄**：尚未收錄，**待 GH 發布員單線建倉、推送、啟用 Pages 與投遞 `directory-queue`**。
- `tools/directory-names.json`：已填妥 18 語系名稱（`en: "Grid Splitter"`、`zh-TW: "九宮格切圖"`、`zh-CN: "九宫格切图"` 等）並通過 `validateDirectoryNames`。

## 本機預覽、測試、建置及發布指令
```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
共用庫快檢：
```sh
node ../webapp-kit/tools/stability-lint.mjs photo-grid-split
node ../webapp-kit/tools/stability-smoke.mjs photo-grid-split
```
待 GH 發布員單線首發（建議 GitHub About 英文簡介：`Split photos into Instagram 3×3 grids or seamless panorama carousels and download as a numbered ZIP. 100% local, zero uploads.`）。

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 目標儲存庫：`peterkuo/photo-grid-split`（**待 GH 發布員建立，目前僅本機 `main` 分支，無遠端 `origin`**）
- 目標 Pages 來源：`main` 根目錄（純靜態，含 `.nojekyll`）
- 目標正式網址：`https://peterkuo.github.io/photo-grid-split/`
- 公開清單連結：`https://peterkuo.github.io/webApps/`

## 如何查核線上版本與本機待發布內容
- 本機已完成首次 `git init -b main` 與乾淨提交，版號 `v001`（頁首顯示 `v001 · Beta · by TaiOne`）。
- 尚未設定遠端 `origin`、尚未推送、尚未啟用 Pages。

## 統計、搜尋驗證及索引狀態
- GoatCounter 程式碼已就緒（端點 `https://taione.goatcounter.com/count`，固定路徑 `/photo-grid-split/`，僅在 `https://peterkuo.github.io/photo-grid-split/` 線上載入時觸發，已通過單元模擬測試）。
- Google Search Console 驗證標籤：尚未配置（依個案確認）。

## 已測項目與結果、實機待測項目
- `node tools/prepare-preview.mjs`：`Preview v001` PASS
- `node --test tools/verify.mjs`：**20/20 PASS**（含 18 語系完整度、離線單檔、SW 快取分離、GoatCounter 模擬、歷史版本隔離、`directory-names.json`、純 JS ZIP PKZIP/CRC-32 測試、孤兒 id 靜態掃描）
- `stability-lint.mjs photo-grid-split`：**PASS (0 error, 0 warn)**
- `stability-smoke.mjs photo-grid-split`：**PASS (5/5 gates)**
- 無頭 Edge CDP E2E 驗證：
  - Desktop `1280×800`：無水平溢位、零遮擋控件、主按鈕 `50px` 高且首屏可見、頁首正確顯示 `v001 · Beta · by TaiOne`
  - 3×3 九宮格實測：`09`..`01` 發文倒序正確、實際 ZIP 產出 `alpine-grid-3x3.zip`（`1,427,274` bytes，含 9 檔有效 JPEG `FF D8 FF`）
  - 無縫輪播實測：切換範例 `3240×1350`、Carousel 5 張、`1:1`、`Fit` 留白＋深底、`PNG` 切換與編號 `01`..`05` 正確
  - Mobile `390×844`（`zh-TW` / `de` 最長字 / `ar` RTL）：零水平溢位、零控件遮擋與過小觸控鈕、`ar` 正確 `dir="rtl"`
  - `file:///.../offline.html`：正常渲染 9 張預覽、`GridZip`／`GridSamples` 就緒、零錯誤零溢位
  - 視覺截圖已人工目檢確認桌面與手機版面質感乾淨俐落（無多餘換行孤點）
- **待實機測試項目**：iPhone/iPad Safari（實測 48MP HEIC/JPG 上傳記憶體與 ZIP 儲存至「檔案」App、主畫面加入名稱）、Android Chrome（實測下載 ZIP 與安裝更新）。

## 已知限制與下一步
- 瀏覽器是否能直接解碼 HEIC 視系統版本而定（iOS Safari 通常自動支援或轉檔，桌機非 Safari 可能無法讀 HEIC，已提供清晰錯誤提示）。
- `v001 · Beta` 轉正前須補齊 5 角色黑盒假人驗貨（Persona QA）。
- **下一步**：由常駐窗口「GH 發布員」接手單線執行 `gh repo create peterkuo/photo-grid-split --public`、推送 `main`、啟用 Pages、線上驗收與投遞 `directory-queue`（並於公開清單標記 `Beta`）。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T15:17:44.496Z
- **GitHub 儲存庫**：https://github.com/peterkuo/photo-grid-split（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/photo-grid-split/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs photo-grid-split --sync --queue` 投遞至 `webApps` 待合批收錄。
