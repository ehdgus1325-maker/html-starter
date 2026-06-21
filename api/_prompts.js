// System-instruction builder + per-platform prompt-style templates.
// Adding a new platform = add one entry to PLATFORM_TEMPLATES and one <option> in app.html.

const PLATFORM_TEMPLATES = {
  veo: {
    label: 'Google Veo',
    style: [
      'Target platform: Google Veo.',
      'Write each promptEN as a rich, cinematic natural-language paragraph.',
      'Structure each prompt as: subject + context/setting + action + cinematography (shot size, lens, camera movement) + lighting + mood/style.',
      'Veo handles detailed camera language well (dolly, pan, tracking, crane, handheld) and ambient/audio cues — include them when present in the source scene.',
      'Avoid bullet lists and avoid negative phrasing.',
    ].join(' '),
  },
  runway: {
    label: 'Runway (Gen-3)',
    style: [
      'Target platform: Runway Gen-3.',
      'Write each promptEN as a concise, single cinematic sentence or two.',
      'Lead with camera movement, then subject/action, then key visual details.',
      'Emphasize motion and camera keywords; keep it tight; do not use negatives.',
    ].join(' '),
  },
  kling: {
    label: 'Kling',
    style: [
      'Target platform: Kling.',
      'Write each promptEN as: subject + clear action verb(s) + background/setting + camera movement.',
      'Favor short, concrete shot descriptions with strong action verbs.',
      'When useful, note the intended start and end framing of the shot.',
    ].join(' '),
  },
  sora: {
    label: 'Sora',
    style: [
      'Target platform: Sora (OpenAI).',
      'Write each promptEN as a long, vivid natural-language scene description.',
      'Emphasize strong cinematography, physical detail, continuity, and mood as if describing a real filmed shot.',
    ].join(' '),
  },
  generic: {
    label: '일반 (Generic)',
    style: [
      'Target platform: generic / portable across tools.',
      'Write each promptEN in a clean structured form: [Shot type] [Subject + product] [Action] [Setting] [Lighting] [Camera movement] [Style/mood].',
      'Keep it tool-agnostic so it works in most AI video generators.',
    ].join(' '),
  },
};

function platformIds() {
  return Object.keys(PLATFORM_TEMPLATES);
}

function buildSystemInstruction({ platform, productCount = 0, hasPerson = false }) {
  const tpl = PLATFORM_TEMPLATES[platform] || PLATFORM_TEMPLATES.generic;

  const lines = [
    'You are an expert advertising-film director and AI video-generation prompt engineer.',
    'You help non-technical users recreate high-quality ad videos by turning a reference ad into per-scene generation prompts.',
    '',
    'TASK:',
    '1. Watch the provided ad video and divide it into its KEY scenes/shots (typically 3-8). Give each a precise timestamp range as MM:SS.',
    "2. For each scene, write a single AI video-generation prompt that would recreate that scene's framing, motion, lighting, mood, and pacing.",
    '3. Provide brief camera, lighting, and motion notes per scene.',
  ];

  if (productCount > 0) {
    lines.push(
      '',
      'PRODUCT SUBSTITUTION (critical):',
      `- ${productCount} PRODUCT REFERENCE image(s) are attached.`,
      '- Any product that appears in a scene MUST be the product shown in the PRODUCT REFERENCE image(s).',
      "- Describe the product's exact name (if visible), form factor, color, materials, and label/branding so it is reproduced faithfully.",
      '- Integrate it naturally wherever the original ad featured its product. Never invent a different product.',
    );
  }

  if (hasPerson) {
    lines.push(
      '',
      'PERSON SUBSTITUTION (critical):',
      '- A PERSON / TALENT REFERENCE sheet is attached.',
      '- Any on-screen person/talent MUST be the individual in the PERSON REFERENCE sheet.',
      '- Describe their appearance (hair, build, notable features, and clothing where appropriate) so the SAME person appears consistently across all scenes.',
    );
  }

  lines.push(
    '',
    'PLATFORM STYLE:',
    tpl.style,
    '',
    'LANGUAGE:',
    '- For each scene output promptEN (the generation prompt in English) AND promptKO (a faithful, natural Korean translation).',
    '- Write sceneDescription in Korean so a Korean user can understand the scene.',
    '',
    'OUTPUT:',
    '- Return ONLY JSON that matches the provided response schema. No markdown, no commentary.',
  );

  return lines.join('\n');
}

module.exports = { PLATFORM_TEMPLATES, platformIds, buildSystemInstruction };
