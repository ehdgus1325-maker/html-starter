// Gemini structured-output schema (OpenAPI subset).
// Forces the model to return a parseable JSON object with a flat scene array.
// Kept flat on purpose: responseSchema does not support oneOf/anyOf etc.

const responseSchema = {
  type: 'object',
  properties: {
    videoSummary: {
      type: 'string',
      description: 'One or two sentence summary of the ad video as a whole.',
    },
    platform: {
      type: 'string',
      description: 'The target video-generation platform the prompts are written for.',
    },
    scenes: {
      type: 'array',
      description: 'Key scenes/shots of the ad, in order.',
      items: {
        type: 'object',
        properties: {
          index: { type: 'integer', description: '1-based scene number.' },
          startTime: { type: 'string', description: 'Scene start, MM:SS.' },
          endTime: { type: 'string', description: 'Scene end, MM:SS.' },
          sceneDescription: {
            type: 'string',
            description: 'Plain-language description of what happens in the scene (Korean).',
          },
          promptEN: {
            type: 'string',
            description: 'Ready-to-use AI video-generation prompt in English, in the target platform style.',
          },
          promptKO: {
            type: 'string',
            description: 'Faithful Korean translation of promptEN.',
          },
          cameraNotes: { type: 'string', description: 'Camera framing/movement notes.' },
          lightingNotes: { type: 'string', description: 'Lighting/color notes.' },
          motionNotes: { type: 'string', description: 'Subject/action motion notes.' },
        },
        required: ['index', 'startTime', 'endTime', 'sceneDescription', 'promptEN', 'promptKO'],
        propertyOrdering: [
          'index',
          'startTime',
          'endTime',
          'sceneDescription',
          'promptEN',
          'promptKO',
          'cameraNotes',
          'lightingNotes',
          'motionNotes',
        ],
      },
    },
  },
  required: ['scenes'],
  propertyOrdering: ['videoSummary', 'platform', 'scenes'],
};

module.exports = { responseSchema };
