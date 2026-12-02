// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../server/actions', () => ({ createConstructorClientAction: vi.fn() }));
vi.mock('@/modules/clients/components/ClientDocumentAutofillDialog', () => ({
  ClientDocumentAutofillDialog: ({
    open,
    onApply,
  }: {
    open: boolean;
    onApply(fields: Record<string, string>, files: Record<string, File>): void;
  }) =>
    open ? (
      <button
        type="button"
        onClick={() => {
          onApply(
            {
              lastName: 'ИВАНОВ',
              firstName: 'ИВАН',
              passportSeries: '4512',
              passportNumber: '346678',
              registrationAddress: 'Москва',
              driverLicense: '99 24 267195',
            },
            {},
          );
        }}
      >
        Имитировать сканирование
      </button>
    ) : null,
}));

import { ClientSection } from './ClientSection';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const client = {
  id: 'client-1',
  companyId: 'company-1',
  fullName: 'Щапова Анна Петровна',
  phone: '+7 (950) 080-99-08',
  status: 'VERIFIED',
};

describe('ClientSection', () => {
  it('selects an existing client without leaving the constructor', async () => {
    const selected = vi.fn();
    render(
      <ClientSection
        companyId="company-1"
        clients={[client]}
        selectedId={undefined}
        onSelected={selected}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /Щапова Анна Петровна/ }));

    expect(selected).toHaveBeenCalledWith(expect.objectContaining({ id: client.id }));
  });

  it('shows duplicate candidates before creating a new client', async () => {
    render(
      <ClientSection
        companyId="company-1"
        clients={[client]}
        selectedId={undefined}
        onSelected={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Создать нового' }));
    await userEvent.type(screen.getByLabelText('Телефон'), '+7 950 080-99-08');

    expect(screen.getByText(/Возможный дубликат/)).toBeTruthy();
    expect(screen.getByText('Щапова Анна Петровна')).toBeTruthy();
  });

  it('starts a passport scan for a new client and fills editable fields', async () => {
    render(
      <ClientSection
        companyId="company-1"
        clients={[]}
        selectedId={undefined}
        onSelected={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Создать нового' }));
    await userEvent.click(screen.getByRole('button', { name: /Сканировать документы/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Имитировать сканирование' }));

    expect(await screen.findByDisplayValue('ИВАНОВ')).toBeTruthy();
    expect(screen.getByDisplayValue('4512')).toBeTruthy();
    expect(screen.getByText(/Документы распознаны/)).toBeTruthy();
  });
});
