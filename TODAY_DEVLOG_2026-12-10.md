# 今日進度紀錄 / Daily Progress Summary — 2026-12-10（DEV-04 Idea Orbit）

> 今日共完成 **`v0.9.0`、`v0.10.0` 與 `v0.11.0`** 三個重要迭代，解決了 Google Sheet 匯入誤抓說明頁問題、建立高品質夜讀 BGM、瘦身右側欄、擴充至 8 維度星系並完善雙語開發日誌。

---

## 繁體中文摘要（v0.10.0 ～ v0.11.0 核心完成項目）

1. **Google Sheet 與 Excel／CSV 雙格式匯入徹底修復**
   - 重新調整 `backend/xlsx_service.py` 產生 `.xlsx` 時的分頁順序：**資料分類分頁（Sheet 1..N）置於最前方**，`_Languages` 與 `_Guide_使用說明` 移至最後，徹底解決貼入未帶 `#gid=` 的 Google Sheet 分享連結時讀到說明頁的問題。
   - 新增 CSV 說明頁標題防呆偵測及 `&sheet=` 備援網址解析；移除重複格式按鈕，統一精簡為 **`Excel / Numbers (.xlsx)`** 與 **`Google Sheet / CSV (.csv)`**。
2. **音樂與專案儲存體驗升級**
   - 開始首頁右上角新增 **`🎵 音樂`** 下拉控制面板與音量滑桿（與工作區 `星夜圖書館`／`微光書房` BGM 同步）。
   - 主題輸入旁保留覆蓋同名存檔之 **`💾 儲存`**，並新增獨立 **`另存新檔`** 按鈕。
3. **8 維度星系軌道與組合上限擴展**
   - `frontend/data/words.json` 由 5 圈擴充為 **8 大創作維度**（預設開啟 5 圈，另新增 `光影氛圍 Lighting`、`構圖視角 Composition`、`時代舞台 Era` 供切換至 `2～8 圈`）。
   - 右側即時組合數由 `3 組 / 5 組` 按鈕升級為 **`1～6 組`** 下拉選單。
4. **介面配置、語系聯動與細節統一**
   - `ZH / JP / EN` 詞庫語言按鈕移至「種類軌道」標題右側，使 `#category-group-tabs` 分頁群組與種類按鈕同步跟隨詞庫語言切換；主題欄右上角精簡為無外框放大 `⚙`。
   - 支援 **直接點擊 3D 畫面中央 `TOPIC`** 文字即時編輯並與右側欄雙向同步。
   - 放大工作區 `⌂`（改用 SVG 房屋圖示）與投影模式 `⚙`（內建背景與音樂設定），統一 `⇄ 隨機順序` 與 `🎲 隨機組合` 藍紫漸層配色、統一 `分類標籤` 名稱，並修復彈窗輸入欄與核取方塊深色配色。
5. **雙語完整日誌輸出**
   - 更新 [`DEVLOG.md`](./DEVLOG.md)（新增 `v0.11.0`），並為全專案補齊英文完整版 [`DEVLOG_EN.md`](./DEVLOG_EN.md)（涵蓋 `v0.1.0`～`v0.11.0`）。

---

## English Summary (2026-12-10 Highlights: v0.10.0 – v0.11.0)

1. **Google Sheet Import Fix & Honest Two-Format Controls**
   - Reordered OOXML worksheet generation in `backend/xlsx_service.py` so **data category tabs appear FIRST** (`Sheet 1..N`) and `_Guide_使用說明` moves LAST, fixing the issue where shared Google Sheet URLs without `#gid=` fetched instructions instead of vocabulary rows.
   - Consolidated redundant export/template buttons into **`Excel / Numbers (.xlsx)`** and **`Google Sheet / CSV (.csv)`**.
2. **Start Hub Audio Control & Save / Save As Workflow**
   - Added a **`🎵 Music`** popover + volume slider to the Start Hub synchronized with the workspace BGM tracks (`night_library_piano.m4a` & `twilight_study.m4a`).
   - Added **`Save As`** (`#btn-save-project-as`) alongside overwriting **`💾 Save`**.
3. **8-Dimension Orbit Expansion & 1–6 Combo Selector**
   - Expanded `frontend/data/words.json` to **8 dimensions** (5 enabled by default + `Lighting`, `Composition`, `Era`), supporting `2–8` active rings and a **`1–6`** `<select>` combo limit menu.
4. **Language Sync, Inline 3D Topic Editing & UI Consistency**
   - Relocated `#word-lang-switcher` into Section 3 (Category Orbits) so both `#category-group-tabs` and category pills translate dynamically with the selected word-bank language (`state.activeLangs`).
   - Made the center 3D **`TOPIC`** label directly editable inline, upgraded the Home icon to a `20×20px` crisp SVG, standardized input dark backgrounds (`#0d1428`), matched button gradients, and added Background + BGM settings to Projector Mode's enlarged `⚙` popover.
5. **Full Bilingual History**
   - Updated [`DEVLOG.md`](./DEVLOG.md) through `v0.11.0` and published complete English [`DEVLOG_EN.md`](./DEVLOG_EN.md) (`v0.1.0`–`v0.11.0`).
