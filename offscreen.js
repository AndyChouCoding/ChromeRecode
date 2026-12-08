// Offscreen document: 取得分頁串流並以 MediaRecorder 錄製。
// 每段錄影是獨立的 session 物件，避免「停止後立刻再錄」時新舊資料互相覆蓋。

let active = null; // 目前錄影中的 session

function pickMimeType() {
  const candidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

function notifyBackground(type, payload = {}) {
  chrome.runtime.sendMessage({ target: 'background', type, ...payload });
}

function releaseMedia(session) {
  session.stream?.getTracks().forEach((t) => t.stop());
  session.audioCtx?.close();
  if (active === session) active = null;
}

async function start(streamId, sessionId) {
  if (active) throw new Error('已在錄影中。');

  const source = { chromeMediaSource: 'tab', chromeMediaSourceId: streamId };
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { mandatory: source },
    video: { mandatory: { ...source, maxWidth: 1920, maxHeight: 1080, maxFrameRate: 30 } },
  });
  const session = { sessionId, stream, audioCtx: null, recorder: null, chunks: [], failed: false };
  active = session;

  try {
    // tabCapture 會讓分頁靜音，把聲音接回喇叭讓使用者仍聽得到。
    session.audioCtx = new AudioContext();
    session.audioCtx.createMediaStreamSource(stream).connect(session.audioCtx.destination);

    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    session.recorder = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) session.chunks.push(e.data);
    };
    recorder.onerror = (e) => {
      session.failed = true;
      releaseMedia(session);
      notifyBackground('recording-error', { sessionId, error: e.error?.message || '錄影發生錯誤' });
    };
    recorder.onstop = () => finalize(session);

    // 被錄的分頁關閉時，串流結束 → 自動停止並存檔。
    stream.getVideoTracks()[0]?.addEventListener('ended', () => stop(session));

    recorder.start(1000);
  } catch (err) {
    releaseMedia(session);
    throw err;
  }
}

function stop(session = active) {
  if (!session) return;
  if (session.recorder && session.recorder.state !== 'inactive') session.recorder.stop();
  else releaseMedia(session);
  if (active === session) active = null; // 立即可開始下一段錄影
}

function finalize(session) {
  releaseMedia(session);
  if (session.failed) return;

  const blob = new Blob(session.chunks, { type: session.recorder.mimeType || 'video/webm' });
  session.chunks = [];
  if (blob.size === 0) {
    notifyBackground('recording-error', { sessionId: session.sessionId, error: '沒有錄到任何內容' });
    return;
  }
  // blob URL 由 background 透過 chrome.downloads 下載；offscreen 關閉時自動釋放。
  notifyBackground('recording-ready', { sessionId: session.sessionId, url: URL.createObjectURL(blob) });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target !== 'offscreen') return;

  if (msg.type === 'start') {
    start(msg.streamId, msg.sessionId)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (msg.type === 'stop') {
    stop();
    sendResponse({ ok: true });
  }
});
