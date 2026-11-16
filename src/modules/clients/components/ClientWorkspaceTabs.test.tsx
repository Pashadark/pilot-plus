// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ClientWorkspaceTabs } from './ClientWorkspaceTabs';

afterEach(cleanup);

describe('ClientWorkspaceTabs', () => {
  it('переключает доступные вкладки и показывает счётчики', () => {
    render(
      <ClientWorkspaceTabs
        rentalCount={3}
        fineCount={4}
        commentCount={2}
        overview={<p>Обзор клиента</p>}
        rentals={<p>История аренд</p>}
        fines={<p>Штрафы клиента</p>}
        documents={<p>Документы клиента</p>}
        comments={<p>Комментарии клиента</p>}
      />,
    );
    const tablist = screen.getByRole('tablist', { name: 'Разделы карточки клиента' });
    expect(tablist.className).toContain('overflow-x-auto');
    expect(tablist.className).toContain('bg-[var(--color-elevated)]');
    expect(screen.getByTestId('client-tab-count-rentals').textContent).toBe('3');
    expect(screen.getByTestId('client-tab-count-fines').textContent).toBe('4');
    expect(screen.getByTestId('client-tab-count-comments').textContent).toBe('2');
    expect(screen.getByRole('tab', { name: 'Обзор' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Аренды 3' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Штрафы 4' }));
    expect(screen.getByRole('tab', { name: 'Штрафы 4' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByText('Штрафы клиента')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Комментарии 2' }));
    expect(screen.getByText('Комментарии клиента')).toBeTruthy();
  });
});
