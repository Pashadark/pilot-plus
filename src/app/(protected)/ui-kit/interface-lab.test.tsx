// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { InterfaceLab, UiKitCatalogNav } from './interface-lab';

afterEach(cleanup);

describe('InterfaceLab', () => {
  it('показывает каталог, действия, табы, иконки и состояния', () => {
    render(
      <>
        <UiKitCatalogNav />
        <InterfaceLab />
      </>,
    );

    expect(screen.getByRole('navigation', { name: 'Разделы дизайн-системы' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Кнопки и действия' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Табы и переключатели' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Каталог иконок' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Состояния интерфейса' })).toBeTruthy();
  });

  it('переключает contained-табы и период данных', async () => {
    const user = userEvent.setup();
    render(<InterfaceLab />);

    const contained = screen.getByRole('tablist', { name: 'Пример вкладок contained' });
    await user.click(contained.querySelectorAll('[role="tab"]')[1] as HTMLButtonElement);
    expect(contained.querySelectorAll('[role="tab"]')[1]?.getAttribute('aria-selected')).toBe(
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Неделя' }));
    expect(screen.getByRole('button', { name: 'Неделя' }).getAttribute('aria-pressed')).toBe('true');
  });
});
