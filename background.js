// Service worker: 管理錄影狀態、截圖、下載與 offscreen document。

importScripts('settings.js');

const OFFSCREEN_URL = 'offscreen.html';
const IDLE_STATE = { recording: false };

// ---------- 狀態 ----------

async function getState() {
  const { recState } = await chrome.storage.session.get('recState');
  return recState || IDLE_STATE;
}

async function setState(state) {
  await chrome.storage.session.set({ recState: state });
}

async function updateBadge(recording) {
  await chrome.action.setBadgeBackgroundColor({ color: '#d93025' });
  await chrome.action.setBadgeText({ text: recording ? 'REC' : '' });
  await chrome.action.setTitle({ title: recording ? 'Tab Recorder（錄影中）' : 'Tab Recorder' });
}

// 沒有 popup 可顯示錯誤時（例如快捷鍵），用 badge 短暫提示。
async function flashError(message) {
  await chrome.action.setBadgeBackgroundColor({ color: '#f29900' });
  await chrome.action.setBadgeText({ text: '!' });
  await chrome.action.setTitle({ title: `Tab Recorder：${message}` });
  setTimeout(async () => updateBadge((await getState()).recording), 3000);
}

// ---------- 工具 ----------

function timestamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function friendlyError(err) {
  const msg = err?.message || String(err);
  if (/chrome pages|cannot access|cannot be captured|chrome:\/\/|extensions gallery|webstore/i.test(msg)) {
    return '此頁面受 Chrome 限制，無法錄影或截圖（例如 chrome:// 頁面、線上應用程式商店）。';
  }
  if (/activeTab|not been invoked|has not been granted/i.test(msg)) {
    return '缺少分頁權限，請先點擊擴充功能圖示再操作。';
  }
  if (/active stream/i.test(msg)) {
    return '此分頁已在被擷取中。';
  }
  return msg;
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) throw new Error('找不到目前的分頁。');
  return tab;
}

// ---------- Offscreen document ----------

async function hasOffscreen() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_URL)],
  });
  return contexts.length > 0;
}

let creatingOffscreen = null;
async function ensureOffscreen() {
  if (await hasOffscreen()) return;
  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen
      .createDocument({
        url: OFFSCREEN_URL,
        reasons: ['USER_MEDIA'],
        justification: '使用 MediaRecorder 錄製分頁畫面與聲音',
      })
      .finally(() => {
        creatingOffscreen = null;
      });
  }
  await creatingOffscreen;
}

async function closeOffscreenIfIdle() {
  const state = await getState();
  const { pendingDownloads = [] } = await chrome.storage.session.get('pendingDownloads');
  if (!state.recording && pendingDownloads.length === 0 && (await hasOffscreen())) {
    await chrome.offscreen.closeDocument();
  }
}

// ---------- 錄影 ----------

async function startRecording() {
  const current = await getState();
  if (current.recording) return current;

  const tab = await getActiveTab();
  const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
  const { videoFormat } = await loadSettings();
  await ensureOffscreen();

  const sessionId = crypto.randomUUID();
  const res = await chrome.runtime.sendMessage({
    target: 'offscreen',
    type: 'start',
    streamId,
    sessionId,
    videoFormat,
  });
  if (!res?.ok) {
    await closeOffscreenIfIdle();
    throw new Error(res?.error || '無法開始錄影。');
  }

  const state = { recording: true, startTime: Date.now(), tabId: tab.id, sessionId };
  await setState(state);
  await updateBadge(true);
  return state;
}

async function stopRecording() {
  const current = await getState();
  if (!current.recording) return current;

  if (await hasOffscreen()) {
    // 實際存檔在 offscreen 回傳 recording-ready 後進行。
    await chrome.runtime.sendMessage({ target: 'offscreen', type: 'stop' });
  }
  await setState(IDLE_STATE);
  await updateBadge(false);
  return IDLE_STATE;
}

async function toggleRecording() {
  const state = await getState();
  return state.recording ? stopRecording() : startRecording();
}

// 錄影結束時，只在結束的是「目前這段」錄影才重設狀態（避免誤關新開始的錄影）。
async function resetIfSession(sessionId) {
  const state = await getState();
  if (state.recording && state.sessionId === sessionId) {
    await setState(IDLE_STATE);
    await updateBadge(false);
  }
}

async function saveRecording(url, ext = VIDEO_FORMATS.webm.ext) {
  const id = await chrome.downloads.download({
    url,
    filename: `recording-${timestamp()}.${ext}`,
    saveAs: false,
  });
  const { pendingDownloads = [] } = await chrome.storage.session.get('pendingDownloads');
  await chrome.storage.session.set({ pendingDownloads: [...pendingDownloads, id] });

  // 小檔案可能在登記前就已下載完成，補做一次檢查。
  const [item] = await chrome.downloads.search({ id });
  if (item && item.state !== 'in_progress') await finishDownload(id);
}

async function finishDownload(id) {
  const { pendingDownloads = [] } = await chrome.storage.session.get('pendingDownloads');
  if (!pendingDownloads.includes(id)) return;
  await chrome.storage.session.set({ pendingDownloads: pendingDownloads.filter((d) => d !== id) });
  await closeOffscreenIfIdle();
}

// 錄影檔（blob URL）下載完成後，關閉 offscreen document 以釋放記憶體。
chrome.downloads.onChanged.addListener(async (delta) => {
  const done = delta.state && ['complete', 'interrupted'].includes(delta.state.current);
  if (done) await finishDownload(delta.id);
});

// ---------- 截圖 ----------

// Service worker 沒有 URL.createObjectURL，以 base64 data URL 交給 chrome.downloads。
async function blobToDataUrl(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:${blob.type};base64,${btoa(binary)}`;
}

// captureVisibleTab 只支援 png / jpeg，其他格式（WebP）以 OffscreenCanvas 轉檔。
async function convertImage(dataUrl, mime, quality) {
  const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: mime, quality });
  if (blob.type !== mime) throw new Error(`此瀏覽器不支援轉存為 ${mime}，請到設定改用其他格式。`);
  return blobToDataUrl(blob);
}

async function takeScreenshot() {
  const tab = await getActiveTab();
  const { imageFormat } = await loadSettings();
  const fmt = IMAGE_FORMATS[imageFormat];

  let dataUrl;
  if (imageFormat === 'jpeg') {
    dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: 'jpeg',
      quality: Math.round(IMAGE_QUALITY * 100),
    });
  } else {
    dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
    if (imageFormat !== 'png') dataUrl = await convertImage(dataUrl, fmt.mime, IMAGE_QUALITY);
  }

  await chrome.downloads.download({
    url: dataUrl,
    filename: `screenshot-${timestamp()}.${fmt.ext}`,
    saveAs: false,
  });
}

// ---------- 訊息與快捷鍵 ----------

const handlers = {
  'get-state': async () => ({ state: await getState() }),
  'toggle-recording': async () => ({ state: await toggleRecording() }),
  screenshot: async () => {
    await takeScreenshot();
    return {};
  },
  // 來自 offscreen：錄影結束（使用者停止或分頁關閉）。
  'recording-ready': async (msg) => {
    await resetIfSession(msg.sessionId);
    await saveRecording(msg.url, msg.ext);
    return {};
  },
  'recording-error': async (msg) => {
    await resetIfSession(msg.sessionId);
    await flashError(msg.error || '錄影失敗');
    await closeOffscreenIfIdle();
    return {};
  },
};

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target !== 'background' || !handlers[msg.type]) return;
  handlers[msg.type](msg)
    .then((data) => sendResponse({ ok: true, ...data }))
    .catch((err) => sendResponse({ ok: false, error: friendlyError(err) }));
  return true; // 非同步回應
});

chrome.commands.onCommand.addListener(async (command) => {
  try {
    if (command === 'toggle-recording') await toggleRecording();
    else if (command === 'take-screenshot') await takeScreenshot();
  } catch (err) {
    await flashError(friendlyError(err));
  }
});
