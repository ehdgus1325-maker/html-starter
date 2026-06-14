# 🎬 광고영상 클립 프롬프트 생성기

광고 영상 링크(또는 영상 파일)를 넣으면 **주요 장면별로 나눠 AI 영상생성 프롬프트**를 자동으로
만들어 주는 도구입니다. 전문 지식이 없는 일반인도 마음에 드는 광고와 같은 느낌의 고퀄리티
광고 영상을 직접 만들 수 있게 하는 것이 목표입니다.

- **제품 사진**을 올리면 그 제품(이름·디자인·외형)이 영상 속 제품으로 그대로 등장하도록 프롬프트에 반영합니다.
- **인물 레퍼런스 시트**를 올리면 그 인물이 영상의 출연자로 등장하도록 반영합니다.
- 출력 프롬프트는 **플랫폼별(Veo / Runway / Kling / Sora / 일반)** 형식으로, **영어·한국어** 둘 다 제공합니다.

## 동작 방식

```
브라우저(정적 HTML/JS)
  ├─ 링크 입력 또는 파일 업로드 + 제품/인물 이미지 + 플랫폼 선택
  ├─ (파일) /api/upload-url 로 세션을 받아 Gemini Files API에 바이트 직접 업로드
  └─ POST /api/analyze
        ▼
Vercel 서버리스 함수 /api/*  (GEMINI_API_KEY 비밀 보관)
  └─ 시스템 지시문 + 영상 + 이미지 + responseSchema 로 Gemini 호출
        ▼
Gemini → 구조화 JSON(장면 배열) → 브라우저가 클립 카드로 렌더링
```

영상 분석은 **Google Gemini**가 처리합니다. 유튜브 링크는 업로드 없이 바로 분석하고, 업로드 영상은
브라우저에서 Gemini Files API로 직접 올려 Vercel 함수의 본문 크기 제한(~4.5MB)을 피합니다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 소개 + 도구로 가는 링크 |
| `app.html` / `app.js` / `styles.css` | 메인 도구 UI(한국어) |
| `api/analyze.js` | 멀티모달 Gemini 요청 조립 → 장면 JSON 반환 |
| `api/upload-url.js` | Gemini 재개업로드 세션 시작(키 비공개 유지) |
| `api/_gemini.js` | Gemini REST 헬퍼(업로드/폴링/생성) |
| `api/_prompts.js` | 시스템 지시문 + 플랫폼별 템플릿 |
| `api/_schema.js` | 구조화 출력 스키마 |
| `api/_mock.js` | `MOCK=1` 시 사용하는 고정 픽스처 |
| `middleware.js` | 보안 헤더(Edge) |

> `api/` 안에서 `_` 로 시작하는 파일은 라우팅되지 않는 공유 모듈입니다.

## 로컬 실행

1. Vercel CLI 설치: `npm i -g vercel`
2. 환경변수 설정: `.env.example` 을 참고해 `GEMINI_API_KEY` 를 준비
   - 키 발급: https://aistudio.google.com/apikey
3. 개발 서버 실행: `vercel dev` → http://localhost:3000

### 무과금 UI 테스트

환경변수에 `MOCK=1` 을 설정하면 `/api/analyze` 가 Gemini를 호출하지 않고 고정 예시 결과를
반환합니다. 폼·로딩·결과 카드·복사 기능을 비용 없이 확인할 수 있습니다.

## 배포 (Vercel)

1. 프로젝트를 Vercel에 연결
2. **Settings → Environment Variables** 에 `GEMINI_API_KEY`(필수), 필요 시 `GEMINI_MODEL` 추가
3. 배포 후 프리뷰 URL에서 동작 확인 → 프로덕션 승격

## 환경변수

| 이름 | 필수 | 설명 |
|---|---|---|
| `GEMINI_API_KEY` | ✅ | Google Gemini API 키 |
| `GEMINI_MODEL` | | 분석 모델(기본 `gemini-2.5-flash`, 고품질은 `gemini-2.5-pro`) |
| `MOCK` | | `1` 이면 Gemini 호출 없이 예시 결과 반환 |

## 알아둘 점

- 유튜브는 **공개 영상**만 분석할 수 있습니다(비공개/연령제한 불가).
- 매우 긴 영상은 분석 시간이 길어져 함수 타임아웃(`vercel.json` 의 `maxDuration`)에 걸릴 수 있습니다.
  필요하면 jobId 폴링 방식(외부 저장소)으로 확장할 수 있습니다.
- 비용 절감을 위해 기본 모델은 Flash이며, 짧은 클립으로 먼저 테스트하는 것을 권장합니다.
