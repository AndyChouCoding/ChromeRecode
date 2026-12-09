// 共用：儲存格式定義與設定讀寫（background / offscreen / popup / options 共用）。
// 注意：offscreen document 只能使用 chrome.runtime，不可呼叫 loadSettings / saveSettings。

const VIDEO_FORMATS = {
  webm: {
    label: 'WebM',
    ext: 'webm',
    mimeTypes: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'],
  },
  mp4: {
    label: 'MP4',
    ext: 'mp4',
    mimeTypes: [
      'video/mp4;codecs=avc1.64001F,mp4a.40.2',
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4;codecs=avc1,opus',
      'video/mp4',
    ],
  },
};

const IMAGE_FORMATS = {
  png: { label: 'PNG', ext: 'png', mime: 'image/png' },
  jpeg: { label: 'JPEG', ext: 'jpg', mime: 'image/jpeg' },
  webp: { label: 'WebP', ext: 'webp', mime: 'image/webp' },
};

const IMAGE_QUALITY = 0.92; // JPEG / WebP 壓縮品質

const DEFAULT_SETTINGS = { videoFormat: 'webm', imageFormat: 'png' };

// 回傳此瀏覽器可用於該格式的 MediaRecorder mimeType；不支援則回傳空字串。
function supportedVideoMimeType(format) {
  const def = VIDEO_FORMATS[format];
  if (!def || typeof MediaRecorder === 'undefined') return '';
  return def.mimeTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

function videoExtFromMime(mimeType) {
  return /^video\/mp4/i.test(mimeType || '') ? VIDEO_FORMATS.mp4.ext : VIDEO_FORMATS.webm.ext;
}

async function loadSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  if (!VIDEO_FORMATS[merged.videoFormat]) merged.videoFormat = DEFAULT_SETTINGS.videoFormat;
  if (!IMAGE_FORMATS[merged.imageFormat]) merged.imageFormat = DEFAULT_SETTINGS.imageFormat;
  return merged;
}

async function saveSettings(patch) {
  const next = { ...(await loadSettings()), ...patch };
  await chrome.storage.local.set({ settings: next });
  return next;
}
