// POST /api/analyze
// Builds the multimodal Gemini request (system instruction + video + product/person
// images + responseSchema) and returns the structured per-scene result.
//
// Request body:
//   {
//     source: { type: 'url', url } | { type: 'file', fileUri, fileName, mimeType },
//     platform: 'veo' | 'runway' | 'kling' | 'sora' | 'generic',
//     productImages: [{ mimeType, data(base64) }, ...],
//     personImage:   { mimeType, data(base64) } | null
//   }
//
// Set MOCK=1 in the environment to return a canned fixture (no Gemini calls).

const { generateContent, pollFileActive } = require('./_gemini');
const { buildSystemInstruction, platformIds } = require('./_prompts');
const { responseSchema } = require('./_schema');
const { MOCK_RESULT } = require('./_mock');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST 요청만 허용됩니다.' });
    return;
  }

  try {
    const body = req.body || {};
    const { source, platform = 'generic', productImages = [], personImage = null } = body;

    if (!platformIds().includes(platform)) {
      res.status(400).json({ error: '지원하지 않는 플랫폼입니다.' });
      return;
    }
    if (!source || !source.type) {
      res.status(400).json({ error: '동영상 링크 또는 업로드한 파일 정보가 필요합니다.' });
      return;
    }

    if (process.env.MOCK === '1') {
      res.status(200).json({ ...MOCK_RESULT, platform });
      return;
    }

    // Resolve the video part.
    let videoPart;
    if (source.type === 'url') {
      if (!source.url || !isAllowedVideoUrl(source.url)) {
        res.status(400).json({ error: '유효한 YouTube 또는 동영상 URL을 입력해 주세요.' });
        return;
      }
      videoPart = { fileData: { fileUri: source.url, mimeType: 'video/*' } };
    } else if (source.type === 'file') {
      if (!source.fileUri) {
        res.status(400).json({ error: '업로드된 파일 정보가 올바르지 않습니다.' });
        return;
      }
      // Wait until the uploaded file finishes processing on Gemini's side.
      if (source.fileName) await pollFileActive(source.fileName);
      videoPart = {
        fileData: { fileUri: source.fileUri, mimeType: source.mimeType || 'video/*' },
      };
    } else {
      res.status(400).json({ error: '알 수 없는 입력 형식입니다.' });
      return;
    }

    // Assemble parts: labeled video + product images + person reference.
    const parts = [{ text: 'VIDEO TO ANALYZE:' }, videoPart];

    productImages.forEach((img, i) => {
      if (!img || !img.data) return;
      parts.push({
        text: `PRODUCT REFERENCE IMAGE ${i + 1} (this exact product must appear where the ad shows a product):`,
      });
      parts.push({ inlineData: { mimeType: img.mimeType || 'image/jpeg', data: img.data } });
    });

    if (personImage && personImage.data) {
      parts.push({
        text: 'PERSON / TALENT REFERENCE SHEET (this exact person must appear as the on-screen talent):',
      });
      parts.push({
        inlineData: { mimeType: personImage.mimeType || 'image/jpeg', data: personImage.data },
      });
    }

    const systemInstruction = buildSystemInstruction({
      platform,
      productCount: productImages.filter((p) => p && p.data).length,
      hasPerson: !!(personImage && personImage.data),
    });

    const result = await generateContent({ systemInstruction, parts, responseSchema });
    if (!result.platform) result.platform = platform;

    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ error: err.message || '분석 중 오류가 발생했습니다.' });
  }
};

function isAllowedVideoUrl(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return false;
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') return true;
    // Allow direct video file URLs.
    if (/\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(u.pathname)) return true;
    return false;
  } catch {
    return false;
  }
}
