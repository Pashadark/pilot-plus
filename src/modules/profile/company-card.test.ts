import { describe, expect, it } from 'vitest';

import {
  companyCardClipboardText,
  companyCardRows,
  parseCompanyCardInput,
  type CompanyCardDetails,
} from './company-card';

const valid: CompanyCardDetails = {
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
  edoParticipantId: '2BM-772500473517-2026092810432120939700000000',
};

function form(overrides: Partial<CompanyCardDetails> = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ ...valid, ...overrides })) data.set(key, value);
  return data;
}

describe('company card', () => {
  it('accepts a complete individual entrepreneur card', () => {
    expect(parseCompanyCardInput(form())).toEqual({ ok: true, data: valid });
  });

  it('rejects invalid registration and bank identifiers', () => {
    const result = parseCompanyCardInput(
      form({ ogrnip: '123', settlementAccount: '123', bik: '44' }),
    );

    expect(result).toMatchObject({
      ok: false,
      state: {
        fieldErrors: {
          ogrnip: expect.any(String),
          settlementAccount: expect.any(String),
          bik: expect.any(String),
        },
      },
    });
  });

  it('rejects a future registration date', () => {
    expect(parseCompanyCardInput(form({ registrationDate: '2999-01-01' }))).toMatchObject({
      ok: false,
      state: { fieldErrors: { registrationDate: expect.any(String) } },
    });
  });

  it('formats only filled values for preview and clipboard', () => {
    const rows = companyCardRows(valid);
    const text = companyCardClipboardText(valid);

    expect(rows).toContainEqual({ label: 'ИНН', value: '772500473517' });
    expect(rows.some((row) => row.label === 'КПП')).toBe(false);
    expect(text).toContain('КАРТОЧКА ПРЕДПРИЯТИЯ');
    expect(text).toContain('Расчётный счёт: 40802810706600000298');
    expect(text).not.toContain('КПП:');
  });
});
