// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { COMPANY_MODULES } from '../modules';
import type { CompanyModuleCardData } from '../types';

const actionMocks = vi.hoisted(() => ({ setCompanyModuleAction: vi.fn() }));
vi.mock('../server/actions', () => ({
  setCompanyModuleAction: actionMocks.setCompanyModuleAction,
}));

import { CompanyModuleGrid } from './CompanyModuleGrid';

const moduleFixtures: CompanyModuleCardData[] = COMPANY_MODULES.map((definition) => ({
  ...definition,
  status:
    definition.key === 'ONE_C'
      ? 'COMING_SOON'
      : definition.key === 'BACKUPS'
        ? 'NOT_CONNECTED'
        : 'ENABLED',
  enabled: definition.key !== 'BACKUPS' && definition.key !== 'ONE_C',
  canToggle: definition.key !== 'BACKUPS' && definition.key !== 'ONE_C',
  lastSuccessAt: null,
  error: null,
  connectionHref: null,
}));

describe('CompanyModuleGrid', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders eleven module cards with title, description and status', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    expect(screen.getAllByRole('article')).toHaveLength(11);
    expect(screen.getByRole('heading', { name: 'Опасное вождение' })).toBeTruthy();
    expect(screen.getAllByText('Включено')).toHaveLength(9);
    expect(screen.getByText('Не подключено')).toBeTruthy();
  });

  it('uses a responsive three-column grid and accessible module graphics', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    const grid = screen.getByTestId('company-module-grid');
    expect(grid.className).toContain('md:grid-cols-2');
    expect(grid.className).toContain('xl:grid-cols-3');
    expect(screen.getAllByTestId('company-module-icon')).toHaveLength(11);
    expect(screen.getByRole('img', { name: 'Авито' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Рабочий бот' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'ГЛОНАСССофт' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Геозоны' })).toBeTruthy();
  });

  it('places the status beside the title and shows version metadata', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    const title = screen.getByRole('heading', { name: 'Опасное вождение' });
    expect(title.parentElement?.textContent).toContain('Включено');
    const enabledStatus = screen.getAllByText('Включено')[0];
    expect(enabledStatus.className).toContain('min-h-[18px]');
    expect(enabledStatus.className).toContain('px-1.5!');
    expect(enabledStatus.className).toContain('py-0!');
    expect(enabledStatus.className).toContain('text-[10px]');
    expect(enabledStatus.querySelector('[aria-hidden]')?.className).toContain('size-1');
    expect(screen.getAllByText('Версия 1.0.0')).toHaveLength(10);
    expect(screen.getAllByText('Pashadark')).toHaveLength(11);
    expect(screen.getAllByText('Актуальная версия')).toHaveLength(10);
  });

  it('shows a safe test update action only for Avito', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    const update = screen.getByRole('button', { name: 'Обновить Авито до версии 1.1.0' });
    expect(screen.getAllByRole('button', { name: /Обновить .* до версии/ })).toHaveLength(1);

    fireEvent.click(update);

    expect(screen.getByRole('status').textContent).toContain(
      'Тестовый режим — обновление ещё не устанавливается',
    );
  });

  it('explains what the Avito and geofence modules do', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    expect(
      screen.getByText(/Принимает новые обращения по аренде, уточняет автомобиль и даты/),
    ).toBeTruthy();
    expect(screen.getByText(/Сравнивает GPS-точки с разрешённой территорией аренды/)).toBeTruthy();
  });

  it('explains the planned 1C synchronization without offering a connection', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    expect(screen.getByRole('heading', { name: '1С' })).toBeTruthy();
    expect(
      screen.getByRole('img', { name: '1С' }).querySelector('img')?.getAttribute('src'),
    ).toContain('1c-logo.png');
    expect(screen.getAllByText('Скоро')).toHaveLength(2);
    expect(
      screen.getByText(/Синхронизирует с 1С клиентов, договоры аренды, платежи и штрафы/),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Модуль 1С скоро' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(screen.queryByRole('button', { name: 'Подключить 1с' })).toBeNull();
  });

  it('renders a switch only for controllable modules', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    expect(screen.getByRole('switch', { name: 'Опасное вождение' })).toBeTruthy();
    expect(screen.queryByRole('switch', { name: 'Резервные копии' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Подключить резервные копии' })).toBeTruthy();
  });

  it('keeps the old state until the server confirms success', () => {
    actionMocks.setCompanyModuleAction.mockReturnValue(new Promise(() => undefined));
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    const control = screen.getByRole('switch', { name: 'Опасное вождение' });
    fireEvent.click(control);

    expect(control.getAttribute('aria-checked')).toBe('true');
    expect(control.hasAttribute('disabled')).toBe(true);
  });

  it('restores the old state and shows an error when saving fails', async () => {
    actionMocks.setCompanyModuleAction.mockResolvedValue({
      ok: false,
      message: 'Не удалось сохранить настройку.',
    });
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    fireEvent.click(screen.getByRole('switch', { name: 'Опасное вождение' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Не удалось сохранить настройку.',
    );
    expect(
      screen.getByRole('switch', { name: 'Опасное вождение' }).getAttribute('aria-checked'),
    ).toBe('true');
  });
});
