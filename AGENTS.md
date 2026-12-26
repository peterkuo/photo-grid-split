# photo-grid-split 專案規則

此為獨立的 GitHub Pages 純前端靜態 Web App（IG 九宮格與無縫全景切圖 / Grid Splitter，Top 100 #060）。先讀全域指示指定的共用庫 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案具體例外優先。用繁體中文（台灣）溝通。

- 每次施工先從共用庫唯讀檢查規範更新與收件匣（`node tools/audit.mjs changes photo-grid-split`、`node tools/dispatch.mjs inbox photo-grid-split`），再依序查 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先讀完第一、二層且不擅改真人原話與憲法）、`docs/RIGHTS.md` 與 Git 工作區。
- 單一專案開工與日常維護嚴格隔離，不讀其他專案。討論定案、出現隱性技術取捨、解坑或換題時依共用庫 `docs/KNOWLEDGE.md` 追加記錄並定期壓縮；使用者說「`收尾`」時依標準收尾 SOP 辦理。
- 版號與預覽：交付內容修改後、首次預覽前先跑 `node tools/prepare-preview.mjs`（維持 `version.js` 嚴格格式 `const RELEASE = 'v001';`，試作期畫面頁首顯示 `v001 · Beta · by TaiOne`），再跑 `node --test tools/verify.mjs`、共用庫 `stability-lint.mjs` 與 `stability-smoke.mjs`。
- 歷史版本與離線單檔：`offline.html` 不含 `serviceWorker`、`goatcounter`、`fetch(`、`localStorage.clear()`，腳本內一律使用 `setAttribute('href', ...)` / `setAttribute('src', ...)` 以符合 `verify.mjs` 與 `history.mjs` 靜態安全掃描。
- 新 App 首發遵循 **GH 單線發布解耦**：完成驗收、乾淨本機 `git commit`、登記 Local `catalog.mjs` 與釋放鎖後，統一由常駐窗口「GH 發布員」單線建倉、推送與啟用 Pages。

## 本專案特有規格與例外

- **產品分類**：(C) 可泛化全球工具（無硬地區限定，不標 `data-region`）。
- **核心原則**：100% 瀏覽器本機處理，照片絕不上傳、零後端、零廣告、無 40MB+ AI 模型、無 COOP/COEP 依賴。
- **iOS Safari 記憶體保護**：上傳大圖自動降採樣至最長邊 `4096 px`；匯出 ZIP 或單張時逐格重用單一 `1080 px` 寬度 Canvas 編碼，絕不建立整張超大合併畫布。
- **純 JS ZIP 打包**：`zip.js` 採 STORE 模式（無壓縮封裝已壓縮 JPG/PNG），零外部依賴、即時且相容 macOS/Windows/iOS/Android。
- **開箱互動範例**：`samples.js` 以 Canvas 程式即時繪製 3 組無版權風景／建築光影範例（暮色群山、海岸地平線、光影拱廊），零外部圖片資源。
- **Beta 期狀態**：目前為 `v001 · Beta`（已內建完整 18 語系 UI 與 `tools/directory-names.json` 18 語系名稱）；日後轉正式版移除 `Beta` 前須先通過 5 角色黑盒假人驗貨（Persona QA）。
