# DEV-04 — Idea Orbit (`思緒星軌`)

> An interactive 3D creative ideation galaxy built with **Three.js (WebGL)**, native ES Modules, and a **Python / FastAPI** container backend (`v0.11.0`).

---

## English Documentation

### Overview
**Idea Orbit** is a 3D mind-mapping and modular ideation tool designed for illustration, storytelling, product design, and creative planning. Combining **multilingual word-chain (*shiritori*) association** with **multi-layer orbital recombination**, it lets creators orbit around a central topic in 3D space, lock or shuffle dimensions, drift freely between ideas, and capture unexpected cross-disciplinary combinations.

### Key Features
- **Four Interactive 3D View Modes**:
  - **3D Orbits (`立體星軌`)**: Intersecting tilted spatial rings around a geometric Himmeli star core with `+Z` alignment detection.
  - **Flat Disc (`平面同心軌`)**: Top-down concentric star-chart view for structured radial comparison.
  - **Free Drift (`自由浮游`)**: Organic 3D spherical drift with hover proximity arcs, focus locking (`◎`), speed control (`0.0x–2.5x`), and cross-ring or same-category chaining.
  - **Projector Mode (`全螢幕投影`)**: Distraction-free full-screen stage with single-line map callouts, compact/full card toggle, and quick background/BGM settings (`ESC` to exit).
- **8-Dimension Customizable Galaxy (`2–8` Rings)**:
  - Ships with 8 creative dimensions in `frontend/data/words.json` (*Motif*, *Scene*, *Action*, *Craft*, *Mood*, *Lighting*, *Composition*, *Era*; 5 active by default, toggleable up to 8) and a `1–6` combo count selector.
- **Multilingual Word Banks & UI (`i18n.js`)**:
  - Supports **Traditional Chinese / English / Japanese** UI switching, plus independent word-bank language toggles (`ZH / JP / EN`) and custom language codes via the `_Languages` Excel tab.
- **Data Import, Export & In-App Spreadsheet**:
  - Supports **Excel / Numbers (`.xlsx`)**, **CSV (`.csv`)**, and **Google Sheet** links (data category tabs placed first, `_Languages` and `_Guide_使用說明` placed at the end).
  - Includes an in-app multi-tab **Sheet View** editor, `IMG:` thumbnail support, **Creative Purpose Prompt** copy, and **Markdown (`.md`)** note export.
- **Atmosphere, Audio & Project Persistence**:
  - Includes **Nippon Colors** card palettes, 5 ambient background modes (*Off*, *Nippon Color Tiles*, *Meteor Shower*, *Quiet Night Sky*, *Sakura Snow*), and 2 looped acoustic study BGM tracks (`night_library_piano.m4a`, `twilight_study.m4a`).
  - Supports inline 3D `TOPIC` click-to-edit, `Save` / `Save As` multiple projects in browser storage, and optional **BYOK (Bring Your Own Gemini API Key)** word expansion inside Settings (`⚙`).

### Project Structure
```text
DEV-04_3D接龍微模組發想星系/
├── Dockerfile                # Linux container for Render / Hugging Face Spaces
├── requirements.txt          # Python dependencies (FastAPI, uvicorn, openpyxl, google-genai, httpx)
├── run_local.py              # Zero-setup local launcher (FastAPI or stdlib HTTP fallback)
├── .env.example              # Environment variable template
├── backend/
│   ├── main.py               # FastAPI server, API routes & static hosting
│   ├── xlsx_service.py       # Multi-sheet Excel (.xlsx), CSV & Google Sheet parser/exporter
│   └── ai_service.py         # Optional BYOK Gemini API word expansion service
├── frontend/
│   ├── index.html            # Start Hub, 3D Workspace, I/O Modal & Settings
│   ├── manifest.json         # PWA manifest
│   ├── css/style.css         # Dark glassmorphic UI & 2D floating node labels
│   ├── data/words.json       # Default 8-dimension trilingual word bank
│   ├── audio/                # Looped acoustic study BGM (.m4a)
│   ├── samples/              # Sample SVG assets for IMG: thumbnail testing
│   └── js/
│       ├── main.js           # Three.js scene, orbits, drift, projector & UI state
│       ├── dataLoader.js     # Word bank loaders, Google Sheet fallback & local persistence
│       ├── bgmEngine.js      # Cross-fading <audio> BGM controller
│       └── i18n.js           # Trilingual UI localization (ZH / EN / JP)
├── DEVLOG.md                 # Traditional Chinese changelog (v0.1.0 – v0.11.0)
└── DEVLOG_EN.md              # English changelog (v0.1.0 – v0.11.0)
```

### Usage

#### 1. Run Locally
```bash
python3 run_local.py
# Open http://127.0.0.1:8766/ in your browser
```
`run_local.py` automatically uses FastAPI/uvicorn if installed, or falls back to Python's built-in `ThreadingHTTPServer` with matching `/api/*` routes so it runs even without `pip install`.

#### 2. Container Deployment (Full Features: `.xlsx`, Google Sheet Proxy & BYOK AI)
- **Hugging Face Spaces**: Create a Space with **Docker (Blank)**; the provided `Dockerfile` exposes port `7860`.
- **Render**: Create a **Web Service** linked to your GitHub repository with **Docker** runtime (auto-binds `$PORT`).
- **GitHub Pages (Static Frontend Only)**: Deploying `frontend/` via GitHub Pages runs the 3D galaxy, BGM, local storage, Markdown export, and public CSV reading client-side, without Python `/api/*` endpoints.

#### 3. Multi-Sheet Excel (`.xlsx`) Format
1. **Data Tabs (Sheets `1..N`)**: Each tab represents a category group; each column is one orbit ring, with multilingual entries separated by `/` (e.g., `風鈴 / ふうりん / Wind Chime`).
2. **`_Languages` Tab**: Defines available language codes (e.g., `ZH`, `JP`, `EN` or custom codes like `KR`, `FR`, `ES`).
3. **`_Guide_使用說明` Tab**: Placed last with trilingual usage & AI prompt instructions.
4. **Apple Numbers Users**: Choose **File → Export To → Excel (`.xlsx`)** or **CSV** before uploading.

### Inspiration & Acknowledgments
- **Original Concept**: The core idea, multi-dimensional ideation workflow, and creative vision of **Idea Orbit** are original creations by the author, drawing partial conceptual inspiration from **Shimpei Takahashi's (高橋晋平) TEDxTokyo talk** — [*"Play this word game to come up with original ideas"* (`新しいアイデアのつくり方`)](https://www.youtube.com/watch?v=ldybnuFxdiQ) — on using *shiritori* word-chain association to spark new ideas, as well as the traditional color aesthetics of [Nippon Colors](https://nipponcolors.com/).
- **AI-Assisted Development**: The software architecture, 3D WebGL implementation, backend services, and iterative UI engineering were developed with AI-assisted coding via **Google Antigravity**.

### License
This project is licensed under the **MIT License**.
The software is provided **"AS IS"**, without warranty of any kind, express or implied, including but not limited to the warranties of merchantability, fitness for a particular purpose, and noninfringement.

---

## 繁體中文說明

### 專案簡介（Overview）
**Idea Orbit（思緒星軌）** 是一個結合「**多語接龍（しりとり）聯想**」與「**多維度微模組疊加**」的 3D 互動式創意發想工具（前端採用 Three.js / WebGL 與原生 ES Modules，後端採用 Python / FastAPI 容器架構），適用於繪畫插畫、文字創作、產品設計與企劃發想。

### 主要功能（Features）
- **四種 3D 互動視圖模式**：
  - **立體星軌**：圍繞雙層交錯 Himmeli 幾何星芒核心的多角度傾斜軌道，支援 `+Z` 正前方自動對齊偵測。
  - **平面同心軌**：俯視星盤視角，清楚對照各圈詞彙組合。
  - **自由浮游**：詞彙於 3D 空間自由飄飛，支援滑鼠指向連線、點擊鎖定焦點（`◎`）、速度調整（`0.0x–2.5x`）及跨類／同類接龍切換。
  - **全螢幕投影**：無側欄純淨舞台模式，提供單線地圖引導標記（Callout）與背景／音樂快速設定（按 `ESC` 退出）。
- **8 維度動態星系（`2～8` 圈）**：內建 `物象靈感`、`使用情境`、`互動動作`、`質感工藝`、`情緒風格`、`光影色彩`、`空間構圖`、`時代背景`（預設開啟 5 圈，可自由切換至 8 圈），搭配 `1～6 組` 組合上限選單。
- **多語切換與外部字庫整合**：支援 `繁體中文 / English / 日本語` 介面切換與 `ZH / JP / EN` 詞庫獨立開關；支援 **Excel / Numbers (`.xlsx`)**、**CSV (`.csv`)** 與 **Google Sheet** 連結匯入（資料分頁置於最前，`_Languages` 與 `_Guide_使用說明` 置於最後），並內建 **試算表彈窗檢視**、`IMG:` 圖片縮圖、創作 Prompt 複製與 Markdown 匯出。
- **氛圍視覺、書房音樂與進度保存**：支援日本傳統色卡片配色、5 種背景動畫、2 首無縫循環夜讀 BGM、點擊 3D 中央 `TOPIC` 即時編輯、`儲存 / 另存新檔` 多專案管理，以及設定頁選配之 **BYOK Gemini API** 擴充功能。

### 使用方式（Usage）
1. **本機啟動**：
   ```zsh
   python3 run_local.py
   # 於瀏覽器開啟 http://127.0.0.1:8766/
   ```
   （即使尚未 `pip install` 額外套件，亦會自動以 Python 內建 HTTP 伺服器提供完整 `/api/*` 功能。）
2. **雲端部署**：透過專案內建 `Dockerfile` 可直接部署至 **Hugging Face Spaces（Docker）** 或 **Render**；若僅需純靜態展示 `frontend/`，亦可透過 GitHub Actions 部署至 **GitHub Pages**。

### 靈感來源與致謝（Inspiration & Acknowledgments）
- **原創構想**：本專案的核心概念、多維度發想邏輯與產品意念皆為作者原創構想，並參考了 **高橋晋平（Shimpei Takahashi）於 TEDxTokyo 的演講**——[〈新しいアイデアのつくり方〉（*Play this word game to come up with original ideas*）](https://www.youtube.com/watch?v=ldybnuFxdiQ)中以文字接龍（しりとり）激發靈感的部分概念啟發，以及 [Nippon Colors](https://nipponcolors.com/) 的日本傳統色彩美學。
- **AI 輔助開發**：具體的程式碼架構、Three.js 3D 互動介面、Python 後端服務與版本迭代實作，皆透過 **Google Antigravity** 進行 AI 輔助開發完成。

### 授權條款（License）
本專案採用 **MIT License** 授權條款釋出。
本軟體依「**現狀（AS IS）**」提供，不附帶任何明示或暗示之擔保，包括但不限於適售性、特定用途適用性及未侵權之擔保；作者或著作權人對因使用本軟體而產生之任何損害概不負責。


---

## 日本語ガイド

### プロジェクト概要（Overview）
**Idea Orbit（思緒星軌）** は、「**多言語しりとり連想**」と「**多次元マイクロモジュールの組み合わせ**」を融合した 3D インタラクティブ発想ツールです（フロントエンドは Three.js / WebGL・ネイティブ ES Modules、バックエンドは Python / FastAPI コンテナ構成）。イラスト・ストーリー創作・プロダクトデザイン・企画立案など幅広いクリエイティブ用途に対応しています。

### 主な機能（Features）
- **4 つの 3D インタラクティブ表示モード**：
  - **立體星軌（3D オービット）**：Himmeli 風の立体星形コアを中心に、異なる角度で交差する軌道と `+Z` 正面の自動整列検出を備えています。
  - **平面同心軌（フラットディスク）**：真上からの同心円チャート表示で、各リングの組み合わせを俯瞰できます。
  - **自由浮游（フリードリフト）**：語彙が 3D 空間を自由に漂い、ホバー時の近接リンク、クリックによるフォーカス固定（`◎`）、速度調整（`0.0x–2.5x`）、カテゴリ横断／同カテゴリ連鎖を切り替えられます。
  - **全螢幕投影（プロジェクターモード）**：サイドバーを隠したフルスクリーン表示で、単一のコールアウト線によるマップ風リストと背景・BGM クイック設定を提供します（`ESC` で終了）。
- **8 次元のカスタマイズ可能な軌道（`2〜8` リング）**：`物象靈感`・`使用情境`・`互動動作`・`質感工藝`・`情緒風格`・`光影色彩`・`空間構圖`・`時代背景` の 8 カテゴリを収録（初期状態は 5 リング有効、最大 8 リングまで切り替え可能）し、`1〜6` 組の出力上限を選択できます。
- **多言語対応と外部データ連携**：UI は `繁體中文 / English / 日本語` の切り替えに対応し、単語データ側も `ZH / JP / EN` の個別オン・オフや Excel の `_Languages` シートによる独自言語コード追加が可能です。**Excel / Numbers (`.xlsx`)**・**CSV (`.csv`)**・**Google スプレッドシート** の読み込み／書き出しに対応し（データシートを先頭、`_Languages` と `_Guide_使用說明` を末尾に配置）、アプリ内スプレッドシート編集、`IMG:` サムネイル表示、プロンプトコピー、Markdown 出力を備えています。
- **演出・BGM・プロジェクト保存**：日本の伝統色カードテーマ、5 種類の背景アニメーション、2 曲のシームレスループ学習用 BGM、3D 中央 `TOPIC` の直接クリック編集、`保存 / 名前を付けて保存`、設定画面から任意で利用できる **BYOK Gemini API** 拡張機能を搭載しています。

### 使い方（Usage）
1. **ローカル起動**：
   ```zsh
   python3 run_local.py
   # ブラウザで http://127.0.0.1:8766/ を開く
   ```
   （追加パッケージ未インストールの環境でも、Python 標準の HTTP サーバーで `/api/*` を含む全機能が動作します。）
2. **デプロイ**：同梱の `Dockerfile` により **Hugging Face Spaces（Docker）** や **Render** へそのままデプロイできます。`frontend/` のみの静的公開であれば、GitHub Actions 経由で **GitHub Pages** にも公開可能です。

### インスピレーションと謝辞（Inspiration & Acknowledgments）
- **オリジナル構想**：本プロジェクトの核となる発想ロジック・多次元クリエイティブ構造は作者のオリジナル構想であり、**高橋晋平（Shimpei Takahashi）氏の TEDxTokyo 講演**「[新しいアイデアのつくり方（*Play this word game to come up with original ideas*）](https://www.youtube.com/watch?v=ldybnuFxdiQ)」におけるしりとり発想のヒント、ならびに [Nippon Colors](https://nipponcolors.com/) の日本の伝統色美学から着想を得ています。
- **AI 支援開発**：具体的なコード設計、Three.js 3D インタラクション、Python バックエンド実装および継続的な改善は、**Google Antigravity** を用いた AI 支援開発によって構築されました。

### ライセンス（License）
本プロジェクトは **MIT License** のもとで公開されています。
本ソフトウェアは「**現状のまま（AS IS）**」提供され、商品性、特定目的への適合性、権利非侵害を含め、明示または黙示を問わずいかなる保証も行いません。
