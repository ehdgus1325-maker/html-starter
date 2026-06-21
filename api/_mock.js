// Canned fixture used when MOCK=1 so the whole frontend (form, loading, cards,
// copy buttons) can be exercised without spending Gemini quota.

const MOCK_RESULT = {
  videoSummary: '제품을 클로즈업으로 소개한 뒤 인물이 사용하는 모습을 보여주고 로고로 마무리하는 30초 광고.',
  platform: 'generic',
  scenes: [
    {
      index: 1,
      startTime: '00:00',
      endTime: '00:04',
      sceneDescription: '어두운 배경에서 제품이 회전하며 조명을 받는 오프닝 클로즈업.',
      promptEN:
        'Extreme close-up of the product slowly rotating on a dark reflective surface, dramatic rim lighting, shallow depth of field, slow push-in camera, premium cinematic mood.',
      promptKO:
        '어두운 반사 표면 위에서 천천히 회전하는 제품의 익스트림 클로즈업, 드라마틱한 림 라이트, 얕은 심도, 느린 푸시인 카메라, 프리미엄 시네마틱 분위기.',
      cameraNotes: '느린 푸시인, 얕은 심도',
      lightingNotes: '림 라이트, 어두운 배경',
      motionNotes: '제품 천천히 회전',
    },
    {
      index: 2,
      startTime: '00:04',
      endTime: '00:12',
      sceneDescription: '인물이 밝은 공간에서 제품을 손에 들고 미소 지으며 바라본다.',
      promptEN:
        'Medium shot of the reference person holding the product in a bright minimal studio, soft daylight, gentle handheld camera, warm and friendly mood.',
      promptKO:
        '밝고 미니멀한 스튜디오에서 레퍼런스 인물이 제품을 손에 들고 있는 미디엄 샷, 부드러운 자연광, 살짝 흔들리는 핸드헬드 카메라, 따뜻하고 친근한 분위기.',
      cameraNotes: '미디엄 샷, 핸드헬드',
      lightingNotes: '부드러운 자연광',
      motionNotes: '인물 제품 들고 응시',
    },
    {
      index: 3,
      startTime: '00:12',
      endTime: '00:20',
      sceneDescription: '제품 로고가 흰 배경에 페이드인되며 마무리된다.',
      promptEN:
        'Clean white background with the product logo fading in at center, subtle particle light, static camera, crisp minimal end card.',
      promptKO:
        '깨끗한 흰 배경 중앙에 제품 로고가 페이드인, 은은한 파티클 라이트, 고정 카메라, 깔끔하고 미니멀한 엔드 카드.',
      cameraNotes: '고정 카메라',
      lightingNotes: '밝은 흰 배경',
      motionNotes: '로고 페이드인',
    },
  ],
};

module.exports = { MOCK_RESULT };
