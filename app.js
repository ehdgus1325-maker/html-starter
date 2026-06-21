'use strict';

// ---- State ----
let mode = 'url'; // 'url' | 'file'
let videoFile = null; // File when mode === 'file'
let productImages = []; // [{ id, mimeType, data(base64), previewUrl }]
let personImage = null; // { mimeType, data, previewUrl } | null

const $ = (id) => document.getElementById(id);
const MAX_IMG_DIM = 1024;

// ---- Tabs (input mode) ----
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    mode = tab.dataset.mode;
    $('panel-url').classList.toggle('hidden', mode !== 'url');
    $('panel-file').classList.toggle('hidden', mode !== 'file');
  });
});

// ---- Video file selection + drag/drop ----
const dropZone = $('dropZone');
const videoInput = $('videoFile');
videoInput.addEventListener('change', () => setVideoFile(videoInput.files[0]));
['dragover', 'dragenter'].forEach((ev) =>
  dropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropZone.classList.add('drag');
  }),
);
['dragleave', 'drop'].forEach((ev) =>
  dropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag');
  }),
);
dropZone.addEventListener('drop', (e) => {
  const f = e.dataTransfer.files[0];
  if (f) setVideoFile(f);
});

function setVideoFile(f) {
  if (!f) return;
  if (!f.type.startsWith('video/')) {
    showError('동영상 파일만 업로드할 수 있어요.');
    return;
  }
  videoFile = f;
  $('dropText').textContent = `${f.name} (${(f.size / 1024 / 1024).toFixed(1)} MB)`;
}

// ---- Product images ----
$('productFiles').addEventListener('change', async (e) => {
  for (const file of e.target.files) {
    if (!file.type.startsWith('image/')) continue;
    const img = await resizeToBase64(file);
    img.id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    productImages.push(img);
  }
  e.target.value = '';
  renderProductPreviews();
});

function renderProductPreviews() {
  const grid = $('productPreviews');
  grid.innerHTML = '';
  productImages.forEach((img) => {
    grid.appendChild(makeThumb(img.previewUrl, () => {
      productImages = productImages.filter((p) => p.id !== img.id);
      renderProductPreviews();
    }));
  });
}

// ---- Person reference ----
$('personFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file || !file.type.startsWith('image/')) return;
  personImage = await resizeToBase64(file);
  e.target.value = '';
  renderPersonPreview();
});

function renderPersonPreview() {
  const grid = $('personPreview');
  grid.innerHTML = '';
  if (personImage) {
    grid.appendChild(makeThumb(personImage.previewUrl, () => {
      personImage = null;
      renderPersonPreview();
    }));
  }
}

function makeThumb(src, onRemove) {
  const div = document.createElement('div');
  div.className = 'thumb';
  const im = document.createElement('img');
  im.src = src;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '×';
  btn.title = '삭제';
  btn.addEventListener('click', onRemove);
  div.append(im, btn);
  return div;
}

// Resize an image file to <=1024px and return { mimeType, data(base64), previewUrl }.
function resizeToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        let { width, height } = image;
        if (width > MAX_IMG_DIM || height > MAX_IMG_DIM) {
          const scale = MAX_IMG_DIM / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(image, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        resolve({
          mimeType: 'image/jpeg',
          data: dataUrl.split(',')[1],
          previewUrl: dataUrl,
        });
      };
      image.onerror = reject;
      image.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ---- Submit ----
$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError();

  const platform = $('platform').value;
  let source;

  if (mode === 'url') {
    const url = $('videoUrl').value.trim();
    if (!url) return showError('동영상 링크를 입력하거나 파일 업로드 탭을 사용하세요.');
    source = { type: 'url', url };
  } else {
    if (!videoFile) return showError('분석할 동영상 파일을 선택하세요.');
  }

  setLoading(true);
  try {
    if (mode === 'file') {
      setStep('1/3 · 동영상 업로드 중…');
      const uploaded = await uploadVideoToGemini(videoFile);
      source = {
        type: 'file',
        fileUri: uploaded.uri,
        fileName: uploaded.name,
        mimeType: videoFile.type,
      };
    }

    setStep(mode === 'file' ? '2/3 · 장면 분석 중…' : '1/2 · 장면 분석 중…');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 290000);

    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source, platform, productImages, personImage }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '분석에 실패했습니다.');

    setStep(mode === 'file' ? '3/3 · 프롬프트 생성 완료' : '2/2 · 프롬프트 생성 완료');
    renderResults(data);
  } catch (err) {
    setLoading(false);
    $('form').classList.remove('hidden');
    showError(
      err.name === 'AbortError'
        ? '분석 시간이 너무 오래 걸려 중단됐어요. 더 짧은 영상으로 다시 시도해 주세요.'
        : err.message,
    );
  }
});

// Direct resumable upload: ask our API for a session URL, then POST bytes to Gemini.
async function uploadVideoToGemini(file) {
  const startRes = await fetch('/api/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      displayName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    }),
  });
  const startData = await startRes.json();
  if (!startRes.ok) throw new Error(startData.error || '업로드 세션 생성에 실패했습니다.');

  const upRes = await fetch(startData.uploadUrl, {
    method: 'POST',
    headers: {
      'X-Goog-Upload-Command': 'upload, finalize',
      'X-Goog-Upload-Offset': '0',
      'Content-Type': file.type,
    },
    body: file,
  });
  if (!upRes.ok) throw new Error('동영상 업로드에 실패했습니다.');
  const upData = await upRes.json();
  if (!upData.file || !upData.file.uri) throw new Error('업로드 결과가 올바르지 않습니다.');
  return upData.file;
}

// ---- Results ----
function renderResults(data) {
  setLoading(false);
  $('form').classList.add('hidden');
  $('results').classList.remove('hidden');

  $('summary').textContent = data.videoSummary || '';
  const badge = $('platformBadge');
  badge.textContent = platformLabel(data.platform);
  badge.classList.toggle('hidden', !data.platform);

  const cards = $('cards');
  cards.innerHTML = '';
  (data.scenes || []).forEach((s) => cards.appendChild(renderClip(s)));
  $('results').scrollIntoView({ behavior: 'smooth' });
}

function renderClip(s) {
  const clip = document.createElement('div');
  clip.className = 'clip';

  const h = document.createElement('h3');
  h.textContent = `장면 ${s.index} · ${s.startTime}–${s.endTime}`;
  clip.appendChild(h);

  if (s.sceneDescription) {
    const d = document.createElement('p');
    d.className = 'desc';
    d.textContent = s.sceneDescription;
    clip.appendChild(d);
  }

  clip.appendChild(promptBlock('영어 프롬프트 (EN)', s.promptEN));
  clip.appendChild(promptBlock('한국어 프롬프트 (KO)', s.promptKO));

  const notes = [
    s.cameraNotes && `카메라: ${s.cameraNotes}`,
    s.lightingNotes && `조명: ${s.lightingNotes}`,
    s.motionNotes && `움직임: ${s.motionNotes}`,
  ].filter(Boolean);
  if (notes.length) {
    const det = document.createElement('details');
    det.className = 'notes';
    det.innerHTML =
      '<summary>촬영 노트</summary><ul>' +
      notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('') +
      '</ul>';
    clip.appendChild(det);
  }
  return clip;
}

function promptBlock(label, text) {
  const wrap = document.createElement('div');
  wrap.className = 'prompt-block';

  const head = document.createElement('div');
  head.className = 'label';
  const span = document.createElement('span');
  span.textContent = label;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'copy-btn';
  btn.textContent = '복사';
  btn.addEventListener('click', () => copyText(text || '', btn));
  head.append(span, btn);

  const pre = document.createElement('pre');
  pre.textContent = text || '';

  wrap.append(head, pre);
  return wrap;
}

async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      const old = btn.textContent;
      btn.textContent = '복사됨!';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.textContent = old;
        btn.classList.remove('copied');
      }, 1500);
    }
  } catch {
    showError('복사에 실패했어요. 직접 선택해서 복사해 주세요.');
  }
}

$('copyAll').addEventListener('click', () => {
  const blocks = [];
  document.querySelectorAll('.clip').forEach((clip) => {
    const title = clip.querySelector('h3').textContent;
    const pres = clip.querySelectorAll('pre');
    blocks.push(
      `[${title}]\nEN: ${pres[0] ? pres[0].textContent : ''}\nKO: ${pres[1] ? pres[1].textContent : ''}`,
    );
  });
  copyText(blocks.join('\n\n'), $('copyAll'));
});

$('reset').addEventListener('click', () => {
  $('results').classList.add('hidden');
  $('form').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ---- Helpers ----
function setLoading(on) {
  $('loading').classList.toggle('hidden', !on);
  $('submitBtn').disabled = on;
  if (on) $('form').classList.add('hidden');
}
function setStep(text) {
  $('loadingStep').textContent = text;
}
function showError(msg) {
  const el = $('formError');
  el.textContent = msg;
  el.classList.remove('hidden');
}
function hideError() {
  $('formError').classList.add('hidden');
}
function platformLabel(id) {
  return (
    { veo: 'Veo', runway: 'Runway', kling: 'Kling', sora: 'Sora', generic: '일반' }[id] || id || ''
  );
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}
