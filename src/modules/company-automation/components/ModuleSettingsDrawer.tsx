'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { FiCheckCircle } from 'react-icons/fi';

import { useToast } from '@/shared/providers/ToastProvider';
import { Button, Drawer, Input, Select } from '@/shared/ui';

import { getCompanyModuleSettingsAction, saveCompanyModuleSettingsAction } from '../server/actions';
import { MODULE_SETTINGS_DEFINITIONS } from '../settings-definition';
import type { CompanyModuleKey, ModuleSettingsField, ModuleSettingsValues } from '../types';
import {
  ModuleSettingsFieldMotion,
  ModuleSettingsMotion,
  ModuleSettingsStatus,
} from './ModuleSettingsMotion';

type GenericModuleKey = Exclude<CompanyModuleKey, 'DIADOC'>;

function valueFor(values: ModuleSettingsValues, field: ModuleSettingsField) {
  return values[field.name];
}

export function ModuleSettingsDrawer({
  moduleKey,
  open,
  onOpenChange,
}: {
  moduleKey: GenericModuleKey | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { showToast } = useToast();
  const [values, setValues] = useState<ModuleSettingsValues>(() =>
    moduleKey ? { ...MODULE_SETTINGS_DEFINITIONS[moduleKey].defaults } : {},
  );
  const [loading, setLoading] = useState(open);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const definition = moduleKey ? MODULE_SETTINGS_DEFINITIONS[moduleKey] : null;

  useEffect(() => {
    if (!open || !moduleKey) return;
    let active = true;

    void getCompanyModuleSettingsAction(moduleKey).then((result) => {
      if (!active) return;
      if (result.ok) setValues(result.values);
      else setError(result.message);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [moduleKey, open]);

  if (!moduleKey || !definition) return null;
  const selectedKey = moduleKey;
  const selectedDefinition = definition;

  function updateValue(name: string, value: string | number | boolean) {
    setValues((current) => ({ ...current, [name]: value }));
    setMessage(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    const result = await saveCompanyModuleSettingsAction({ key: selectedKey, values });
    if (!result.ok) {
      setError(result.message);
      setSaving(false);
      return;
    }

    setValues(result.values);
    setSaving(false);
    setMessage('Настройки сохранены.');
    showToast({
      tone: 'success',
      title: 'Настройки сохранены',
      description: selectedDefinition.title,
    });
  }

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={`Настройки: ${definition.title}`}
      description={definition.description}
      className="overflow-y-auto"
    >
      {loading && (
        <ModuleSettingsStatus statusKey="loading">
          <p role="status" className="text-sm text-[var(--color-text-secondary)]">
            Загружаем настройки…
          </p>
        </ModuleSettingsStatus>
      )}
      <form className="grid gap-4" onSubmit={submit}>
        <ModuleSettingsMotion>
          {definition.fields.map((field) => (
            <ModuleSettingsFieldMotion key={field.name}>
              {field.kind === 'boolean' ? (
                <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)]/55 px-3 py-2.5">
                  <span className="grid gap-1">
                    <span className="text-sm font-medium text-[var(--color-text)]">
                      {field.label}
                    </span>
                    <span className="text-sm leading-5 text-[var(--color-text-secondary)]">
                      {field.hint}
                    </span>
                  </span>
                  <span className="relative h-5 w-9 shrink-0">
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={field.label}
                      checked={Boolean(valueFor(values, field))}
                      onChange={(event) => updateValue(field.name, event.target.checked)}
                      className="peer absolute inset-0 m-0 h-5 w-9 cursor-pointer appearance-none rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface)] transition-colors duration-200 checked:border-[var(--color-primary)] checked:bg-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] motion-reduce:transition-none"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform duration-200 peer-checked:translate-x-4 motion-reduce:transition-none"
                    />
                  </span>
                </label>
              ) : field.kind === 'select' ? (
                <Select
                  label={field.label}
                  aria-label={field.label}
                  hint={field.hint}
                  value={String(valueFor(values, field) ?? '')}
                  onChange={(event) => updateValue(field.name, event.target.value)}
                >
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  label={field.label}
                  aria-label={field.label}
                  hint={field.hint}
                  type={field.kind === 'number' ? 'number' : 'time'}
                  min={field.kind === 'number' ? field.min : undefined}
                  max={field.kind === 'number' ? field.max : undefined}
                  step={field.kind === 'number' ? field.step : undefined}
                  value={String(valueFor(values, field) ?? '')}
                  onChange={(event) =>
                    updateValue(
                      field.name,
                      field.kind === 'number' ? Number(event.target.value) : event.target.value,
                    )
                  }
                />
              )}
            </ModuleSettingsFieldMotion>
          ))}
        </ModuleSettingsMotion>

        {message && (
          <ModuleSettingsStatus statusKey="success">
            <p
              role="status"
              className="flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-success-soft)] px-3 py-2 text-sm font-medium text-[var(--color-success)]"
            >
              <FiCheckCircle aria-hidden="true" className="size-4 shrink-0" />
              {message}
            </p>
          </ModuleSettingsStatus>
        )}
        {error && (
          <ModuleSettingsStatus statusKey="error">
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {error}
            </p>
          </ModuleSettingsStatus>
        )}

        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Закрыть
          </Button>
          <Button type="submit" loading={saving} disabled={saving || loading}>
            Сохранить настройки
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
