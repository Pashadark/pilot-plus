// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Tabs } from './Navigation';

const items = [
  { value: 'overview', label: 'Обзор' },
  { value: 'events', label: 'События', badge: 3 },
] as const;

afterEach(cleanup);

describe('Tabs', () => {
  it.each(['underline', 'pills', 'contained'] as const)(
    'публикует appearance %s',
    (appearance) => {
      render(<Tabs items={items} value="overview" onChange={() => {}} appearance={appearance} />);
      expect(screen.getByRole('tablist').getAttribute('data-tabs-appearance')).toBe(appearance);
    },
  );

  it('сохраняет underline по умолчанию и поддерживает стрелочную навигацию', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Tabs items={items} value="overview" onChange={onChange} />);

    expect(screen.getByRole('tablist').getAttribute('data-tabs-appearance')).toBe('underline');
    await user.click(screen.getByRole('tab', { name: 'Обзор' }));
    await user.keyboard('{ArrowRight}');

    expect(onChange).toHaveBeenLastCalledWith('events');
  });
});
