'use client';

import { useEffect, useState, type FormEvent } from 'react';

import { Button, Drawer, Input, Select } from '@/shared/ui';

import type { DiadocSettingsData } from '../types';
import { getDiadocSettingsAction, saveDiadocSettingsAction } from '../server/actions';

const emptySettings: DiadocSettingsData = {
  environment: 'PRODUCTION',
  boxId: '',
  apiKeyConfigured: false,
  accessTokenConfigured: false,
  enabled: false,
  verifiedAt: null,
  lastErrorCode: null,
};

export function DiadocSettingsDrawer({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [settings, setSettings] = useState<DiadocSettingsData>(emptySettings);
  const [apiKey, setApiKey] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setMessage(null);
    setError(null);
    setApiKey('');
    setAccessToken('');
    void getDiadocSettingsAction().then((result) => {
      if (!active) return;
      if (result.ok) setSettings(result.settings);
      else setError(result.message);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    const result = await saveDiadocSettingsAction({
      environment: settings.environment,
      boxId: settings.boxId,
      apiKey,
      accessToken,
    });
    if (!result.ok) {
      setError(result.message);
      setSaving(false);
      return;
    }
    setSettings((current) => ({
      ...current,
      apiKeyConfigured: true,
      accessTokenConfigured: true,
      enabled: true,
      verifiedAt: new Date().toISOString(),
      lastErrorCode: null,
    }));
    setApiKey('');
    setAccessToken('');
    setMessage('Подключение проверено и сохранено.');
    setSaving(false);
    onSaved();
  }

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title="Настройки Контур.Диадока"
      description="Подключение Supa Pro к API Диадока. Секреты сохраняются в зашифрованном виде."
      className="overflow-y-auto"
    >
      {loading ? (
        <p role="status" className="text-sm text-[var(--color-text-secondary)]">
          Загружаем настройки…
        </p>
      ) : (
        <form className="grid gap-4" onSubmit={submit}>
          <Select
            label="Среда"
            value={settings.environment}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                environment: event.target.value as DiadocSettingsData['environment'],
              }))
            }
          >
            <option value="PRODUCTION">Боевая</option>
            <option value="TEST">Тестовая</option>
          </Select>
          <Input
            label="Box ID"
            required
            autoComplete="off"
            value={settings.boxId}
            onChange={(event) =>
              setSettings((current) => ({ ...current, boxId: event.target.value }))
            }
            hint="Идентификатор ящика организации в Диадоке."
          />
          <Input
            label="API Key"
            type="password"
            autoComplete="new-password"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={settings.apiKeyConfigured ? 'Сохранён' : 'Введите API Key'}
            required={!settings.apiKeyConfigured}
            hint="Client secret, выданный для интеграции с API Диадока."
          />
          <Input
            label="Токен доступа"
            type="password"
            autoComplete="new-password"
            value={accessToken}
            onChange={(event) => setAccessToken(event.target.value)}
            placeholder={settings.accessTokenConfigured ? 'Сохранён' : 'Введите токен'}
            required={!settings.accessTokenConfigured}
            hint="Токен пользователя с доступом к указанному ящику."
          />

          {settings.verifiedAt && (
            <p className="rounded-[var(--radius-md)] bg-[var(--color-success-soft)] px-3 py-2 text-sm text-[var(--color-success)]">
              Подключение подтверждено.
            </p>
          )}
          {message && (
            <p role="status" className="text-sm text-[var(--color-success)]">
              {message}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {error}
            </p>
          )}

          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Закрыть
            </Button>
            <Button type="submit" loading={saving} disabled={saving}>
              Проверить и сохранить
            </Button>
          </div>
        </form>
      )}
    </Drawer>
  );
}
