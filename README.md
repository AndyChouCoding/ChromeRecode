# Tab Recorder

Chrome 擴充功能（Manifest V3）：一鍵錄製目前分頁（含聲音），並提供即時截圖。

## 功能

- **錄影 / 停止**：按一下開始錄製目前分頁，再按一下停止，自動下載 `recording-YYYYMMDD-HHmmss.webm`
- **即時截圖**：擷取目前分頁可視範圍，自動下載 `screenshot-YYYYMMDD-HHmmss.png`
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

## 架構

| 檔案 | 說明 |
|---|---|
| `manifest.json` | 權限：`tabCapture`、`offscreen`、`downloads`、`activeTab`、`storage` |
| `background.js` | Service worker：狀態管理、截圖、下載、快捷鍵 |
| `offscreen.html/js` | 取得分頁串流並以 `MediaRecorder` 錄製（MV3 service worker 無法直接使用媒體 API） |
| `popup.html/css/js` | 使用者介面 |
| `icons/` | 擴充功能圖示 |

## 已知限制

- Chrome 限制的頁面（`chrome://`、Chrome 線上應用程式商店等）無法錄影或截圖。
- `MediaRecorder` 產生的 `.webm` 不含總長度資訊，部分播放器拖曳進度條可能不順；Chrome、VLC 可正常播放。需要時可用 `ffmpeg -i in.webm -c copy out.webm` 修復，或轉成 mp4。
- 錄影期間切換到其他分頁，仍只會錄原本的分頁。
