// 設定頁：選擇錄影 / 截圖格式，變更即存入 chrome.storage.local。

const videoSel = document.getElementById('videoFormat');
const imageSel = document.getElementById('imageFormat');
const videoNote = document.getElementById('videoNote');
const statusEl = document.getElementById('status');

let recording = false;
let statusTimer = null;

function showStatus(text, kind = 'ok') {
  clearTimeout(statusTimer);
  statusEl.textContent = text;
  statusEl.className = `status ${kind}`;
  if (kind === 'ok') statusTimer = setTimeout(() => { statusEl.textContent = ''; }, 2000);
}

function fillSelect(select, formats, defaultKey, isSupported = () => true) {
  for (const [key, def] of Object.entries(formats)) {
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = `${def.label}（.${def.ext}）`;
    if (key === defaultKey) opt.textContent += '－預設';
    if (!isSupported(key)) {
      opt.disabled = true;
      opt.textContent += '－此瀏覽器不支援';
    }
    select.append(opt);
  }
}

function renderVideoNote() {
  videoSel.disabled = recording;
  const selected = videoSel.selectedOptions[0];
  if (recording) {
    videoNote.textContent = '錄影中無法變更錄影格式，停止錄影後即可修改。';
    videoNote.className = 'note warn';
  } else if (selected?.disabled) {
    videoNote.textContent = '目前選擇的格式此瀏覽器不支援，請改選其他格式。';
    videoNote.className = 'note warn';
  } else {
    videoNote.textContent = 'WebM 相容性最佳；MP4 需較新版本的 Chrome。';
    videoNote.className = 'note';
  }
}

function applySettings(settings) {
  videoSel.value = settings.videoFormat;
  imageSel.value = settings.imageFormat;
  renderVideoNote();
}

async function onChange(patch) {
  try {
    applySettings(await saveSettings(patch));
    showStatus('已儲存');
  } catch (err) {
    showStatus(`儲存失敗：${err?.message || err}`, 'error');
  }
}

videoSel.addEventListener('change', () => onChange({ videoFormat: videoSel.value }));
imageSel.addEventListener('change', () => onChange({ imageFormat: imageSel.value }));

// 同步其他設定頁 / 錄影狀態的變化。
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) loadSettings().then(applySettings);
  if (area === 'session' && changes.recState) {
    recording = !!changes.recState.newValue?.recording;
    renderVideoNote();
  }
});

async function init() {
  fillSelect(videoSel, VIDEO_FORMATS, DEFAULT_SETTINGS.videoFormat,
    (key) => key === 'webm' || !!supportedVideoMimeType(key));
  fillSelect(imageSel, IMAGE_FORMATS, DEFAULT_SETTINGS.imageFormat);
  const { recState } = await chrome.storage.session.get('recState');
  recording = !!recState?.recording;
  applySettings(await loadSettings());
}

init();
