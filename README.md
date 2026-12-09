# Tab Recorder

**English** | [繁體中文](#繁體中文)

## English

A lightweight Chrome extension (Manifest V3) that records the current tab — video and audio — with one click, and takes instant screenshots.

### Features

- **Record / Stop** — click once to start recording the current tab, click again to stop. The video is saved automatically as `recording-YYYYMMDD-HHmmss.webm` (or `.mp4`).
- **Instant screenshot** — captures the visible area of the current tab and saves it as `screenshot-YYYYMMDD-HHmmss.png` (or `.jpg` / `.webp`).
- **Selectable save formats** (v1.1.0) — choose the recording format (WebM / MP4) and screenshot format (PNG / JPEG / WebP) once on the settings page; it applies to every recording and screenshot, including keyboard shortcuts.
- A red `REC` badge on the toolbar icon and an elapsed timer in the popup while recording.
- Recording continues after the popup is closed; if the recorded tab is closed, recording stops and the file is saved automatically.
- Tab audio stays audible while recording.
- Keyboard shortcuts: `Alt+Shift+R` to record, `Alt+Shift+S` to take a screenshot (`Option+Shift` on macOS). Customize them at `chrome://extensions/shortcuts`.
- No dependencies, no build step — plain HTML, CSS and JavaScript.

### Installation

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top-right corner).
4. Click **Load unpacked** and select this folder.
5. (Optional) Pin Tab Recorder to the toolbar from the puzzle-piece menu.

Requires Chrome 116 or later.

### Usage

| Action | How |
|---|---|
| Start recording | Click the toolbar icon → **開始錄影** (Start recording), or press `Alt+Shift+R` |
| Stop recording | Click the icon → **停止錄影** (Stop recording), or press `Alt+Shift+R` again |
| Take a screenshot | Click the icon → **即時截圖** (Screenshot), or press `Alt+Shift+S` |
| Change save formats | Click the icon → **⚙ 設定** (Settings), or right-click the icon → **Options** |

Files are saved to your default Downloads folder.

### How it works

| File | Role |
|---|---|
| `manifest.json` | Permissions: `tabCapture`, `offscreen`, `downloads`, `activeTab`, `storage` |
| `background.js` | Service worker: recording state, screenshots, downloads, shortcuts |
| `offscreen.html/js` | Captures the tab stream and records it with `MediaRecorder` (MV3 service workers cannot use media APIs directly) |
| `settings.js` | Shared format definitions and settings storage |
| `options.html/css/js` | Settings page (save formats) |
| `popup.html/css/js` | User interface |
| `icons/` | Extension icons |

### Known limitations

- Restricted pages (`chrome://` pages, the Chrome Web Store, etc.) cannot be recorded or captured; an error message is shown instead.
- WebM files produced by `MediaRecorder` lack duration metadata, so seeking may be unreliable in some players. Chrome and VLC play them fine; `ffmpeg -i in.webm -c copy out.webm` fixes the metadata. Choosing MP4 avoids this.
- MP4 recording requires a newer Chrome that supports MP4 in `MediaRecorder`; if unsupported, the option is disabled on the settings page.
- The recording format cannot be changed while recording.
- Only the tab that was active when recording started is recorded, even if you switch tabs.
- The UI is in Traditional Chinese.

---

## 繁體中文

Chrome 擴充功能（Manifest V3）：一鍵錄製目前分頁（含聲音），並提供即時截圖。

## 功能

- **錄影 / 停止**：按一下開始錄製目前分頁，再按一下停止，自動下載 `recording-YYYYMMDD-HHmmss.webm`（或 `.mp4`）
- **即時截圖**：擷取目前分頁可視範圍，自動下載 `screenshot-YYYYMMDD-HHmmss.png`（或 `.jpg` / `.webp`）
- **可選儲存格式**（v1.1.0）：在設定頁選一次錄影格式（WebM / MP4）與截圖格式（PNG / JPEG / WebP），之後所有錄影與截圖（含快捷鍵）皆套用
- 錄影中工具列圖示顯示紅色 `REC`，popup 顯示錄影時間
- 關閉 popup 不影響錄影；被錄的分頁關閉時會自動停止並存檔
- 快捷鍵：`Alt+Shift+R` 錄影、`Alt+Shift+S` 截圖（macOS 為 `Option+Shift`），可在 `chrome://extensions/shortcuts` 修改

## 安裝

1. 開啟 `chrome://extensions`
2. 右上角開啟「開發人員模式」
3. 點「載入未封裝項目」，選擇此資料夾
4. 建議將 Tab Recorder 釘選到工具列

需求：Chrome 116 以上。

## 手動測試步驟

| # | 步驟 | 預期結果 |
|---|---|---|
| 1 | 載入擴充功能 | `chrome://extensions` 無錯誤 |
| 2 | 開一個有影片的網頁 → 點圖示 →「開始錄影」 | 圖示出現 `REC`，popup 開始計時，分頁聲音仍可聽到 |
| 3 | 關閉 popup，等幾秒再打開 | 按鈕顯示「停止錄影」，計時持續 |
| 4 | 按「停止錄影」 | `REC` 消失，下載資料夾出現可播放的 `.webm` |
| 5 | 按「即時截圖」 | 下載資料夾出現目前畫面的 `.png` |
| 6 | 在 `chrome://extensions` 頁面按錄影或截圖 | popup 顯示「此頁面受 Chrome 限制…」錯誤 |
| 7 | 錄影中直接關閉被錄的分頁 | 自動停止並下載 `.webm` |
| 8 | 使用快捷鍵錄影 / 截圖 | 同上述行為；失敗時圖示短暫顯示 `!` |
| 9 | popup 按「⚙ 設定」（或圖示右鍵 →「選項」） | 開啟設定頁；popup 顯示目前格式 |
| 10 | 設定頁將錄影改為 MP4、截圖改為 JPEG / WebP，關閉後重開 | 顯示「已儲存」；重開設定頁、popup、重啟瀏覽器後設定仍保留 |
| 11 | 依新設定錄影、截圖（按鈕與快捷鍵各一次） | 下載 `.mp4` / `.jpg` / `.webp`，皆可正常開啟播放 |
| 12 | 錄影中開啟設定頁 | 錄影格式選單停用並顯示提示；截圖格式仍可修改 |

## 架構

| 檔案 | 說明 |
|---|---|
| `manifest.json` | 權限：`tabCapture`、`offscreen`、`downloads`、`activeTab`、`storage` |
| `background.js` | Service worker：狀態管理、截圖、下載、快捷鍵 |
| `offscreen.html/js` | 取得分頁串流並以 `MediaRecorder` 錄製（MV3 service worker 無法直接使用媒體 API） |
| `settings.js` | 共用的格式定義與設定讀寫 |
| `options.html/css/js` | 設定頁（儲存格式） |
| `popup.html/css/js` | 使用者介面 |
| `icons/` | 擴充功能圖示 |

## 已知限制

- Chrome 限制的頁面（`chrome://`、Chrome 線上應用程式商店等）無法錄影或截圖。
- `MediaRecorder` 產生的 `.webm` 不含總長度資訊，部分播放器拖曳進度條可能不順；Chrome、VLC 可正常播放。需要時可用 `ffmpeg -i in.webm -c copy out.webm` 修復，或在設定改用 MP4。
- MP4 錄影需要支援 `MediaRecorder` MP4 的較新版 Chrome；不支援時設定頁的 MP4 選項會停用。
- 錄影中無法變更錄影格式。
- 錄影期間切換到其他分頁，仍只會錄原本的分頁。
