// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/shared/providers/ToastProvider';
import { COMPANY_MODULES } from '@/modules/company-automation/modules';
import type { CompanyModuleCardData } from '@/modules/company-automation/types';

import { ProfileWorkspace } from './ProfileWorkspace';
import type { ProfileViewModel } from './profile-model';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('./avito-actions', () => ({ updateAvitoProfileControl: vi.fn() }));
vi.mock('@/modules/company-automation/server/actions', () => ({
  setCompanyModuleAction: vi.fn(),
}));

const profile: ProfileViewModel = {
  user: {
    id: 'user-1',
    name: 'Павел Седов',
    avatarUrl: null,
    email: 'sedoffwork@mail.ru',
    role: 'SUPER_ADMIN',
    canAccessAdmin: true,
  },
  company: {
    id: 'company-1',
    name: 'СУПА ПРО',
    office: 'Москва',
    legalRole: 'Основатель и владелец',
    canManage: true,
    card: {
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
      legalAddress: 'Москва',
      actualAddress: '',
      bankName: 'АО «АЛЬФА-БАНК»',
      settlementAccount: '40802810706600000298',
      bik: '044525593',
      correspondentAccount: '30101810200000000593',
      phone: '+7 917 576-11-77',
      email: 'tg.car@mail.ru',
      edoParticipantId: '2BM-772500473517',
    },
    members: [
      {
        id: 'user-1',
        name: 'Павел Седов',
        role: 'Суперадминистратор',
        position: 'Основатель и владелец',
        status: 'Активен',
        avatarUrl: null,
        lastActivityAt: 'Сегодня, 08:00',
      },
      {
        id: 'user-2',
        name: 'Анна Операторова',
        role: 'Оператор',
        position: 'Оператор автопарка',
        status: 'Активен',
        avatarUrl: null,
        lastActivityAt: 'Вчера, 18:20',
      },
    ],
  },
  role: {
    label: 'Суперадминистратор',
    position: 'Основатель и владелец',
    permissions: [
      'Полный доступ',
      'Управление сотрудниками',
      'Финансы и отчёты',
      'Настройки системы',
    ],
  },
  account: {
    status: 'Аккаунт активен',
    registeredAt: '12.03.2021',
    lastLoginAt: 'Сегодня, 08:00',
    sessionExpiresAt: '08.09.2026, 08:00',
    activeSessions: 2,
    sessions: [
      {
        id: 'session-current',
        createdAt: '01.09.2026, 08:00',
        expiresAt: '08.09.2026, 08:00',
        current: true,
      },
      {
        id: 'session-other',
        createdAt: '31.08.2026, 19:10',
        expiresAt: '07.09.2026, 19:10',
        current: false,
      },
    ],
  },
  bannerUrl: '/profile/banner?v=1',
};

const automationModules: CompanyModuleCardData[] = COMPANY_MODULES.map((definition) => ({
  ...definition,
  status:
    definition.key === 'BACKUPS' || definition.key === 'ONE_C' || definition.key === 'DIADOC'
      ? 'DISABLED'
      : 'ENABLED',
  enabled:
    definition.key !== 'BACKUPS' && definition.key !== 'ONE_C' && definition.key !== 'DIADOC',
  canToggle:
    definition.key !== 'BACKUPS' && definition.key !== 'ONE_C' && definition.key !== 'DIADOC',
  lastSuccessAt: null,
  error: null,
  connectionHref: null,
  settingsKind: definition.key === 'DIADOC' ? 'DIADOC' : 'GENERIC',
  canConfigure: true,
  rating: { average: null, count: 0, userScore: null },
}));

function renderProfile() {
  return render(
    <ToastProvider>
      <ProfileWorkspace profile={profile} />
    </ToastProvider>,
  );
}

describe('ProfileWorkspace', () => {
  afterEach(cleanup);
  it('constrains the profile grid and tab navigation to the mobile viewport', () => {
    renderProfile();
    expect(screen.getByRole('region', { name: 'Профиль сотрудника' }).className).toContain(
      'grid-cols-1',
    );
    const tabs = screen.getByRole('tablist', { name: 'Разделы профиля' });
    expect(tabs.parentElement?.className).toContain('min-w-0');
    expect(tabs.className).toContain('w-full');
    expect(screen.getByText(profile.user.email).className).not.toContain('truncate');
  });
  it('keeps company module controls inside the Automation tab only', () => {
    render(
      <ToastProvider>
        <ProfileWorkspace profile={profile} automationModules={automationModules} />
      </ToastProvider>,
    );
    expect(screen.queryByRole('switch', { name: 'Опасное вождение' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Автоматизация' }));
    expect(screen.getByRole('switch', { name: 'Опасное вождение' })).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(12);
    expect(screen.getByRole('heading', { name: '1С' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Контур.Диадок' })).toBeTruthy();
  });

  it('shows company, account status and role in the profile overview', () => {
    renderProfile();
    const identityDock = screen.getByTestId('profile-identity-dock');
    expect(screen.getByRole('heading', { name: 'Павел Седов' })).toBeTruthy();
    expect(identityDock.textContent).toContain('СУПА ПРО');
    expect(identityDock.textContent).toContain('Аккаунт активен');
    expect(identityDock.textContent).toContain('Суперадминистратор');
    expect(identityDock.textContent).not.toContain('Управление автопарком');
    expect(identityDock.className).toContain('lg:flex-row');
    expect(identityDock.className).not.toContain('sm:flex-row');
    expect(screen.getByRole('heading', { name: 'Павел Седов' }).className).not.toContain(
      'truncate',
    );
  });

  it('opens the avatar file picker from the avatar pencil', () => {
    renderProfile();
    const input = screen.getByLabelText('Выбрать новую аватарку') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    fireEvent.click(screen.getByRole('button', { name: 'Изменить аватарку' }));
    expect(click).toHaveBeenCalledOnce();
  });

  it('opens password settings on the security tab', () => {
    renderProfile();
    fireEvent.click(screen.getByRole('tab', { name: 'Безопасность' }));
    expect(screen.getByLabelText(/^Новый пароль/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Завершить остальные сессии' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /завершить сессию от 31\.08\.2026/i })).toBeTruthy();
  });

  it('shows the full company team and removes the redundant banner badge', () => {
    renderProfile();
    expect(screen.queryByText('Управление автопарком')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Компания' }));
    expect(screen.getByLabelText('ИНН')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Копировать реквизиты' })).toBeTruthy();
    expect(screen.getByText('Анна Операторова')).toBeTruthy();
    expect(screen.getByText('Оператор автопарка')).toBeTruthy();
  });

  it('opens the banner image picker', () => {
    renderProfile();
    const input = screen.getByLabelText('Выбрать фон профиля') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    fireEvent.click(screen.getByRole('button', { name: 'Изменить фон профиля' }));
    expect(click).toHaveBeenCalledOnce();
  });
});
