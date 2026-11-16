import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Button } from './Button';

describe('Button', () => {
  it.each([
    ['success', '--color-success'],
    ['warning', '--color-warning'],
  ] as const)('публикует семантический вариант %s', (variant, token) => {
    expect(renderToStaticMarkup(createElement(Button, { variant }, 'Действие'))).toContain(token);
  });

  it('сохраняет primary вариантом по умолчанию', () => {
    expect(renderToStaticMarkup(createElement(Button, null, 'Сохранить'))).toContain(
      'data-ui-button="primary"',
    );
  });
});
