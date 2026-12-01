// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/shared/providers/ToastProvider';

import type { CompanyCardDetails } from './company-card';

const actionMocks = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock('./company-card-actions', () => ({ updateCompanyCardAction: actionMocks.update }));

import { CompanyCardSection } from './CompanyCardSection';

const details: CompanyCardDetails = {
  name: 'ИП Медведев Сергей Викторович',
  legalName: '',
  entrepreneurName: 'Медведев Сергей Викторович',
  inn: '772500473517',
  kpp: '',
  ogrn: '',
  ogrnip: '326774600538979',
  registrationDate: '2026-07-30',
  registrationAuthority: 'Межрайонная инспекция ФНС № 46 по г. Москве',
  okved: '77.11',
  legalAddress: 'г. Москва, ул. Затонная, д. 4, кв. 119',
  actualAddress: '',
  bankName: 'АО «АЛЬФА-БАНК»',
  settlementAccount: '40802810706600000298',
  bik: '044525593',
  correspondentAccount: '30101810200000000593',
  phone: '+7 917 576-11-77',
  email: 'tg.car@mail.ru',
  edoParticipantId: '2BM-772500473517',
};

describe('CompanyCardSection', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders editable company details and both card actions for an administrator', () => {
    render(
      <ToastProvider>
        <CompanyCardSection details={details} canManage />
      </ToastProvider>,
    );

    expect((screen.getByLabelText('ИНН') as HTMLInputElement).value).toBe('772500473517');
    expect(screen.getByRole('button', { name: 'Сохранить реквизиты' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Копировать реквизиты' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Скачать карточку' }).getAttribute('href')).toBe(
      '/profile/company-card.docx',
    );
  });

  it('copies a structured card and shows success feedback', async () => {
    render(
      <ToastProvider>
        <CompanyCardSection details={details} canManage />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Копировать реквизиты' }));

    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining('ИНН: 772500473517'),
      ),
    );
    expect(await screen.findByText('Реквизиты скопированы')).toBeTruthy();
  });

  it('keeps company details read-only for a regular member', () => {
    render(
      <ToastProvider>
        <CompanyCardSection details={details} canManage={false} />
      </ToastProvider>,
    );

    expect(screen.queryByLabelText('ИНН')).toBeNull();
    expect(screen.getByText('772500473517')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Скачать карточку' })).toBeNull();
  });
});
