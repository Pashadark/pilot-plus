import { describe, expect, it } from 'vitest';

import { EVENT_VISUAL_KEYS } from '../src/modules/bot-api/event-visuals';
import { validateBotEventVisuals } from './validate-bot-event-visuals.mjs';

describe('bot event visual assets', () => {
  it('contains one exact 1280×427 PNG for every manifest key', async () => {
    await expect(validateBotEventVisuals(EVENT_VISUAL_KEYS)).resolves.toEqual({
      count: 34,
      width: 1280,
      height: 427,
      format: 'png',
    });
  });
});
