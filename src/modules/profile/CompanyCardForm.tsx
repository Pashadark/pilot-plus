'use client';

import { useActionState, useEffect } from 'react';

import { useToast } from '@/shared/providers/ToastProvider';
import { Button, Card, Input } from '@/shared/ui';

import type { CompanyCardActionState, CompanyCardDetails, CompanyCardField } from './company-card';
import { updateCompanyCardAction } from './company-card-actions';

const initialState: CompanyCardActionState = { status: 'idle' };

const sections: ReadonlyArray<{
  title: string;
  fields: ReadonlyArray<{
    name: CompanyCardField;
    label: string;
    type?: string;
    autoComplete?: string;
  }>;
}> = [
  {
    title: 'Организация',
    fields: [
      { name: 'name', label: 'Название' },
      { name: 'legalName', label: 'Юридическое наименование' },
      { name: 'entrepreneurName', label: 'Ф. И. О. предпринимателя' },
      { name: 'inn', label: 'ИНН' },
      { name: 'kpp', label: 'КПП' },
      { name: 'ogrn', label: 'ОГРН' },
      { name: 'ogrnip', label: 'ОГРНИП' },
      { name: 'registrationDate', label: 'Дата регистрации', type: 'date' },
      { name: 'registrationAuthority', label: 'Регистрирующий орган' },
      { name: 'okved', label: 'ОКВЭД' },
      { name: 'legalAddress', label: 'Юридический адрес', autoComplete: 'street-address' },
      { name: 'actualAddress', label: 'Фактический адрес', autoComplete: 'street-address' },
    ],
  },
  {
    title: 'Банк',
    fields: [
      { name: 'settlementAccount', label: 'Расчётный счёт' },
      { name: 'bankName', label: 'Наименование банка' },
      { name: 'bik', label: 'БИК' },
      { name: 'correspondentAccount', label: 'Корреспондентский счёт' },
    ],
  },
  {
    title: 'Контакты и ЭДО',
    fields: [
      { name: 'phone', label: 'Телефон', type: 'tel', autoComplete: 'tel' },
      { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
      { name: 'edoParticipantId', label: 'Идентификатор участника ЭДО (GUID)' },
    ],
  },
];

export function CompanyCardForm({ details }: { details: CompanyCardDetails }) {
  const [state, formAction, pending] = useActionState(updateCompanyCardAction, initialState);
  const { showToast } = useToast();

  useEffect(() => {
    if (state.status === 'idle' || !state.message) return;
    showToast({
      tone: state.status === 'success' ? 'success' : 'danger',
      title: state.status === 'success' ? 'Реквизиты сохранены' : 'Не удалось сохранить',
      description: state.message,
    });
  }, [showToast, state]);

  return (
    <Card className="min-w-0 p-4 sm:p-5">
      <div>
        <h2 className="text-lg font-bold text-[var(--color-text)]">Реквизиты компании</h2>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          Эти данные используются в карточке предприятия и документах.
        </p>
      </div>

      <form action={formAction} className="mt-5 grid gap-6">
        {sections.map((section) => (
          <fieldset key={section.title} className="grid min-w-0 gap-4">
            <legend className="mb-1 text-sm font-bold text-[var(--color-text)]">
              {section.title}
            </legend>
            <div className="grid min-w-0 gap-4 md:grid-cols-2">
              {section.fields.map((field) => {
                const wide =
                  field.name === 'registrationAuthority' ||
                  field.name === 'legalAddress' ||
                  field.name === 'actualAddress' ||
                  field.name === 'edoParticipantId';
                return (
                  <div key={field.name} className={wide ? 'md:col-span-2' : undefined}>
                    <Input
                      name={field.name}
                      label={field.label}
                      type={field.type}
                      autoComplete={field.autoComplete}
                      defaultValue={details[field.name]}
                      error={state.fieldErrors?.[field.name]}
                    />
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
          <Button type="submit" loading={pending}>
            Сохранить реквизиты
          </Button>
        </div>
      </form>
    </Card>
  );
}
