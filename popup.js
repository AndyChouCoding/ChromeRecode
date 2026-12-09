const recordBtn = document.getElementById('recordBtn');
const shotBtn = document.getElementById('shotBtn');
const statusEl = document.getElementById('status');
const timerEl = document.getElementById('timer');
const messageEl = document.getElementById('message');
const formatsEl = document.getElementById('formats');
const settingsBtn = document.getElementById('settingsBtn');

let timerId = null;
let messageTimer = null;

function send(type) {
  return chrome.runtime.sendMessage({ target: 'background', type });
}

function showMessage(text, kind = 'ok') {
  clearTimeout(messageTimer);
  messageEl.textContent = text;
  messageEl.className = `message ${kind}`;
  if (kind === 'ok') {
    messageTimer = setTimeout(() => { messageEl.textContent = ''; }, 2500);
  }
}

function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

function render(state) {
  const recording = !!state?.recording;
  document.body.classList.toggle('recording', recording);
  statusEl.textContent = recording ? '錄影中' : '待命中';
  recordBtn.querySelector('.label').textContent = recording ? '停止錄影' : '開始錄影';

  clearInterval(timerId);
  timerId = null;
  if (recording) {
    const tick = () => { timerEl.textContent = formatElapsed(Date.now() - state.startTime); };
    tick();
    timerId = setInterval(tick, 1000);
  } else {
    timerEl.textContent = '';
  }
}

recordBtn.addEventListener('click', async () => {
  recordBtn.disabled = true;
  try {
    const res = await send('toggle-recording');
    if (!res?.ok) throw new Error(res?.error || '操作失敗');
    render(res.state);
    showMessage(res.state.recording ? '已開始錄影，可關閉此視窗。' : '錄影已停止，正在儲存…');
  } catch (err) {
    showMessage(err.message, 'error');
  } finally {
    recordBtn.disabled = false;
  }
});

shotBtn.addEventListener('click', async () => {
  shotBtn.disabled = true;
  try {
    const res = await send('screenshot');
    if (!res?.ok) throw new Error(res?.error || '截圖失敗');
    showMessage('截圖已儲存到下載資料夾。');
  } catch (err) {
    showMessage(err.message, 'error');
  } finally {
    shotBtn.disabled = false;
  }
});

function renderFormats(settings) {
  const video = VIDEO_FORMATS[settings.videoFormat].label;
  const image = IMAGE_FORMATS[settings.imageFormat].label;
  formatsEl.textContent = `格式：錄影 ${video} ・ 截圖 ${image}`;
}

settingsBtn.addEventListener('click', () => chrome.runtime.openOptionsPage());

// 狀態可能被快捷鍵或「分頁關閉自動停止」改變，同步更新畫面。
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'session' && changes.recState) render(changes.recState.newValue);
  if (area === 'local' && changes.settings) loadSettings().then(renderFormats);
});

send('get-state').then((res) => render(res?.state));
loadSettings().then(renderFormats);
