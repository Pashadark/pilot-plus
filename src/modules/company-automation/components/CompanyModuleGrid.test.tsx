// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { COMPANY_MODULES } from '../modules';
import type { CompanyModuleCardData } from '../types';

const actionMocks = vi.hoisted(() => ({
  setCompanyModuleAction: vi.fn(),
  rateCompanyModuleAction: vi.fn(),
  getDiadocSettingsAction: vi.fn(),
  saveDiadocSettingsAction: vi.fn(),
  getCompanyModuleSettingsAction: vi.fn(),
  saveCompanyModuleSettingsAction: vi.fn(),
}));
const toastMocks = vi.hoisted(() => ({ showToast: vi.fn() }));
vi.mock('../server/actions', () => ({
  setCompanyModuleAction: actionMocks.setCompanyModuleAction,
  rateCompanyModuleAction: actionMocks.rateCompanyModuleAction,
  getDiadocSettingsAction: actionMocks.getDiadocSettingsAction,
  saveDiadocSettingsAction: actionMocks.saveDiadocSettingsAction,
  getCompanyModuleSettingsAction: actionMocks.getCompanyModuleSettingsAction,
  saveCompanyModuleSettingsAction: actionMocks.saveCompanyModuleSettingsAction,
}));
vi.mock('@/shared/providers/ToastProvider', () => ({
  useToast: () => toastMocks,
}));

import { CompanyModuleGrid } from './CompanyModuleGrid';

const moduleFixtures: CompanyModuleCardData[] = COMPANY_MODULES.map((definition) => ({
  ...definition,
  status:
    definition.key === 'ONE_C' || definition.key === 'DIADOC' || definition.key === 'BACKUPS'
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
  rating:
    definition.key === 'DIADOC'
      ? { average: 4, count: 2, userScore: null }
      : { average: null, count: 0, userScore: null },
}));

describe('CompanyModuleGrid', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders twelve module cards with title, description and status', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    expect(screen.getAllByRole('article')).toHaveLength(12);
    expect(screen.getByRole('heading', { name: 'Опасное вождение' })).toBeTruthy();
    expect(screen.getAllByText('Включено')).toHaveLength(9);
    expect(screen.getAllByText('Выключено')).toHaveLength(3);
  });

  it('uses a responsive two-column grid and accessible module graphics', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    const grid = screen.getByTestId('company-module-grid');
    expect(grid.className).toContain('md:grid-cols-2');
    expect(grid.className).toContain('xl:grid-cols-2');
    expect(screen.getAllByTestId('company-module-icon')).toHaveLength(12);
    expect(screen.getByRole('img', { name: 'Авито' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Рабочий бот' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'ГЛОНАСССофт' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Геозоны' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Контур.Диадок' })).toBeTruthy();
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
    expect(enabledStatus.querySelector('[aria-hidden]')).toBeNull();
    expect(screen.getAllByText('Версия 1.0.0')).toHaveLength(10);
    expect(screen.getAllByText('Pashadark')).toHaveLength(12);
    expect(screen.getAllByText('Актуальная версия')).toHaveLength(11);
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

  it('explains planned 1C and Diadoc synchronization with disabled switches', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    expect(screen.getByRole('heading', { name: '1С' })).toBeTruthy();
    expect(
      screen.getByRole('img', { name: '1С' }).querySelector('img')?.getAttribute('src'),
    ).toContain('1c-logo.png');
    expect(
      screen.getByText(/Синхронизирует с 1С клиентов, договоры аренды, платежи и штрафы/),
    ).toBeTruthy();
    expect(screen.getByRole('switch', { name: '1С' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('heading', { name: 'Контур.Диадок' })).toBeTruthy();
    expect(
      screen.getByRole('img', { name: 'Контур.Диадок' }).querySelector('img')?.getAttribute('src'),
    ).toContain('diadoc-symbol-24.svg');
    expect(screen.getByText(/обмен юридически значимыми электронными документами/i)).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Контур.Диадок' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(screen.queryByText('Скоро')).toBeNull();
    expect(screen.queryByText('Подключить')).toBeNull();
  });

  it('renders a switch for every module and disables unavailable modules', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    expect(screen.getByRole('switch', { name: 'Опасное вождение' })).toBeTruthy();
    expect(screen.getAllByRole('switch')).toHaveLength(12);
    expect(screen.getByRole('switch', { name: 'Резервные копии' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('shows an enabled settings button for every module', () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    const buttons = screen.getAllByRole('button', { name: /Настройки:/ });
    expect(buttons).toHaveLength(12);
    expect(buttons.every((button) => !button.hasAttribute('disabled'))).toBe(true);
  });

  it('opens distinct persisted forms for geofences and fines', async () => {
    actionMocks.getCompanyModuleSettingsAction.mockImplementation(async (key: string) =>
      key === 'GEOFENCES'
        ? {
            ok: true,
            values: { earlyWarningKm: 10, warningKm: 5, criticalKm: 1 },
          }
        : {
            ok: true,
            values: {
              automaticSync: true,
              syncIntervalMinutes: 60,
              notifyOnNewFine: true,
            },
          },
    );
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    fireEvent.click(screen.getByRole('button', { name: 'Настройки: Геозоны' }));
    expect(await screen.findByRole('dialog', { name: 'Настройки: Геозоны' })).toBeTruthy();
    expect(await screen.findByLabelText('Раннее предупреждение, км')).toBeTruthy();
    expect(screen.queryByLabelText('Интервал проверки штрафов, мин')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(screen.queryByRole('dialog', { name: 'Настройки: Геозоны' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Настройки: Штрафы' }));
    expect(await screen.findByRole('dialog', { name: 'Настройки: Штрафы' })).toBeTruthy();
    expect(await screen.findByLabelText('Интервал проверки штрафов, мин')).toBeTruthy();
  });

  it('uses a compact switch for boolean module settings', async () => {
    actionMocks.getCompanyModuleSettingsAction.mockResolvedValue({
      ok: true,
      values: {
        automaticHandling: true,
        handoffToManager: true,
        workingHoursFrom: '09:00',
        workingHoursTo: '21:00',
      },
    });
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    fireEvent.click(screen.getByRole('button', { name: 'Настройки: Авито' }));

    const control = await screen.findByRole('switch', {
      name: 'Автоматически обрабатывать обращения',
    });
    expect(control.className).toContain('h-5');
    expect(control.className).toContain('w-9');
    expect(control.className).not.toContain('min-h-11');
    expect(control.nextElementSibling?.className).toContain('size-4');

    const settingRow = control.closest('label');
    expect(settingRow).toBeTruthy();
    fireEvent.click(settingRow!);

    expect((control as HTMLInputElement).checked).toBe(false);
  });

  it('saves module settings and shows success feedback', async () => {
    actionMocks.getCompanyModuleSettingsAction.mockResolvedValue({
      ok: true,
      values: { automaticSync: true, syncIntervalMinutes: 60, notifyOnNewFine: true },
    });
    actionMocks.saveCompanyModuleSettingsAction.mockResolvedValue({
      ok: true,
      values: { automaticSync: true, syncIntervalMinutes: 120, notifyOnNewFine: true },
    });
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    fireEvent.click(screen.getByRole('button', { name: 'Настройки: Штрафы' }));
    const interval = await screen.findByLabelText('Интервал проверки штрафов, мин');
    fireEvent.change(interval, { target: { value: '120' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить настройки' }));

    await waitFor(() =>
      expect(actionMocks.saveCompanyModuleSettingsAction).toHaveBeenCalledWith({
        key: 'FINES',
        values: { automaticSync: true, syncIntervalMinutes: 120, notifyOnNewFine: true },
      }),
    );
    expect(await screen.findByText('Настройки сохранены.')).toBeTruthy();
    expect(toastMocks.showToast).toHaveBeenCalledWith({
      tone: 'success',
      title: 'Настройки сохранены',
      description: 'Штрафы',
    });
  });

  it('opens Diadoc settings from a separate accessible gear button', async () => {
    actionMocks.getDiadocSettingsAction.mockResolvedValue({
      ok: true,
      settings: {
        environment: 'PRODUCTION',
        boxId: 'box-1',
        apiKeyConfigured: true,
        accessTokenConfigured: true,
        enabled: true,
        verifiedAt: '2026-12-01T10:00:00.000Z',
        lastErrorCode: null,
      },
    });
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    fireEvent.click(screen.getByRole('button', { name: 'Настройки: Контур.Диадок' }));

    expect(await screen.findByRole('dialog', { name: 'Настройки Контур.Диадока' })).toBeTruthy();
    expect(await screen.findByLabelText('Среда')).toBeTruthy();
    expect((screen.getByLabelText(/Box ID/) as HTMLInputElement).value).toBe('box-1');
    expect(screen.getByLabelText(/API Key/).getAttribute('placeholder')).toBe('Сохранён');
    expect(screen.getByLabelText(/Токен доступа/).getAttribute('placeholder')).toBe('Сохранён');
    expect(screen.getByRole('button', { name: 'Проверить и сохранить' })).toBeTruthy();
  });

  it('uses the approved layout with information, changelog, rating, divider and footer', async () => {
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    expect(screen.getAllByRole('button', { name: /Информация:/ })).toHaveLength(12);
    expect(screen.getAllByText('Что нового · 0.1.0')).toHaveLength(2);
    expect(screen.getByTestId('module-card-divider-DIADOC')).toBeTruthy();
    expect(screen.getAllByText('Разработчик:')).toHaveLength(12);
    expect(screen.getByText('4,0 · 2 оценки')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Информация: Контур.Диадок' }));
    expect(await screen.findByRole('dialog', { name: 'О модуле Контур.Диадок' })).toBeTruthy();
    expect(screen.getByText('Отправка и получение документов')).toBeTruthy();
    expect(screen.getAllByText('Добавлены настройки организации и Box ID')).toHaveLength(2);
  });

  it('saves a module rating and updates the aggregate after confirmation', async () => {
    actionMocks.rateCompanyModuleAction.mockResolvedValue({
      ok: true,
      rating: { average: 4.5, count: 2, userScore: 5 },
    });
    render(<CompanyModuleGrid initialItems={moduleFixtures} />);

    fireEvent.click(screen.getByRole('radio', { name: 'Оценить Контур.Диадок на 5 из 5' }));

    expect(actionMocks.rateCompanyModuleAction).toHaveBeenCalledWith({ key: 'DIADOC', score: 5 });
    expect(await screen.findByText('4,5 · 2 оценки')).toBeTruthy();
    expect(
      screen
        .getByRole('radio', { name: 'Оценить Контур.Диадок на 5 из 5' })
        .getAttribute('aria-checked'),
    ).toBe('true');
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
