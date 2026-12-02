// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./DocumentCameraCapture', () => ({
  DocumentCameraCapture: ({
    open,
    documentLabel,
    onCapture,
    onOpenChange,
  }: {
    open: boolean;
    documentLabel: string;
    onCapture(file: File): void;
    onOpenChange(open: boolean): void;
  }) =>
    open ? (
      <button
        type="button"
        onClick={() => {
          onCapture(image(`${documentLabel}.jpg`));
          onOpenChange(false);
        }}
      >
        Сканировать {documentLabel}
      </button>
    ) : null,
}));

import { ClientDocumentAutofillDialog } from './ClientDocumentAutofillDialog';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function image(name: string) {
  return new File([new Uint8Array([1, 2, 3])], name, { type: 'image/jpeg' });
}

function selected(file: File) {
  return { 0: file, length: 1, item: () => file };
}

describe('ClientDocumentAutofillDialog', () => {
  it('автоматически открывает следующий документ и завершает цепочку после четвёртого', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const kind = String((init?.body as FormData).get('documentKind'));
        const fields =
          kind === 'PASSPORT_MAIN'
            ? { lastName: 'ИВАНОВ' }
            : kind === 'PASSPORT_REGISTRATION'
              ? { registrationAddress: 'МОСКВА' }
              : kind === 'DRIVER_LICENSE'
                ? { driverLicense: '99 24 267195' }
                : { driverLicenseCategories: 'B, B1, M' };
        return new Response(JSON.stringify({ fields }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }),
    );

    render(<ClientDocumentAutofillDialog open onOpenChange={vi.fn()} onApply={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Сканировать Главная страница паспорта' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Сканировать Страница с регистрацией' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Сканировать Права — лицевая сторона' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Сканировать Права — обратная сторона' }));

    expect(await screen.findByRole('button', { name: 'Сохранить проверенные данные' })).toBeTruthy();
    expect((screen.getByLabelText('Категории прав') as HTMLInputElement).value).toBe('B, B1, M');
  });

  it('просит четыре стороны документов и заполняет форму объединённым результатом', async () => {
    const onApply = vi.fn();
    const files = {
      passportMain: image('passport-main.jpg'),
      passportRegistration: image('registration.jpg'),
      driverLicenseFront: image('licence-front.jpg'),
      driverLicenseBack: image('licence-back.jpg'),
    };
    const responses: Record<string, Record<string, string>> = {
      PASSPORT_MAIN: { firstName: 'ИВАН', passportSeries: '4518' },
      PASSPORT_REGISTRATION: { registrationAddress: 'Г. МОСКВА, УЛ. ТВЕРСКАЯ, Д. 1' },
      DRIVER_LICENSE: { driverLicense: '99 24 267195' },
      DRIVER_LICENSE_BACK: { driverLicenseCategories: 'B, B1, M' },
    };
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = init?.body as FormData;
      const kind = String(body.get('documentKind'));
      return new Response(JSON.stringify({ fields: responses[kind] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<ClientDocumentAutofillDialog open onOpenChange={vi.fn()} onApply={onApply} />);

    await screen.findByText('Шаг 1 из 4');
    fireEvent.change(screen.getByLabelText('Запасная загрузка: Главная страница паспорта'), {
      target: { files: selected(files.passportMain) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Всё верно, дальше' }));

    await screen.findByText('Шаг 2 из 4');
    fireEvent.change(screen.getByLabelText('Запасная загрузка: Страница с регистрацией'), {
      target: { files: selected(files.passportRegistration) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Всё верно, дальше' }));

    await screen.findByText('Шаг 3 из 4');
    fireEvent.change(screen.getByLabelText('Запасная загрузка: Права — лицевая сторона'), {
      target: { files: selected(files.driverLicenseFront) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Всё верно, дальше' }));

    await screen.findByText('Шаг 4 из 4');
    fireEvent.change(screen.getByLabelText('Запасная загрузка: Права — обратная сторона'), {
      target: { files: selected(files.driverLicenseBack) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Распознать документы' }));

    const saveButton = await screen.findByRole('button', { name: 'Сохранить проверенные данные' });
    expect((screen.getByLabelText('Адрес регистрации') as HTMLInputElement).value).toBe(
      'Г. МОСКВА, УЛ. ТВЕРСКАЯ, Д. 1',
    );
    fireEvent.click(saveButton);

    await waitFor(() => expect(onApply).toHaveBeenCalledOnce());
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(onApply).toHaveBeenCalledWith(
      {
        firstName: 'ИВАН',
        passportSeries: '4518',
        registrationAddress: 'Г. МОСКВА, УЛ. ТВЕРСКАЯ, Д. 1',
        driverLicense: '99 24 267195',
        driverLicenseCategories: 'B, B1, M',
      },
      files,
    );
  });

  it('применяет удачные результаты и пропускает дальше, если один документ не распознан', async () => {
    const onApply = vi.fn();
    const onOpenChange = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const kind = String((init?.body as FormData).get('documentKind'));
        if (kind === 'PASSPORT_REGISTRATION') {
          return new Response(JSON.stringify({ error: 'Не удалось распознать документ.' }), {
            status: 422,
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify({ fields: kind === 'PASSPORT_MAIN' ? { lastName: 'ИВАНОВ' } : {} }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }),
    );
    render(<ClientDocumentAutofillDialog open onOpenChange={onOpenChange} onApply={onApply} />);
    await screen.findByText('Шаг 1 из 4');
    fireEvent.change(screen.getByLabelText('Запасная загрузка: Главная страница паспорта'), {
      target: { files: selected(image('passport.jpg')) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Всё верно, дальше' }));
    fireEvent.change(screen.getByLabelText('Запасная загрузка: Страница с регистрацией'), {
      target: { files: selected(image('registration.jpg')) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Всё верно, дальше' }));
    fireEvent.change(screen.getByLabelText('Запасная загрузка: Права — лицевая сторона'), {
      target: { files: selected(image('licence.jpg')) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Всё верно, дальше' }));
    fireEvent.change(screen.getByLabelText('Запасная загрузка: Права — обратная сторона'), {
      target: { files: selected(image('licence-back.jpg')) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Распознать документы' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Сохранить проверенные данные' }));
    await waitFor(() => expect(onApply).toHaveBeenCalledOnce());
    expect(onApply.mock.calls[0]?.[0]).toEqual({ lastName: 'ИВАНОВ' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
