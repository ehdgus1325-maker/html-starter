// Shared Gemini REST helpers (no SDK; uses Node 18+ global fetch).
// Covers: resumable Files API upload session, file-state polling, and generateContent.

const API_ROOT = 'https://generativelanguage.googleapis.com';

function getApiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY 환경변수가 설정되어 있지 않습니다.');
  return key;
}

function getModel() {
  return process.env.GEMINI_MODEL || 'gemini-2.5-flash';
}

// Start a resumable upload session and return the one-time upload URL the
// browser can POST bytes to directly (keeps the API key server-side).
async function startResumableUpload({ displayName, mimeType, sizeBytes }) {
  const res = await fetch(`${API_ROOT}/upload/v1beta/files?key=${getApiKey()}`, {
    method: 'POST',
    headers: {
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(sizeBytes),
      'X-Goog-Upload-Header-Content-Type': mimeType,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ file: { display_name: displayName || 'upload' } }),
  });

  if (!res.ok) {
    throw new Error(`업로드 세션 생성 실패 (${res.status}): ${await safeText(res)}`);
  }
  const uploadUrl = res.headers.get('x-goog-upload-url');
  if (!uploadUrl) throw new Error('업로드 URL을 받지 못했습니다.');
  return { uploadUrl };
}

// Poll a Files API file until it is ACTIVE (video files start as PROCESSING).
async function pollFileActive(fileName, { timeoutMs = 90000, intervalMs = 2500 } = {}) {
  const deadline = Date.now() + timeoutMs;
  // fileName may be a full resource name like "files/abc123".
  const path = fileName.startsWith('files/') ? fileName : `files/${fileName}`;

  while (Date.now() < deadline) {
    const res = await fetch(`${API_ROOT}/v1beta/${path}?key=${getApiKey()}`);
    if (!res.ok) throw new Error(`파일 상태 조회 실패 (${res.status}): ${await safeText(res)}`);
    const file = await res.json();
    if (file.state === 'ACTIVE') return file;
    if (file.state === 'FAILED') throw new Error('업로드한 영상 처리에 실패했습니다.');
    await sleep(intervalMs);
  }
  throw new Error('영상 처리 시간이 초과되었습니다. 더 짧은 영상을 사용해 주세요.');
}

// Call generateContent and return the parsed JSON object the model produced.
async function generateContent({ systemInstruction, parts, responseSchema }) {
  const body = {
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema,
      temperature: 0.7,
    },
  };

  const res = await fetch(
    `${API_ROOT}/v1beta/models/${getModel()}:generateContent?key=${getApiKey()}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  );

  if (!res.ok) {
    throw new Error(`Gemini 분석 요청 실패 (${res.status}): ${await safeText(res)}`);
  }

  const data = await res.json();
  const candidate = data.candidates && data.candidates[0];
  if (!candidate) {
    const reason = data.promptFeedback && data.promptFeedback.blockReason;
    throw new Error(
      reason
        ? `요청이 안전 정책으로 차단되었습니다 (${reason}).`
        : '모델이 응답을 반환하지 않았습니다.',
    );
  }

  const text =
    candidate.content &&
    candidate.content.parts &&
    candidate.content.parts.map((p) => p.text || '').join('');

  if (!text) throw new Error('모델 응답이 비어 있습니다.');

  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error('모델 응답을 JSON으로 해석하지 못했습니다.');
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function safeText(res) {
  try {
    return (await res.text()).slice(0, 500);
  } catch {
    return '(no body)';
  }
}

module.exports = {
  getModel,
  startResumableUpload,
  pollFileActive,
  generateContent,
};
