import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

it('uses the approved solid graphite background in dark mode', () => {
  const css = readFileSync(new URL('../app/graphite.css', import.meta.url), 'utf8');

  expect(css).toMatch(
    /:root\[data-interface='graphite'\]\[data-theme='dark'\][\s\S]*?--app-bg:\s*#2a2a2f;/u,
  );
});
