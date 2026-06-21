// POST /api/upload-url
// Starts a Gemini Files API resumable upload session and returns the one-time
// upload URL so the browser can send the video bytes directly to Gemini,
// bypassing Vercel's ~4.5MB function body limit. The API key stays server-side.

const { startResumableUpload } = require('./_gemini');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST 요청만 허용됩니다.' });
    return;
  }

  try {
    const { displayName, mimeType, sizeBytes } = req.body || {};
    if (!mimeType || !sizeBytes) {
      res.status(400).json({ error: 'mimeType과 sizeBytes가 필요합니다.' });
      return;
    }
    if (!String(mimeType).startsWith('video/')) {
      res.status(400).json({ error: '동영상 파일만 업로드할 수 있습니다.' });
      return;
    }

    const { uploadUrl } = await startResumableUpload({
      displayName,
      mimeType,
      sizeBytes: Number(sizeBytes),
    });

    res.status(200).json({ uploadUrl });
  } catch (err) {
    res.status(500).json({ error: err.message || '업로드 세션 생성 중 오류가 발생했습니다.' });
  }
};
